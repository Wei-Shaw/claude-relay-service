const config = require('../../config/config')

// 旧版 config.js 可能没有 claude.defaultUserAgent，此时回退到这里
// Anthropic 会以 400 claude_code_version_too_old 拒绝过旧的 claude-cli 版本
const FALLBACK_CLAUDE_CODE_USER_AGENT = 'claude-cli/2.1.347 (external, cli)'

const getDefaultClaudeCodeUserAgent = () =>
  config.claude?.defaultUserAgent || FALLBACK_CLAUDE_CODE_USER_AGENT

module.exports = { FALLBACK_CLAUDE_CODE_USER_AGENT, getDefaultClaudeCodeUserAgent }
