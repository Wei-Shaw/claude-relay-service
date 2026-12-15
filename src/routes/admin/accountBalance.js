const express = require('express')
const { authenticateAdmin } = require('../../middleware/auth')
const logger = require('../../utils/logger')
const accountBalanceService = require('../../services/account/accountBalanceService')
const balanceScriptService = require('../../services/balanceScriptService')
const { isBalanceScriptEnabled } = require('../../utils/featureFlags')
const { withCode } = require('../../utils/errorCodes')

const router = express.Router()

const ensureValidPlatform = (rawPlatform) => {
  const normalized = accountBalanceService.normalizePlatform(rawPlatform)
  if (!normalized) {
    return {
      ok: false,
      status: 400,
      error: '缺少 platform 参数',
      code: 'BALANCE_PLATFORM_REQUIRED'
    }
  }

  const supported = accountBalanceService.getSupportedPlatforms()
  if (!supported.includes(normalized)) {
    return {
      ok: false,
      status: 400,
      error: `不支持的平台: ${normalized}`,
      code: 'BALANCE_PLATFORM_UNSUPPORTED',
      params: { platform: normalized }
    }
  }

  return { ok: true, platform: normalized }
}

// 1) 获取账户余额（默认本地统计优先，可选触发 Provider）
// GET /admin/accounts/:accountId/balance?platform=xxx&queryApi=false
router.get('/accounts/:accountId/balance', authenticateAdmin, async (req, res) => {
  try {
    const { accountId } = req.params
    const { platform, queryApi } = req.query

    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    const balance = await accountBalanceService.getAccountBalance(accountId, valid.platform, {
      queryApi
    })

    if (!balance) {
      return res
        .status(404)
        .json(withCode({ success: false, error: 'Account not found' }, 'ACCOUNT_NOT_FOUND'))
    }

    return res.json(balance)
  } catch (error) {
    logger.error('获取账户余额失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

// 2) 强制刷新账户余额（强制触发查询：优先脚本；Provider 仅为降级）
// POST /admin/accounts/:accountId/balance/refresh
// Body: { platform: 'xxx' }
router.post('/accounts/:accountId/balance/refresh', authenticateAdmin, async (req, res) => {
  try {
    const { accountId } = req.params
    const { platform } = req.body || {}

    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    logger.info(`手动刷新余额: ${valid.platform}:${accountId}`)

    const balance = await accountBalanceService.refreshAccountBalance(accountId, valid.platform)
    if (!balance) {
      return res
        .status(404)
        .json(withCode({ success: false, error: 'Account not found' }, 'ACCOUNT_NOT_FOUND'))
    }

    return res.json(balance)
  } catch (error) {
    logger.error('刷新账户余额失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

// 3) 批量获取平台所有账户余额
// GET /admin/accounts/balance/platform/:platform?queryApi=false
router.get('/accounts/balance/platform/:platform', authenticateAdmin, async (req, res) => {
  try {
    const { platform } = req.params
    const { queryApi } = req.query

    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    const balances = await accountBalanceService.getAllAccountsBalance(valid.platform, { queryApi })

    return res.json({ success: true, data: balances })
  } catch (error) {
    logger.error('批量获取余额失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

// 4) 获取余额汇总（Dashboard 用）
// GET /admin/accounts/balance/summary
router.get('/accounts/balance/summary', authenticateAdmin, async (req, res) => {
  try {
    const summary = await accountBalanceService.getBalanceSummary()
    return res.json({ success: true, data: summary })
  } catch (error) {
    logger.error('获取余额汇总失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

// 5) 清除缓存
// DELETE /admin/accounts/:accountId/balance/cache?platform=xxx
router.delete('/accounts/:accountId/balance/cache', authenticateAdmin, async (req, res) => {
  try {
    const { accountId } = req.params
    const { platform } = req.query

    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    await accountBalanceService.clearCache(accountId, valid.platform)

    return res.json({ success: true, message: '缓存已清除' })
  } catch (error) {
    logger.error('清除缓存失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

// 6) 获取/保存/测试余额脚本配置（单账户）
router.get('/accounts/:accountId/balance/script', authenticateAdmin, async (req, res) => {
  try {
    const { accountId } = req.params
    const { platform } = req.query

    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    const config = await accountBalanceService.redis.getBalanceScriptConfig(
      valid.platform,
      accountId
    )
    return res.json({ success: true, data: config || null })
  } catch (error) {
    logger.error('获取余额脚本配置失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

router.put('/accounts/:accountId/balance/script', authenticateAdmin, async (req, res) => {
  try {
    const { accountId } = req.params
    const { platform } = req.query
    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    const payload = req.body || {}
    await accountBalanceService.redis.setBalanceScriptConfig(valid.platform, accountId, payload)
    return res.json({ success: true, data: payload })
  } catch (error) {
    logger.error('保存余额脚本配置失败', error)
    return res.status(500).json({ success: false, error: error.message })
  }
})

router.post('/accounts/:accountId/balance/script/test', authenticateAdmin, async (req, res) => {
  try {
    const { accountId } = req.params
    const { platform } = req.query
    const valid = ensureValidPlatform(platform)
    if (!valid.ok) {
      return res
        .status(valid.status)
        .json(withCode({ success: false, error: valid.error }, valid.code, valid.params))
    }

    if (!isBalanceScriptEnabled()) {
      return res.status(403).json(
        withCode(
          {
            success: false,
            error: '余额脚本功能已禁用（可通过 BALANCE_SCRIPT_ENABLED=true 启用）'
          },
          'BALANCE_SCRIPT_DISABLED'
        )
      )
    }

    const payload = req.body || {}
    const { scriptBody } = payload
    if (!scriptBody) {
      return res
        .status(400)
        .json(withCode({ success: false, error: '脚本内容不能为空' }, 'BALANCE_SCRIPT_EMPTY'))
    }

    const result = await balanceScriptService.execute({
      scriptBody,
      timeoutSeconds: payload.timeoutSeconds || 10,
      variables: {
        baseUrl: payload.baseUrl || '',
        apiKey: payload.apiKey || '',
        token: payload.token || '',
        accountId,
        platform: valid.platform,
        extra: payload.extra || ''
      }
    })

    return res.json({ success: true, data: result })
  } catch (error) {
    logger.error('测试余额脚本失败', error)
    return res.status(400).json(withCode({ success: false, error: error.message }, error))
  }
})

module.exports = router
