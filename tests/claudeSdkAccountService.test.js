// claude-sdk accounts: Redis storage (in-memory mock), never any token
const mockHashes = new Map()
const mockSets = new Map()
const mockClient = {
  hset: jest.fn(async (key, data) => mockHashes.set(key, { ...mockHashes.get(key), ...data })),
  hgetall: jest.fn(async (key) => ({ ...mockHashes.get(key) })),
  sadd: jest.fn(async (key, id) => mockSets.set(key, new Set([...(mockSets.get(key) || []), id]))),
  srem: jest.fn(async (key, id) => mockSets.get(key)?.delete(id)),
  smembers: jest.fn(async (key) => [...(mockSets.get(key) || [])]),
  del: jest.fn(async (...keys) => keys.forEach((k) => mockHashes.delete(k)))
}
jest.mock('../src/models/redis', () => ({ getClientSafe: () => mockClient }))

const service = require('../src/services/account/claudeSdkAccountService')

describe('claudeSdkAccountService', () => {
  beforeEach(() => {
    mockHashes.clear()
    mockSets.clear()
  })

  it('creates an account with its defaults', async () => {
    const created = await service.createAccount({ name: 'Max' })
    expect(await service.getAccount(created.id)).toEqual({
      id: created.id,
      name: 'Max',
      description: '',
      priority: '50',
      isActive: true,
      status: 'active',
      schedulable: true,
      lastUsedAt: '',
      createdAt: expect.any(String),
      platform: 'claude-sdk'
    })
    expect(mockHashes.has(`claude_sdk_account:${created.id}`)).toBe(true)
  })

  it('keeps the given values', async () => {
    const { id } = await service.createAccount({
      name: 'b',
      description: 'd',
      priority: 10,
      schedulable: false
    })
    expect(await service.getAccount(id)).toMatchObject({
      description: 'd',
      priority: '10',
      schedulable: false
    })
  })

  it('never stores a token, even when one is sent', async () => {
    const { id } = await service.createAccount({
      name: 'c',
      accessToken: 'sk-ant-oat-test',
      refreshToken: 'sk-ant-ort-test'
    })
    await service.updateAccount(id, { accessToken: 'sk-ant-oat-2', claudeAiOauth: { x: 1 } })
    expect(JSON.stringify([...mockHashes.values()])).not.toMatch(
      /sk-ant|accessToken|refreshToken|claudeAiOauth/
    )
  })

  it('getAccount returns null for an unknown id', async () => {
    expect(await service.getAccount('missing')).toBeNull()
  })

  it('getAllAccounts reads the index, deleteAccount removes the account and its id', async () => {
    const a = await service.createAccount({ name: 'a' })
    const b = await service.createAccount({ name: 'b' })
    expect((await service.getAllAccounts()).map((x) => x.name).sort()).toEqual(['a', 'b'])

    await service.deleteAccount(a.id)
    expect(await service.getAccount(a.id)).toBeNull()
    expect(mockSets.get('claude_sdk_accounts').has(a.id)).toBe(false)
    expect((await service.getAllAccounts()).map((x) => x.id)).toEqual([b.id])
  })

  it('updateAccount changes the writable fields, and fails for an unknown id', async () => {
    const { id } = await service.createAccount({ name: 'a' })
    await service.updateAccount(id, { name: 'z', priority: 5, isActive: false })
    expect(await service.getAccount(id)).toMatchObject({
      name: 'z',
      priority: '5',
      isActive: false
    })
    await expect(service.updateAccount('missing', { name: 'x' })).rejects.toThrow(/not found/)
  })

  it('touchAccount sets lastUsedAt', async () => {
    const { id } = await service.createAccount({ name: 'a' })
    await service.touchAccount(id)
    expect((await service.getAccount(id)).lastUsedAt).not.toBe('')
  })
})
