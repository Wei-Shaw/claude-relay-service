/**
 * Claude 账户按用量百分比切换（switchAt）
 *
 * 每个账户可设置切换阈值 switchAt（1-100）：任一配额窗口用量达到阈值时暂停调度，
 * 直到窗口重置；周窗口按当前速度推算会在重置前用完时降低优先级。
 * 未设置 switchAt 的账户不读取配额、不参与判断，调度顺序与原来完全一致。
 */
const config = require('../../config/config')
const redis = require('../models/redis')
const logger = require('../utils/logger')
const { sortAccountsByPriority } = require('../utils/commonHelper')
const { getRateLimitModelFamily } = require('../utils/modelHelper')
const { parseSwitchAt, hasSwitchAt } = require('../utils/switchAtHelper')
const claudeAccountService = require('./account/claudeAccountService')
const claudeConsoleAccountService = require('./account/claudeConsoleAccountService')

// 窗口重置后多等 30 秒再恢复，避免拿到重置前的旧数据
const RESET_MARGIN_MS = 30000
// 不超过一天的窗口不做推算（5 小时窗口、Console 每日额度）
const SHORT_WINDOW_MAX_SECONDS = 86400
const HOUR_MS = 3600000

const STATES = Object.freeze({
  NORMAL: 'normal',
  DEPRIORITIZED: 'deprioritized',
  EXCLUDED: 'excluded'
})

const NORMAL = Object.freeze({
  state: STATES.NORMAL,
  reasonParams: null,
  resumeAt: null,
  projection: null
})

// ---- 配额窗口 ----
// 窗口格式：{ label, utilization, resetsAt, lengthSeconds, model }
// label 为 fiveHour / sevenDay / daily，或按模型计算的周窗口的模型名

const toWindow = (label, data, lengthSeconds, model = null) => ({
  label,
  utilization: data?.utilization ?? null,
  resetsAt: data?.resetsAt ?? null,
  lengthSeconds,
  model
})

// OAuth 账户：最近一次读取的 oauth/usage 快照（sevenDayOpus 已包含在按模型的窗口中）
function windowsForClaudeOfficial(account) {
  const snapshot = claudeAccountService.buildClaudeUsageSnapshot(account)
  if (!snapshot) {
    return []
  }
  return [
    toWindow('fiveHour', snapshot.fiveHour, 18000),
    toWindow('sevenDay', snapshot.sevenDay, 604800),
    ...(snapshot.sevenDayScopedModels || []).map((m) =>
      toWindow(m.modelName, m, 604800, m.modelName)
    )
  ]
}

// 下一个零点（config.system.timezoneOffset 时区）：账户每日费用按该时区的日期统计
function nextMidnight(now = Date.now()) {
  const offsetMs = (config.system?.timezoneOffset || 8) * HOUR_MS
  const local = new Date(now + offsetMs)
  const midnight =
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + 1) - offsetMs
  return new Date(midnight).toISOString()
}

// Console 账户：每日额度（dailyQuota 美元）的使用百分比
async function windowsForConsole(account) {
  const dailyQuota = parseFloat(account.dailyQuota || '0')
  if (!(dailyQuota > 0)) {
    return []
  }
  // 只读当日费用（不用 getAccountUsageStats，避免每次调度读取全部统计）
  const cost = Number(await redis.getAccountDailyCost(account.id)) || 0
  return [
    {
      label: 'daily',
      utilization: (cost / dailyQuota) * 100,
      resetsAt: nextMidnight(),
      lengthSeconds: 86400,
      model: null
    }
  ]
}

const windowsOf = {
  'claude-official': async (account) => windowsForClaudeOfficial(account),
  'claude-console': windowsForConsole
}

// ---- 判断（纯函数） ----

// 参与判断的窗口：用量为数字、未过重置时间 + 30 秒、且与请求模型同一家族（按模型的窗口；
// allModels 为 true 时全部计入，用于管理界面）
function countedWindows(windows, model, now, allModels = false) {
  const family = getRateLimitModelFamily(model)
  return (windows || []).filter((w) => {
    if (typeof w.utilization !== 'number' || !Number.isFinite(w.utilization)) {
      return false
    }
    const resetsAt = w.resetsAt ? Date.parse(w.resetsAt) : NaN
    if (Number.isFinite(resetsAt) && resetsAt + RESET_MARGIN_MS < now) {
      return false
    }
    return allModels || !w.model || (!!family && getRateLimitModelFamily(w.model) === family)
  })
}

// 长窗口按当前速度推算重置时的用量；开头一天数据太少，不推算
function projectionOf(w, now) {
  const resetsAt = w.resetsAt ? Date.parse(w.resetsAt) : NaN
  if (w.lengthSeconds <= SHORT_WINDOW_MAX_SECONDS || !Number.isFinite(resetsAt)) {
    return null
  }
  const elapsedSeconds = w.lengthSeconds - (resetsAt - now) / 1000
  if (elapsedSeconds < SHORT_WINDOW_MAX_SECONDS) {
    return null
  }
  return (w.utilization * w.lengthSeconds) / elapsedSeconds
}

