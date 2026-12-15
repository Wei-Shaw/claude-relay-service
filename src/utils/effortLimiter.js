// API Key 级别的最大推理强度：转发前把请求体里的 effort 和 thinking 预算压到上限以内
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
// 各上限对应的 thinking.budget_tokens 上限，max 不限
const BUDGET_CAP = { low: 2048, medium: 8192, high: 16384, xhigh: 32768, max: null }

// 空值或缺省表示不限制（旧 Key 在 Redis 里没有该字段）
const isValidMaxEffort = (value) => !value || EFFORTS.includes(value)

// xhigh 仅新模型支持（Opus >= 4.7、Opus/Sonnet 5.x、Fable）；未知模型按不支持处理
const supportsXHighEffort = (model) => {
  const name = String(model || '').toLowerCase()
  if (name.includes('fable')) {
    return true
  }
  // 次版本号最多两位，避免把日期后缀（如 -20250514）当成版本
  const match = /(opus|sonnet)-(\d+)(?:[-.](\d{1,2}))?(?!\d)/.exec(name)
  if (!match) {
    return false
  }
  const major = Number(match[2])
  const minor = Number(match[3] || 0)
  return major >= 5 || (match[1] === 'opus' && major === 4 && minor >= 7)
}

// 原地修改并返回同一对象；非对象请求体或未知上限时不做任何改动
const clampEffort = (body, maxEffort) => {
  if (!EFFORTS.includes(maxEffort) || !body || typeof body !== 'object' || Array.isArray(body)) {
    return body
  }
  const config = body.output_config
  if (EFFORTS.indexOf(config?.effort) > EFFORTS.indexOf(maxEffort)) {
    // 降到 xhigh 时，旧模型不接受该值，改用 high
    config.effort = maxEffort === 'xhigh' && !supportsXHighEffort(body.model) ? 'high' : maxEffort
  }
  const cap = BUDGET_CAP[maxEffort]
  const { thinking } = body
  // 仅对仍使用 thinking.type: 'enabled' 的模型生效；不依赖 max_tokens（count_tokens 请求没有它）
  if (cap && thinking?.type === 'enabled' && thinking.budget_tokens > cap) {
    thinking.budget_tokens = cap
  }
  return body
}

module.exports = { EFFORTS, BUDGET_CAP, isValidMaxEffort, supportsXHighEffort, clampEffort }
