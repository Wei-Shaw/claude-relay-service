const mockStore = new Map()

jest.mock('../src/models/redis', () => ({
  client: {
    get: jest.fn(async (key) => mockStore.get(key) || null),
    set: jest.fn(async (key, value) => mockStore.set(key, value))
  }
}))
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  success: jest.fn()
}))
jest.mock(
  '../config/config',
  () => ({ security: { encryptionKey: 'test-encryption-key-0123456789ab' } }),
  { virtual: true }
)

const webhookConfigService = require('../src/services/webhookConfigService')

const platform = {
  id: 'p1',
  type: 'telegram',
  name: 'tg',
  enabled: true,
  botToken: '123456:SECRET-BOT-TOKEN',
  chatId: '42'
}

describe('webhook config storage', () => {
  beforeEach(() => {
    mockStore.clear()
  })

  it('does not store platform secrets in plaintext', async () => {
    await webhookConfigService.saveConfig({ enabled: true, platforms: [platform] })

    const stored = mockStore.get('webhook_config:default')
    expect(stored).not.toContain('SECRET-BOT-TOKEN')

    const config = await webhookConfigService.getConfig()
    expect(config.platforms[0].botToken).toBe('123456:SECRET-BOT-TOKEN')
  })

  it('still reads a config stored in plaintext by older versions', async () => {
    mockStore.set(
      'webhook_config:default',
      JSON.stringify({ enabled: true, platforms: [platform] })
    )

    const config = await webhookConfigService.getConfig()
    expect(config.enabled).toBe(true)
    expect(config.platforms[0].botToken).toBe('123456:SECRET-BOT-TOKEN')
  })
})
