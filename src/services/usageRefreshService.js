/**
 * 定期读取设置了 switchAt 的 Claude OAuth 账户的配额（api/oauth/usage），供用量切换判断使用。
 * 没有任何账户设置 switchAt 时不启动；最后一个阈值被清除后自动停止。
 */
const redis = require('../models/redis')
const logger = require('../utils/logger')
const claudeAccountService = require('./account/claudeAccountService')
const { hasSwitchAt } = require('../utils/switchAtHelper')

const INTERVAL_MS = 5 * 60 * 1000
// 5 分钟内读过的账户跳过（管理界面也会刷新快照）
const MIN_AGE_MS = 5 * 60 * 1000

let timer = null
let running = false

const isDue = (account, now) => {
  const updatedAt = Date.parse(account.claudeUsageUpdatedAt)
  return Number.isNaN(updatedAt) || now - updatedAt >= MIN_AGE_MS
}
// Setup Token 账户没有 user:profile 权限，读取不到 oauth/usage
const hasProfileScope = (a) => (a.scopes || '').split(' ').includes('user:profile')
const isLive = (a) =>
  a.isActive === 'true' && a.status === 'active' && !!a.accessToken && hasProfileScope(a)

// 返回 { watched, refreshed, failed }；watched 为设置了 switchAt 的账户数
async function refreshOnce() {
  const result = { watched: 0, refreshed: 0, failed: 0 }
  const now = Date.now()
  const accounts = (await redis.getAllClaudeAccounts()).filter(hasSwitchAt)
  result.watched = accounts.length

  // 逐个读取：并发请求容易触发 429
  for (const account of accounts.filter((a) => isLive(a) && isDue(a, now))) {
    try {
      const usage = await claudeAccountService.fetchOAuthUsage(account.id)
      if (!usage) {
        result.failed++
        continue
      }
      await claudeAccountService.updateClaudeUsageSnapshot(account.id, usage)
      result.refreshed++
    } catch (error) {
      result.failed++
      logger.warn(`⚠️ Failed to refresh usage of Claude account ${account.id}: ${error.message}`)
    }
  }
  return result
}

async function tick() {
  if (running) {
    return
  }
  running = true
  try {
    const { watched, refreshed, failed } = await refreshOnce()
    if (watched === 0) {
      stop()
      logger.info('📊 Usage refresh stopped: no account has a usage threshold')
      return
    }
    logger.debug(`📊 Usage refreshed: ${refreshed} accounts, ${failed} failed`)
  } catch (error) {
    logger.error('❌ Usage refresh failed:', error)
  } finally {
    running = false
  }
}

// 幂等：已启动则不重复启动
function start({ intervalMs = INTERVAL_MS } = {}) {
  if (timer) {
    return
  }
  timer = setInterval(tick, intervalMs)
  timer.unref?.()
  logger.info('📊 Usage refresh started (accounts with a usage threshold)')
}

function stop() {
  clearInterval(timer)
  timer = null
}

// 服务启动时调用：只有存在设置了 switchAt 的 OAuth 账户时才启动
async function startIfNeeded() {
  const accounts = await redis.getAllClaudeAccounts()
  if (accounts.some(hasSwitchAt)) {
    start()
  }
}

const isRunning = () => timer !== null

module.exports = { refreshOnce, start, stop, startIfNeeded, isRunning }
