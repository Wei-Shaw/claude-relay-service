// Error codes of the admin routes: each coded response keeps its status and body, plus `code`
const mockRouter = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn()
}

// Any member read on the module is a jest.fn() (services the handlers never reach in these tests)
function mockModule() {
  return new Proxy(
    {},
    {
      get: (target, key) => {
        if (typeof key !== 'string' || key === '__esModule' || key === 'then') {
          return undefined
        }
        if (!(key in target)) {
          target[key] = jest.fn()
        }
        return target[key]
      }
    }
  )
}

jest.mock('express', () => ({ Router: () => mockRouter }), { virtual: true })
jest.mock('../src/middleware/auth', () => ({
  authenticateAdmin: jest.fn((_req, _res, next) => next())
}))
jest.mock('../src/utils/logger', () => mockModule())
jest.mock('../src/models/redis', () => mockModule())
jest.mock('../src/utils/costCalculator', () => mockModule())
jest.mock('../src/utils/upstreamErrorHelper', () => mockModule())
jest.mock('../src/utils/featureFlags', () => mockModule())
jest.mock('../src/utils/dateHelper', () => mockModule())
jest.mock('../src/services/apiKeyService', () => mockModule())
jest.mock('../src/services/requestBodyRuleService', () => mockModule())
jest.mock('../src/services/requestDetailService', () => mockModule())
jest.mock('../src/services/claudeRelayConfigService', () => mockModule())
jest.mock('../src/services/claudeCodeHeadersService', () => mockModule())
jest.mock('../src/services/pricingService', () => mockModule())
jest.mock('../src/services/quotaCardService', () => mockModule())
jest.mock('../src/services/serviceRatesService', () => mockModule())
jest.mock('../src/services/balanceScriptService', () => mockModule())
jest.mock('../src/services/webhookService', () => mockModule())
jest.mock('../src/services/webhookConfigService', () => mockModule())
for (const name of [
  'accountBalanceService',
  'claudeAccountService',
  'claudeConsoleAccountService',
  'bedrockAccountService',
  'ccrAccountService',
  'geminiAccountService',
  'geminiApiAccountService',
  'droidAccountService',
  'grokAccountService',
  'openaiAccountService',
  'openaiResponsesAccountService'
]) {
  jest.mock(`../src/services/account/${name}`, () => mockModule())
}

const { CodedError } = require('../src/utils/errorCodes')

// Handlers of one route file, by method and path
function load(file) {
  for (const fn of Object.values(mockRouter)) {
    fn.mockClear()
  }
  require(file)
  const calls = Object.fromEntries(
    Object.entries(mockRouter).map(([method, fn]) => [method, [...fn.mock.calls]])
  )
  return (method, path) => {
    const call = calls[method].find((c) => c[0] === path)
    if (!call) {
      throw new Error(`no route ${method} ${path} in ${file}`)
    }
    return call[call.length - 1]
  }
}

async function call(handler, req = {}) {
  const res = { statusCode: 200, body: null }
  res.status = jest.fn((code) => {
    res.statusCode = code
    return res
  })
  res.json = jest.fn((payload) => {
    res.body = payload
    return res
  })
  await handler({ params: {}, query: {}, body: {}, headers: {}, ...req }, res)
  return res
}

