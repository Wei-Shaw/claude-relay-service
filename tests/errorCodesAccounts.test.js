// Error codes of the account routes: each response keeps its status and body, plus a `code`
const express = require('express')
const request = require('supertest')
const fs = require('fs')
const path = require('path')
const espree = require('espree')

// Any method of a mocked module is a jest.fn() resolving to undefined unless set by a test
const mockModule = () => {
  const fns = {}
  return new Proxy(fns, {
    get: (target, key) => {
      if (typeof key === 'symbol' || key === '__esModule' || key === 'then') {
        return undefined
      }
      if (!target[key]) {
        target[key] = jest.fn()
      }
      return target[key]
    }
  })
}

jest.mock('../src/middleware/auth', () => ({
  authenticateAdmin: (req, res, next) => next()
}))
jest.mock('../src/utils/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  success: jest.fn()
}))
jest.mock('../src/routes/admin/utils', () => ({
  formatAccountExpiry: jest.fn((account) => account),
  mapExpiryField: jest.fn((updates) => updates)
}))
jest.mock('../src/models/redis', () => mockModule())
jest.mock('../src/services/accountGroupService', () => mockModule())
jest.mock('../src/services/apiKeyService', () => mockModule())
jest.mock('../src/services/accountTestSchedulerService', () => mockModule())
jest.mock('../src/services/relay/claudeRelayService', () => mockModule())
jest.mock('../src/services/relay/claudeConsoleRelayService', () => mockModule())
jest.mock('../src/handlers/geminiHandlers', () => mockModule())
jest.mock('../src/utils/webhookNotifier', () => mockModule())
jest.mock('../src/utils/oauthHelper', () => mockModule())
jest.mock('../src/utils/workosOAuthHelper', () => mockModule())
jest.mock('../src/utils/costCalculator', () => mockModule())
jest.mock('../src/utils/proxyHelper', () => mockModule())
jest.mock('../src/utils/testPayloadHelper', () => mockModule())
jest.mock('../src/utils/grokHelper', () => mockModule())
for (const name of [
  'azureOpenai',
  'bedrock',
  'ccr',
  'claude',
  'claudeConsole',
  'droid',
  'gemini',
  'geminiApi',
  'grok',
  'openai',
  'openaiResponses'
]) {
  jest.mock(`../src/services/account/${name}AccountService`, () => mockModule())
}

const { CodedError } = require('../src/utils/errorCodes')
const accountGroupService = require('../src/services/accountGroupService')
const accountTestSchedulerService = require('../src/services/accountTestSchedulerService')
const openaiAccountService = require('../src/services/account/openaiAccountService')

// zh-CN text of each code: the admin shows it in place of the server's text
const zhCN = {
  ...require('../web/admin-spa/src/i18n/locales/zh-CN/errors.common.json'),
  ...require('../web/admin-spa/src/i18n/locales/zh-CN/errors.accounts.json')
}
// String literals a value may hold: the value itself, or both branches of a ternary
const literals = (node) => {
  if (node?.type === 'Literal' && typeof node.value === 'string') {
    return [node.value]
  }
  if (node?.type === 'ConditionalExpression') {
    return [...literals(node.consequent), ...literals(node.alternate)]
  }
  return []
}
const walk = (node, fn) => {
  if (!node || typeof node.type !== 'string') {
    return
  }
  fn(node)
  for (const value of Object.values(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (child && typeof child.type === 'string') {
        walk(child, fn)
      }
    }
  }
}
const hasChinese = (text) => /[\u4e00-\u9fff]/.test(text)
const interpolate = (text, params = {}) => text.replace(/\{(\w+)\}/g, (_m, k) => params[k])

const app = (router, prefix = '/admin') => {
  const a = express()
  a.use(express.json())
  a.use(prefix, router)
  return a
}

