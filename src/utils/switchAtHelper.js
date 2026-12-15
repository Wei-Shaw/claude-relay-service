/**
 * Claude 账户的用量切换阈值 switchAt（1-100 的整数）
 * 未设置（undefined / null / ''）表示关闭：账户不参与用量切换，旧数据无需迁移。
 */
const isUnset = (value) => value === undefined || value === null || value === ''

function isValidSwitchAt(value) {
  if (isUnset(value)) {
    return true
  }
  // Number(true) 为 1：只接受数字和非空字符串
  if (typeof value !== 'number' && typeof value !== 'string') {
    return false
  }
  const n = Number(value)
  return Number.isInteger(n) && n >= 1 && n <= 100
}

// 读取：有效阈值返回数字，未设置或无效返回 null（视为关闭，不会当作 0）
const parseSwitchAt = (value) => (!isUnset(value) && isValidSwitchAt(value) ? Number(value) : null)

// 写入 Redis：关闭时为空字符串
const formatSwitchAt = (value) => {
  const n = parseSwitchAt(value)
  return n === null ? '' : String(n)
}

const hasSwitchAt = (account) => parseSwitchAt(account?.switchAt) !== null

module.exports = { isValidSwitchAt, parseSwitchAt, formatSwitchAt, hasSwitchAt }
