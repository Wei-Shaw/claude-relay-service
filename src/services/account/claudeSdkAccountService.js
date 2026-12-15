// claude-sdk 账户：请求由 claude-sdk 容器中的官方 CLI 发出
// 这里不保存任何 token：订阅凭据只在容器内（每个账户一个 CLAUDE_CONFIG_DIR），从不外传
const { v4: uuidv4 } = require('uuid')
const redis = require('../../models/redis')

const ACCOUNT_KEY_PREFIX = 'claude_sdk_account:'
const INDEX_KEY = 'claude_sdk_accounts'

// 白名单写入：即使请求里误带 token 也不会被保存
const WRITABLE = ['name', 'description', 'priority', 'schedulable', 'isActive', 'status']

const client = () => redis.getClientSafe()

// 与 Console 账户一致：isActive、schedulable 读出为布尔值
const fromHash = (data) =>
  data && data.id
    ? {
        ...data,
        isActive: data.isActive === 'true',
        schedulable: data.schedulable !== 'false',
        platform: 'claude-sdk'
      }
    : null

async function createAccount({ name, description = '', priority = 50, schedulable = true } = {}) {
  const account = {
    id: uuidv4(),
    name: String(name || ''),
    description: String(description || ''),
    priority: String(priority ?? 50),
    isActive: 'true',
    status: 'active',
    schedulable: String(schedulable !== false && schedulable !== 'false'),
    lastUsedAt: '',
    createdAt: new Date().toISOString()
  }
  await client().hset(`${ACCOUNT_KEY_PREFIX}${account.id}`, account)
  await client().sadd(INDEX_KEY, account.id)
  return fromHash(account)
}

async function getAccount(id) {
  return fromHash(await client().hgetall(`${ACCOUNT_KEY_PREFIX}${id}`))
}

async function getAllAccounts() {
  const ids = await client().smembers(INDEX_KEY)
  const accounts = await Promise.all(ids.map(getAccount))
  return accounts.filter(Boolean)
}

async function updateAccount(id, updates = {}) {
  if (!(await getAccount(id))) {
    throw new Error(`Claude SDK account not found: ${id}`)
  }
  const fields = {}
  for (const key of WRITABLE) {
    if (updates[key] !== undefined) {
      fields[key] = String(updates[key] ?? '')
    }
  }
  if (Object.keys(fields).length > 0) {
    await client().hset(`${ACCOUNT_KEY_PREFIX}${id}`, fields)
  }
  return getAccount(id)
}

// 只记录最近使用时间（中转成功后调用）
const touchAccount = (id) =>
  client().hset(`${ACCOUNT_KEY_PREFIX}${id}`, { lastUsedAt: new Date().toISOString() })

async function deleteAccount(id) {
  await client().del(`${ACCOUNT_KEY_PREFIX}${id}`)
  await client().srem(INDEX_KEY, id)
}

module.exports = {
  ACCOUNT_KEY_PREFIX,
  INDEX_KEY,
  createAccount,
  getAccount,
  getAllAccounts,
  updateAccount,
  touchAccount,
  deleteAccount
}