const routes = {
  accountGroups: app(require('../src/routes/admin/accountGroups')),
  azure: app(require('../src/routes/admin/azureOpenaiAccounts')),
  bedrock: app(require('../src/routes/admin/bedrockAccounts')),
  ccr: app(require('../src/routes/admin/ccrAccounts')),
  claude: app(require('../src/routes/admin/claudeAccounts')),
  claudeConsole: app(require('../src/routes/admin/claudeConsoleAccounts')),
  droid: app(require('../src/routes/admin/droidAccounts')),
  gemini: app(require('../src/routes/admin/geminiAccounts')),
  geminiApi: app(require('../src/routes/admin/geminiApiAccounts')),
  grok: app(require('../src/routes/admin/grokAccounts')),
  openai: app(require('../src/routes/admin/openaiAccounts')),
  openaiResponses: app(require('../src/routes/admin/openaiResponsesAccounts'))
}

const send = (route, method, path, body) =>
  request(routes[route])[method](`/admin${path}`).send(body)

// [label, route, method, path, request body, status, body before the change, code, params]
const cases = [
  [
    'group not found',
    'accountGroups',
    'get',
    '/g1',
    undefined,
    404,
    { error: '分组不存在' },
    'GROUP_NOT_FOUND'
  ],
  [
    'group members of a missing group',
    'accountGroups',
    'get',
    '/g1/members',
    undefined,
    404,
    { error: '分组不存在' },
    'GROUP_NOT_FOUND'
  ],
  [
    'azure name missing',
    'azure',
    'post',
    '/azure-openai-accounts',
    {},
    400,
    { success: false, message: 'Account name is required' },
    'ACCOUNT_NAME_REQUIRED'
  ],
  [
    'azure toggle missing account',
    'azure',
    'put',
    '/azure-openai-accounts/a1/toggle',
    {},
    404,
    { success: false, message: 'Account not found' },
    'ACCOUNT_NOT_FOUND'
  ],
  [
    'bedrock name missing',
    'bedrock',
    'post',
    '/',
    {},
    400,
    { error: 'Name is required' },
    'ACCOUNT_NAME_REQUIRED'
  ],
  [
    'bedrock priority',
    'bedrock',
    'post',
    '/',
    { name: 'a', priority: 500 },
    400,
    { error: 'Priority must be between 1 and 100' },
    'ACCOUNT_PRIORITY_INVALID'
  ],
  [
    'claude switchAt',
    'claude',
    'post',
    '/claude-accounts',
    { name: 'a', switchAt: 101 },
    400,
    { error: 'switchAt must be an integer between 1 and 100, or empty' },
    'ACCOUNT_SWITCH_AT_INVALID'
  ],
  [
    'claude console switchAt',
    'claudeConsole',
    'put',
    '/claude-console-accounts/c1',
    { switchAt: 85.5 },
    400,
    { error: 'switchAt must be an integer between 1 and 100, or empty' },
    'ACCOUNT_SWITCH_AT_INVALID'
  ],
  [
    'ccr required fields',
    'ccr',
    'post',
    '/',
    {},
    400,
    { error: 'Name, API URL and API Key are required' },
    'ACCOUNT_NAME_URL_KEY_REQUIRED'
  ],
  [
    'ccr toggle missing account',
    'ccr',
    'put',
    '/a1/toggle',
    {},
    404,
    { error: 'Account not found' },
    'ACCOUNT_NOT_FOUND'
  ],
  [
    'claude exchange without code',
    'claude',
    'post',
    '/claude-accounts/exchange-code',
    {},
    400,
    { error: 'Session ID and authorization code (or callback URL) are required' },
    'OAUTH_SESSION_AND_CODE_REQUIRED'
  ],
  [
    'claude exchange with unknown session',
    'claude',
    'post',
    '/claude-accounts/exchange-code',
    { sessionId: 's', authorizationCode: 'c' },
    400,
    { error: 'Invalid or expired OAuth session' },
    'OAUTH_SESSION_INVALID'
  ],
  [
    'claude cron too long',
    'claude',
    'put',
    '/claude-accounts/a1/test-config',
    { enabled: true, cronExpression: 'x'.repeat(101) },
    400,
    { error: 'Invalid parameter', message: 'cronExpression too long (max 100 characters)' },
    'TEST_CRON_EXPRESSION_TOO_LONG',
    { max: 100 }
  ],
  [
    'claude invalid cron',
    'claude',
    'put',
    '/claude-accounts/a1/test-config',
    { enabled: true, cronExpression: 'bad' },
    400,
    {
      error: 'Invalid parameter',
      message:
        'Invalid cron expression: bad. Format: "minute hour day month weekday" (e.g., "0 8 * * *" for daily at 8:00)'
    },
    'TEST_CRON_EXPRESSION_INVALID',
    { expression: 'bad' }
  ],
  [
    'claude test config of a missing account',
    'claude',
    'put',
    '/claude-accounts/a1/test-config',
    { enabled: true, cronExpression: '0 8 * * *' },
    404,
    { error: 'Account not found', message: 'Claude account a1 not found' },
    'CLAUDE_ACCOUNT_ID_NOT_FOUND',
    { accountId: 'a1' },
    () => accountTestSchedulerService.validateCronExpression.mockReturnValue(true)
  ],
  [
    'claude temp unavailable ttl',
    'claude',
    'post',
    '/claude-accounts',
    { name: 'a', tempUnavailable503TtlSeconds: 'abc' },
    400,
    { error: 'tempUnavailable503TtlSeconds must be a non-negative integer' },
    'NON_NEGATIVE_INTEGER_REQUIRED',
    { field: 'tempUnavailable503TtlSeconds' }
  ],
  [
    'console model missing',
    'claudeConsole',
    'post',
    '/claude-console-accounts/a1/test',
    {},
    400,
    { error: 'model is required' },
    'TEST_MODEL_REQUIRED'
  ],
  [
    'console max concurrent tasks',
    'claudeConsole',
    'post',
    '/claude-console-accounts',
    { name: 'a', apiUrl: 'u', apiKey: 'k', maxConcurrentTasks: -1 },
    400,
    { error: 'maxConcurrentTasks must be a non-negative integer' },
    'NON_NEGATIVE_INTEGER_REQUIRED',
    { field: 'maxConcurrentTasks' }
  ],
  [
    'droid session id missing',
    'droid',
    'post',
    '/droid-accounts/exchange-code',
    {},
    400,
    { error: 'Session ID is required' },
    'OAUTH_SESSION_ID_REQUIRED'
  ],
  [
    'droid account type',
    'droid',
    'post',
    '/droid-accounts',
    { accountType: 'x' },
    400,
    { error: '账户类型必须是 shared、dedicated 或 group' },
    'ACCOUNT_TYPE_INVALID'
  ],
  [
    'gemini session id missing',
    'gemini',
    'post',
    '/poll-auth-status',
    {},
    400,
    { error: 'Session ID is required' },
    'OAUTH_SESSION_ID_REQUIRED'
  ],
  [
    'gemini code missing',
    'gemini',
    'post',
    '/exchange-code',
    {},
    400,
    { error: 'Authorization code is required' },
    'OAUTH_CODE_REQUIRED'
  ],
  [
    'gemini-api account type',
    'geminiApi',
    'post',
    '/gemini-api-accounts',
    { accountType: 'x' },
    400,
    { success: false, error: 'Invalid account type. Must be "shared", "dedicated" or "group"' },
    'ACCOUNT_TYPE_INVALID'
  ],
  [
    'gemini-api missing account',
    'geminiApi',
    'get',
    '/gemini-api-accounts/a1',
    undefined,
    404,
    { success: false, message: 'Account not found' },
    'ACCOUNT_NOT_FOUND'
  ],
  [
    'grok exchange params',
    'grok',
    'post',
    '/grok-accounts/exchange-code',
    {},
    400,
    { success: false, message: '缺少必要参数' },
    'OAUTH_PARAMS_MISSING'
  ],
  [
    'grok toggle missing account',
    'grok',
    'put',
    '/grok-accounts/a1/toggle',
    {},
    404,
    { success: false, message: 'Account not found' },
    'ACCOUNT_NOT_FOUND'
  ],
  [
    'openai exchange params',
    'openai',
    'post',
    '/exchange-code',
    {},
    400,
    { success: false, message: '缺少必要参数' },
    'OAUTH_PARAMS_MISSING'
  ],
  [
    'openai exchange with unknown session',
    'openai',
    'post',
    '/exchange-code',
    { code: 'c', sessionId: 's' },
    400,
    { success: false, message: '会话已过期或无效' },
    'OAUTH_SESSION_INVALID'
  ],
  [
    'openai-responses group missing',
    'openaiResponses',
    'post',
    '/openai-responses-accounts',
    { accountType: 'group' },
    400,
    { success: false, error: 'Group ID is required for group type accounts' },
    'ACCOUNT_GROUP_REQUIRED'
  ],
  [
    'openai-responses missing account',
    'openaiResponses',
    'put',
    '/openai-responses-accounts/a1',
    {},
    404,
    { success: false, error: 'Account not found' },
    'ACCOUNT_NOT_FOUND'
  ],
  [
    'openai create when the token refresh fails',
    'openai',
    'post',
    '/',
    { name: 'a', needsImmediateRefresh: true, requireRefreshSuccess: true },
    400,
    { success: false, message: '账户创建失败', error: 'boom' },
    'ACCOUNT_CREATE_REFRESH_FAILED',
    undefined,
    () => {
      openaiAccountService.createAccount.mockResolvedValueOnce({ id: 't1' })
      openaiAccountService.refreshAccountToken.mockRejectedValueOnce(new Error('boom'))
    }
  ],
  [
    'openai update when the token refresh fails',
    'openai',
    'put',
    '/a1',
    {
      openaiOauth: { refreshToken: 'r' },
      needsImmediateRefresh: true,
      requireRefreshSuccess: true
    },
    400,
    { success: false, message: '更新失败', error: 'boom' },
    'ACCOUNT_UPDATE_FAILED',
    undefined,
    () => {
      openaiAccountService.getAccount.mockResolvedValueOnce({ id: 'a1' })
      openaiAccountService.refreshAccountToken.mockRejectedValueOnce(new Error('boom'))
    }
  ]
]