describe('admin error codes', () => {
  test('accountBalance: platform, balance script disabled and errors thrown by the script', async () => {
    const route = load('../src/routes/admin/accountBalance')
    const accountBalanceService = require('../src/services/account/accountBalanceService')
    const featureFlags = require('../src/utils/featureFlags')
    const balanceScriptService = require('../src/services/balanceScriptService')

    accountBalanceService.normalizePlatform.mockReturnValue(null)
    let res = await call(route('get', '/accounts/:accountId/balance'))
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: '缺少 platform 参数',
      code: 'BALANCE_PLATFORM_REQUIRED'
    })

    accountBalanceService.normalizePlatform.mockReturnValue('mars')
    accountBalanceService.getSupportedPlatforms.mockReturnValue(['claude'])
    res = await call(route('get', '/accounts/:accountId/balance'))
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: '不支持的平台: mars',
      code: 'BALANCE_PLATFORM_UNSUPPORTED',
      params: { platform: 'mars' }
    })

    const test = route('post', '/accounts/:accountId/balance/script/test')
    accountBalanceService.normalizePlatform.mockReturnValue('claude')
    featureFlags.isBalanceScriptEnabled.mockReturnValue(false)
    res = await call(test)
    expect(res.statusCode).toBe(403)
    expect(res.body).toEqual({
      success: false,
      error: '余额脚本功能已禁用（可通过 BALANCE_SCRIPT_ENABLED=true 启用）',
      code: 'BALANCE_SCRIPT_DISABLED'
    })

    featureFlags.isBalanceScriptEnabled.mockReturnValue(true)
    res = await call(test, { body: {} })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: '脚本内容不能为空',
      code: 'BALANCE_SCRIPT_EMPTY'
    })

    balanceScriptService.execute.mockRejectedValue(
      new CodedError('BALANCE_SCRIPT_URL_REQUIRED', '脚本 request.url 不能为空')
    )
    res = await call(test, { body: { scriptBody: 'x' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: '脚本 request.url 不能为空',
      code: 'BALANCE_SCRIPT_URL_REQUIRED'
    })

    // A plain error keeps its body without a code
    balanceScriptService.execute.mockRejectedValue(new Error('boom'))
    res = await call(test, { body: { scriptBody: 'x' } })
    expect(res.body).toEqual({ success: false, error: 'boom' })
  })

  test('apiKeys: validation errors keep their status and text', async () => {
    const route = load('../src/routes/admin/apiKeys')

    let res = await call(route('post', '/api-keys'), { body: {} })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Name is required and must be a non-empty string',
      code: 'API_KEY_NAME_REQUIRED'
    })

    res = await call(route('post', '/api-keys'), {
      body: { name: 'k', expirationMode: 'activation', activationUnit: 'hours' }
    })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Activation hours must be a positive integer when using activation mode',
      code: 'ACTIVATION_HOURS_INVALID'
    })

    res = await call(route('post', '/api-keys/tags'), { body: { name: ' ' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ error: '标签名称不能为空', code: 'TAG_NAME_REQUIRED' })

    res = await call(route('delete', '/api-keys/batch'), { body: { keyIds: [] } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Invalid request',
      message: 'keyIds 必须是一个非空数组',
      code: 'KEY_IDS_REQUIRED'
    })
  })

  test('claudeRelayConfig: field checks carry the field name and bounds', async () => {
    const put = load('../src/routes/admin/claudeRelayConfig')('put', '/claude-relay-config')

    let res = await call(put, { body: { claudeCodeOnlyEnabled: 'yes' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'claudeCodeOnlyEnabled must be a boolean',
      code: 'FIELD_MUST_BE_BOOLEAN',
      params: { field: 'claudeCodeOnlyEnabled' }
    })

    res = await call(put, { body: { sessionBindingTtlDays: 0 } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'sessionBindingTtlDays must be a number between 1 and 365',
      code: 'FIELD_NUMBER_OUT_OF_RANGE',
      params: { field: 'sessionBindingTtlDays', min: 1, max: 365 }
    })
  })

  test('dashboard: date range and temp unavailable statuses', async () => {
    const route = load('../src/routes/admin/dashboard')
    const redis = require('../src/models/redis')
    const upstreamErrorHelper = require('../src/utils/upstreamErrorHelper')

    redis.getDateInTimezone.mockReturnValue(new Date('2026-01-10T00:00:00Z'))
    let res = await call(route('get', '/model-stats'), {
      query: { startDate: '2026-01-10', endDate: '2026-01-01' }
    })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Start date must be before or equal to end date',
      code: 'DATE_RANGE_START_AFTER_END'
    })

    upstreamErrorHelper.getAllTempUnavailable.mockRejectedValue(new Error('redis down'))
    res = await call(route('get', '/temp-unavailable'))
    expect(res.statusCode).toBe(500)
    expect(res.body).toEqual({
      error: 'Failed to get temp unavailable statuses',
      code: 'TEMP_UNAVAILABLE_STATUS_FAILED'
    })
  })

  test('quotaCards: card not found, missing type, coded service errors', async () => {
    const route = load('../src/routes/admin/quotaCards')
    const quotaCardService = require('../src/services/quotaCardService')

    quotaCardService.getCardById.mockResolvedValue(null)
    let res = await call(route('get', '/quota-cards/:id'), { params: { id: 'c1' } })
    expect(res.statusCode).toBe(404)
    expect(res.body).toEqual({
      success: false,
      error: 'Card not found',
      code: 'QUOTA_CARD_NOT_FOUND'
    })

    res = await call(route('post', '/quota-cards'), { body: {} })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: 'type is required',
      code: 'QUOTA_CARD_TYPE_REQUIRED'
    })

    quotaCardService.deleteCard.mockRejectedValue(
      new CodedError('QUOTA_CARD_NOT_UNUSED', 'Only unused cards can be deleted')
    )
    res = await call(route('delete', '/quota-cards/:id'), { params: { id: 'c1' } })
    expect(res.statusCode).toBe(500)
    expect(res.body).toEqual({
      success: false,
      error: 'Only unused cards can be deleted',
      code: 'QUOTA_CARD_NOT_UNUSED'
    })
  })

  test('requestDetails and serviceRates', async () => {
    const details = load('../src/routes/admin/requestDetails')
    const requestDetailService = require('../src/services/requestDetailService')
    requestDetailService.getRequestDetail.mockResolvedValue({ record: null })
    let res = await call(details('get', '/request-details/:requestId'), {
      params: { requestId: 'r1' }
    })
    expect(res.statusCode).toBe(404)
    expect(res.body).toEqual({
      success: false,
      error: 'Request detail not found',
      code: 'REQUEST_DETAIL_NOT_FOUND'
    })

    const rates = load('../src/routes/admin/serviceRates')
    const serviceRatesService = require('../src/services/serviceRatesService')
    res = await call(rates('put', '/service-rates'), { body: {} })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: 'rates is required and must be an object',
      code: 'SERVICE_RATES_REQUIRED'
    })

    serviceRatesService.saveRates.mockRejectedValue(
      new CodedError('SERVICE_RATE_NOT_POSITIVE', '服务 claude 的倍率必须是正数', {
        service: 'claude'
      })
    )
    res = await call(rates('put', '/service-rates'), { body: { rates: { claude: -1 } } })
    expect(res.statusCode).toBe(500)
    expect(res.body).toEqual({
      success: false,
      error: '服务 claude 的倍率必须是正数',
      code: 'SERVICE_RATE_NOT_POSITIVE',
      params: { service: 'claude' }
    })
  })

  test('sync: export without include_secrets', async () => {
    const route = load('../src/routes/admin/sync')
    const res = await call(route('get', '/sync/export-accounts'))
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: 'include_secrets_required',
      message: 'Set include_secrets=true to export secrets',
      code: 'SYNC_SECRETS_FLAG_REQUIRED'
    })
  })

  test('system: OEM settings checks', async () => {
    const put = load('../src/routes/admin/system')('put', '/oem-settings')

    let res = await call(put, { body: {} })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({ error: 'Site name is required', code: 'OEM_SITE_NAME_REQUIRED' })

    res = await call(put, { body: { siteName: 'x'.repeat(101) } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Site name must be less than 100 characters',
      code: 'OEM_SITE_NAME_TOO_LONG'
    })
  })

  test('usageStats: platform and group checks', async () => {
    const route = load('../src/routes/admin/usageStats')

    let res = await call(route('get', '/accounts/:accountId/usage-history'), {
      params: { accountId: 'a1' },
      query: { platform: 'mars' }
    })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: 'Unsupported account platform',
      code: 'USAGE_ACCOUNT_PLATFORM_UNSUPPORTED'
    })

    res = await call(route('get', '/account-usage-trend'), { query: { group: 'mars' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      success: false,
      error: 'Invalid account group',
      code: 'USAGE_ACCOUNT_GROUP_INVALID'
    })
  })

  test('webhook: test checks and coded configuration errors', async () => {
    const route = load('../src/routes/webhook')
    const webhookConfigService = require('../src/services/webhookConfigService')

    let res = await call(route('post', '/test'), { body: { type: 'bark' } })
    expect(res.statusCode).toBe(400)
    expect(res.body).toEqual({
      error: 'Missing device key',
      message: '请提供Bark设备密钥',
      code: 'WEBHOOK_BARK_DEVICE_KEY_REQUIRED'
    })

    webhookConfigService.togglePlatform.mockRejectedValue(
      new CodedError('WEBHOOK_PLATFORM_NOT_FOUND', '找不到指定的webhook平台')
    )
    res = await call(route('post', '/platforms/:id/toggle'), { params: { id: 'p1' } })
    expect(res.statusCode).toBe(500)
    expect(res.body).toEqual({
      error: 'Internal server error',
      message: '找不到指定的webhook平台',
      code: 'WEBHOOK_PLATFORM_NOT_FOUND'
    })
  })
})

