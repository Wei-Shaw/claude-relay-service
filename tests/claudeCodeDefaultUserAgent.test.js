// 默认 User-Agent：Anthropic 对过旧的 claude-cli 版本返回 400 claude_code_version_too_old，
// 默认值必须可配置，且在旧配置文件缺少该项时回退到内置的新版本。

const mockGet = jest.fn()

jest.mock('../src/models/redis', () => ({
  getClient: () => ({ get: mockGet })
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn()
}))
jest.mock('../src/utils/performanceOptimizer', () => ({
  getCachedConfig: () => null,
  setCachedConfig: jest.fn(),
  deleteCachedConfig: jest.fn()
}))

const loadService = (claudeConfig) => {
  jest.resetModules()
  jest.doMock('../config/config', () => ({ claude: claudeConfig }))
  return require('../src/services/claudeCodeHeadersService')
}

describe('Claude Code default User-Agent', () => {
  beforeEach(() => {
    mockGet.mockReset()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('uses config.claude.defaultUserAgent when the account has no stored headers', async () => {
    mockGet.mockResolvedValue(null)
    const service = loadService({ defaultUserAgent: 'claude-cli/9.9.9 (external, cli)' })

    const headers = await service.getAccountHeaders('acct-1')

    expect(headers['user-agent']).toBe('claude-cli/9.9.9 (external, cli)')
  })

  it('falls back to the built-in version when the config file lacks the key', async () => {
    mockGet.mockResolvedValue(null)
    const service = loadService({})

    const headers = await service.getAccountHeaders('acct-1')

    expect(headers['user-agent']).toBe('claude-cli/2.1.347 (external, cli)')
  })

  it('keeps headers captured from a newer real Claude Code client', async () => {
    const captured = { 'user-agent': 'claude-cli/3.0.0 (external, cli)', 'x-app': 'cli' }
    mockGet.mockResolvedValue(JSON.stringify({ headers: captured, version: '3.0.0' }))
    const service = loadService({ defaultUserAgent: 'claude-cli/2.1.347 (external, cli)' })

    const headers = await service.getAccountHeaders('acct-1')

    expect(headers).toEqual(captured)
  })
})