/**
 * @param {{ windows: object[], switchAt: number|null, model: string|null, now: number,
 *   allModels?: boolean }} input
 * @returns {{ state: string, reasonParams: object|null, resumeAt: string|null, projection: number|null }}
 */
function judgeAccount({ windows, switchAt, model, now, allModels = false }) {
  if (!Number.isFinite(switchAt)) {
    return NORMAL
  }
  const counted = countedWindows(windows, model, now, allModels)

  let projection = null
  let behind = null
  for (const w of counted) {
    const p = projectionOf(w, now)
    if (p !== null && (projection === null || p > projection)) {
      projection = p
      behind = w
    }
  }

  const full = counted.filter((w) => w.utilization >= switchAt)
  if (full.length > 0) {
    const top = full.reduce((a, w) => (w.utilization > a.utilization ? w : a))
    // 所有达到阈值的窗口都重置后才恢复
    const resets = full.map((w) => (w.resetsAt ? Date.parse(w.resetsAt) : NaN))
    const resumeAt = resets.every(Number.isFinite)
      ? new Date(Math.max(...resets) + RESET_MARGIN_MS).toISOString()
      : null
    return {
      state: STATES.EXCLUDED,
      reasonParams: { window: top.label, percent: Math.round(top.utilization) },
      resumeAt,
      projection
    }
  }

  if (projection !== null && projection > 100) {
    return {
      state: STATES.DEPRIORITIZED,
      reasonParams: { window: behind.label, percent: Math.round(projection) },
      resumeAt: null,
      projection
    }
  }

  return { ...NORMAL, projection }
}

// ---- 调度器接入 ----

// 未设置阈值或非 Claude 账户：不读取配额，直接 normal
async function judgeSchedulerAccount(account, accountType, model) {
  if (!hasSwitchAt(account) || !windowsOf[accountType]) {
    return NORMAL
  }
  try {
    const windows = await windowsOf[accountType](account)
    return judgeAccount({
      windows,
      switchAt: parseSwitchAt(account.switchAt),
      model,
      now: Date.now()
    })
  } catch (error) {
    // 配额读取失败不应阻塞转发：按原有顺序处理
    logger.warn(`⚠️ Failed to judge usage threshold for account ${account?.id}: ${error.message}`)
    return NORMAL
  }
}

/**
 * 去掉达到阈值的账户，normal 在前、deprioritized 在后，各自按优先级排序。
 * 没有任何账户设置 switchAt 时，结果与 sortAccountsByPriority 完全相同。
 */
async function orderAccounts(accounts, model) {
  if (!accounts.some(hasSwitchAt)) {
    return sortAccountsByPriority(accounts)
  }
  const states = await Promise.all(
    accounts.map(async (a) => (await judgeSchedulerAccount(a, a.accountType, model)).state)
  )
  const pick = (state) => sortAccountsByPriority(accounts.filter((_, i) => states[i] === state))
  return [...pick(STATES.NORMAL), ...pick(STATES.DEPRIORITIZED)]
}

// 粘性会话检查：账户是否因达到阈值而暂停（deprioritized 的账户保留会话）
async function isExcluded(account, accountType, model) {
  const { state } = await judgeSchedulerAccount(account, accountType, model)
  if (state === STATES.EXCLUDED) {
    logger.info(`🚫 Account ${account.id} (${accountType}) reached its usage threshold`)
    return true
  }
  return false
}

// ---- 管理界面 ----

// 设置了 switchAt 的 Claude 账户的状态：{ [accountId]: { accountType, state, ... } }
// allModels：按模型的周窗口也计入（管理界面显示账户整体状态）
async function getRotationStates({ allModels = true } = {}) {
  const [official, consoleAccounts] = await Promise.all([
    redis.getAllClaudeAccounts(),
    claudeConsoleAccountService.getAllAccounts()
  ])
  const entries = [
    ...official.map((a) => [a, 'claude-official']),
    ...consoleAccounts.map((a) => [a, 'claude-console'])
  ].filter(([a]) => hasSwitchAt(a))

  const states = await Promise.all(
    entries.map(async ([account, accountType]) => {
      const switchAt = parseSwitchAt(account.switchAt)
      try {
        const windows = await windowsOf[accountType](account)
        const { state, reasonParams, resumeAt } = judgeAccount({
          windows,
          switchAt,
          model: null,
          now: Date.now(),
          allModels
        })
        return [account.id, { accountType, state, reasonParams, resumeAt, switchAt, windows }]
      } catch (error) {
        // 单个账户读取失败不影响其他账户：显示为 normal，与调度器的处理一致
        logger.warn(`⚠️ Failed to read usage windows of account ${account.id}: ${error.message}`)
        return [account.id, { accountType, ...NORMAL, switchAt, windows: [] }]
      }
    })
  )
  return Object.fromEntries(states)
}

module.exports = {
  STATES,
  RESET_MARGIN_MS,
  SHORT_WINDOW_MAX_SECONDS,
  windowsForClaudeOfficial,
  windowsForConsole,
  judgeAccount,
  judgeSchedulerAccount,
  orderAccounts,
  isExcluded,
  getRotationStates
}