describe('account routes send a stable error code', () => {
  afterEach(() => {
    jest.clearAllMocks()
    accountTestSchedulerService.validateCronExpression.mockReset()
  })

  // One array argument: a row shorter than the callback would make Jest wait for `done`
  it.each(cases.map((c) => [c[0], c]))('%s', async (_label, c) => {
    const [, route, method, path, body, status, before, code, params, setup] = c
    setup?.()
    const res = await send(route, method, path, body)
    expect(res.status).toBe(status)
    expect(res.body).toEqual(params ? { ...before, code, params } : { ...before, code })
    // A Chinese text sent by the server must be the zh-CN text of its code, word for word
    const shown = before.message ?? before.error
    if (hasChinese(shown)) {
      expect(interpolate(zhCN[code], params)).toBe(shown)
    }
  })

  it('every Chinese text sent with a code is the zh-CN text of that code', () => {
    const files = [
      ...fs
        .readdirSync(path.join(__dirname, '../src/routes/admin'))
        .filter((name) => name.endsWith('Accounts.js') || name === 'accountGroups.js')
        .map((name) => path.join(__dirname, '../src/routes/admin', name)),
      path.join(__dirname, '../src/services/accountGroupService.js')
    ]
    // Parsed, not matched by regex, so a site on several lines or with a nested body is not missed
    const sites = []
    let calls = 0
    for (const file of files) {
      const src = fs.readFileSync(file, 'utf8')
      const ast = espree.parse(src, { ecmaVersion: 2022, range: true })
      const declarations = []
      walk(ast, (node) => {
        if (node.type === 'VariableDeclarator' && node.init?.type === 'ObjectExpression') {
          declarations.push(node)
        }
      })
      walk(ast, (node) => {
        const callee = node.callee?.name
        if (node.type === 'CallExpression' && callee === 'withCode') {
          let [body, code] = node.arguments
          if (body.type === 'Identifier') {
            // withCode(errorResponse, 'CODE'): the closest declaration before the call
            body = declarations
              .filter((d) => d.id.name === body.name && d.range[0] < node.range[0])
              .pop()?.init
          }
          const props = body?.type === 'ObjectExpression' ? body.properties : []
          const prop = ['message', 'error']
            .map((key) => props.find((p) => p.key?.name === key))
            .find(Boolean)
          sites.push({ file, code: code.value, texts: prop ? literals(prop.value) : [] })
        } else if (node.type === 'NewExpression' && callee === 'CodedError') {
          const [code, text] = node.arguments
          sites.push({ file, code: code.value, texts: literals(text) })
        }
      })
      calls += (src.match(/\bwithCode\(|\bnew CodedError\(/g) || []).length
    }
    // Guard: every call written in the files was analysed
    expect(sites).toHaveLength(calls)

    const chinese = sites.flatMap(({ file, code, texts }) =>
      texts.filter(hasChinese).map((text) => ({ file, code, text }))
    )
    expect(chinese.length).toBeGreaterThan(20)
    for (const { file, code, text } of chinese) {
      expect({ file, code, text: zhCN[code] }).toEqual({ file, code, text })
    }
    // No code carries two different Chinese texts
    const byCode = {}
    for (const { code, text } of chinese) {
      byCode[code] = [...new Set([...(byCode[code] || []), text])]
    }
    expect(Object.values(byCode).filter((texts) => texts.length > 1)).toEqual([])
  })

  it('passes on the code of an account group error', async () => {
    accountGroupService.createGroup.mockRejectedValue(
      new CodedError(
        'GROUP_PLATFORM_INVALID',
        '平台类型必须是 claude、gemini、openai、droid 或 grok'
      )
    )
    const res = await send('accountGroups', 'post', '/', { name: 'g', platform: 'x' })
    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: '平台类型必须是 claude、gemini、openai、droid 或 grok',
      code: 'GROUP_PLATFORM_INVALID'
    })
  })

  it('passes on the code of a group error raised while binding a Droid account', async () => {
    const droidAccountService = require('../src/services/account/droidAccountService')
    droidAccountService.createAccount.mockResolvedValue({ id: 'd1', name: 'd' })
    accountGroupService.addAccountToGroup.mockRejectedValue(
      new CodedError('GROUP_PLATFORM_MISMATCH', '账户平台与分组平台不匹配')
    )
    const res = await send('droid', 'post', '/droid-accounts', {
      name: 'd',
      accountType: 'group',
      groupId: 'g1'
    })
    expect(res.status).toBe(500)
    expect(res.body).toEqual({
      error: 'Failed to bind Droid account to groups',
      message: '账户平台与分组平台不匹配',
      code: 'GROUP_PLATFORM_MISMATCH'
    })
  })

  it('leaves a plain error without code', async () => {
    accountGroupService.deleteGroup.mockRejectedValue(new Error('boom'))
    const res = await send('accountGroups', 'delete', '/g1')
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'boom' })
  })
})

describe('accountGroupService throws coded errors', () => {
  const service = jest.requireActual('../src/services/accountGroupService')

  it('keeps the Chinese message and adds the code', async () => {
    await expect(service.createGroup({})).rejects.toMatchObject({
      code: 'GROUP_NAME_AND_PLATFORM_REQUIRED',
      message: '分组名称和平台类型为必填项'
    })
    await expect(service.createGroup({ name: 'g', platform: 'x' })).rejects.toMatchObject({
      code: 'GROUP_PLATFORM_INVALID',
      message: '平台类型必须是 claude、gemini、openai、droid 或 grok'
    })
  })
})
