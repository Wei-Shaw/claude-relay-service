const express = require('express')
const claudeSdkAccountService = require('../../services/account/claudeSdkAccountService')
const claudeSdkClient = require('../../utils/claudeSdkClient')
const accountGroupService = require('../../services/accountGroupService')
const { authenticateAdmin } = require('../../middleware/auth')
const logger = require('../../utils/logger')
const upstreamErrorHelper = require('../../utils/upstreamErrorHelper')
const { withCode } = require('../../utils/errorCodes')

const router = express.Router()

// 🧩 Claude SDK 账户管理（token 只保存在 claude-sdk 容器内）

const fail = (res, what, code, error) => {
  logger.error(`❌ ${what}:`, error)
  return res.status(500).json(withCode({ error: what, message: error.message }, code))
}

// groupIds 提供时替换账户所在的 Claude 分组（与 Console 账户相同）
const saveGroups = async (id, groupIds) => {
  if (Array.isArray(groupIds)) {
    await accountGroupService.setAccountGroups(id, groupIds, 'claude')
  }
}

// 加载 :id 对应的账户（不存在返回 404）：只有已知 id 才会发往容器
const loadAccount = async (req, res, next) => {
  try {
    req.sdkAccount = await claudeSdkAccountService.getAccount(req.params.id)
  } catch (error) {
    return fail(res, 'Failed to read Claude SDK account', 'ACCOUNT_LIST_FAILED', error)
  }
  return req.sdkAccount
    ? next()
    : res
        .status(404)
        .json(withCode({ error: 'Claude SDK account not found' }, 'CLAUDE_SDK_ACCOUNT_NOT_FOUND'))
}

// 获取所有 Claude SDK 账户
router.get('/', authenticateAdmin, async (req, res) => {
  try {
    const accounts = await claudeSdkAccountService.getAllAccounts()
    const data = await Promise.all(
      accounts.map(async (a) => ({
        ...a,
        groupInfos: await accountGroupService.getAccountGroups(a.id)
      }))
    )
    return res.json({ success: true, data })
  } catch (error) {
    return fail(res, 'Failed to get Claude SDK accounts', 'ACCOUNT_LIST_FAILED', error)
  }
})

// 创建 Claude SDK 账户
router.post('/', authenticateAdmin, async (req, res) => {
  if (typeof req.body?.name !== 'string' || !req.body.name.trim()) {
    return res
      .status(400)
      .json(withCode({ error: 'Account name is required' }, 'ACCOUNT_NAME_REQUIRED'))
  }
  try {
    const data = await claudeSdkAccountService.createAccount(req.body)
    await saveGroups(data.id, req.body.groupIds)
    return res.json({ success: true, data })
  } catch (error) {
    return fail(res, 'Failed to create Claude SDK account', 'ACCOUNT_CREATE_FAILED', error)
  }
})

// 更新 Claude SDK 账户
router.put('/:id', authenticateAdmin, loadAccount, async (req, res) => {
  try {
    const data = await claudeSdkAccountService.updateAccount(req.params.id, req.body || {})
    await saveGroups(req.params.id, req.body?.groupIds)
    return res.json({ success: true, data })
  } catch (error) {
    return fail(res, 'Failed to update Claude SDK account', 'ACCOUNT_UPDATE_FAILED', error)
  }
})

// 切换调度状态
router.put('/:id/toggle-schedulable', authenticateAdmin, loadAccount, async (req, res) => {
  try {
    const schedulable = !req.sdkAccount.schedulable
    await claudeSdkAccountService.updateAccount(req.params.id, { schedulable })
    return res.json({ success: true, schedulable })
  } catch (error) {
    return fail(
      res,
      'Failed to toggle Claude SDK account scheduling',
      'ACCOUNT_SCHEDULABLE_TOGGLE_FAILED',
      error
    )
  }
})

// 重置状态：清除临时不可用标记（容器故障、429 等），账户立即恢复调度
router.post('/:id/reset-status', authenticateAdmin, loadAccount, async (req, res) => {
  await upstreamErrorHelper.clearTempUnavailable(req.params.id, 'claude-sdk')
  logger.success(`Admin reset status for Claude SDK account: ${req.params.id}`)
  return res.json({ success: true })
})

// 删除 Claude SDK 账户（容器内的登录目录保留，可在容器卷中手动清理）
router.delete('/:id', authenticateAdmin, loadAccount, async (req, res) => {
  try {
    await accountGroupService.removeAccountFromAllGroups(req.params.id, 'claude')
    await claudeSdkAccountService.deleteAccount(req.params.id)
    return res.json({ success: true })
  } catch (error) {
    return fail(res, 'Failed to delete Claude SDK account', 'ACCOUNT_DELETE_FAILED', error)
  }
})

// 登录相关请求转发到容器：只返回列出的字段，绝不返回 token
const authRelay = (method, suffix, fields, body = () => undefined) => [
  authenticateAdmin,
  loadAccount,
  async (req, res) => {
    try {
      const path = `/auth/${encodeURIComponent(req.sdkAccount.id)}${suffix}`
      const { status, data } = await claudeSdkClient.request(method, path, body(req))
      if (status < 200 || status >= 300) {
        // 返回 502 而非容器状态码：管理端会把 401 当成登录会话过期
        const errorBody = { error: `Claude SDK container responded ${status}` }
        return res.status(502).json(withCode(errorBody, 'CLAUDE_SDK_CONTAINER_ERROR', { status }))
      }
      return res.json(Object.fromEntries(fields.map((f) => [f, data?.[f] ?? null])))
    } catch (error) {
      if (error.sdkTimeout) {
        logger.warn(`⚠️ ${claudeSdkClient.TIMED_OUT}`)
        return res
          .status(504)
          .json(withCode({ error: claudeSdkClient.TIMED_OUT }, 'CLAUDE_SDK_TIMEOUT'))
      }
      if (error.sdkUnreachable) {
        logger.warn(`⚠️ ${claudeSdkClient.UNREACHABLE} (${error.cause?.message || error})`)
        return res
          .status(502)
          .json(withCode({ error: claudeSdkClient.UNREACHABLE }, 'CLAUDE_SDK_UNREACHABLE'))
      }
      return fail(res, 'Claude SDK login failed', 'CLAUDE_SDK_LOGIN_FAILED', error)
    }
  }
]

router.get('/:id/auth', ...authRelay('GET', '', ['loggedIn', 'email', 'subscriptionType']))
router.post('/:id/auth/login', ...authRelay('POST', '/login', ['url']))
router.post(
  '/:id/auth/code',
  ...authRelay('POST', '/code', ['loggedIn'], (req) => ({ code: String(req.body?.code ?? '') }))
)
router.post('/:id/auth/logout', ...authRelay('POST', '/logout', ['loggedIn']))

module.exports = router