describe('services throw coded errors with their former text', () => {
  const thrown = (fn) => {
    try {
      fn()
    } catch (error) {
      return error
    }
    throw new Error('did not throw')
  }

  beforeEach(() => {
    jest.resetModules()
    jest.dontMock('../src/services/webhookConfigService')
    jest.dontMock('../src/services/serviceRatesService')
    jest.dontMock('../src/services/balanceScriptService')
    jest.dontMock('../src/services/quotaCardService')
  })

  test('webhookConfigService.validateConfig', () => {
    const service = require('../src/services/webhookConfigService')
    let error = thrown(() => service.validateConfig({ platforms: [{ type: 'bark' }] }))
    expect(error.code).toBe('WEBHOOK_BARK_PLATFORM_DEVICE_KEY_REQUIRED')
    expect(error.message).toBe('Bark平台必须提供设备密钥')

    error = thrown(() => service.validateConfig({ platforms: [{ type: 'pigeon' }] }))
    expect(error.code).toBe('WEBHOOK_PLATFORM_TYPE_UNSUPPORTED')
    expect(error.message).toBe('不支持的平台类型: pigeon')
    expect(error.params).toEqual({ type: 'pigeon' })
  })

  test('serviceRatesService.validateRates', () => {
    const service = require('../src/services/serviceRatesService')
    const error = thrown(() => service.validateRates({ rates: { gemini: 0 } }))
    expect(error.code).toBe('SERVICE_RATE_NOT_POSITIVE')
    expect(error.message).toBe('服务 gemini 的倍率必须是正数')
    expect(error.params).toEqual({ service: 'gemini' })
  })

  test('balanceScriptService.execute', async () => {
    require('../src/utils/featureFlags').isBalanceScriptEnabled.mockReturnValue(true)
    const service = require('../src/services/balanceScriptService')
    await expect(service.execute({ scriptBody: '({ request: {} })' })).rejects.toMatchObject({
      code: 'BALANCE_SCRIPT_URL_REQUIRED',
      message: '脚本 request.url 不能为空'
    })
  })

  test('quotaCardService.createCard', async () => {
    const service = require('../src/services/quotaCardService')
    await expect(service.createCard({ type: 'gift' })).rejects.toMatchObject({
      code: 'QUOTA_CARD_TYPE_INVALID',
      message: 'Invalid card type'
    })
  })
})
