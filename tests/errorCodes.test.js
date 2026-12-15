jest.mock('../src/utils/logger', () => ({
  warn: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
  debug: jest.fn()
}))

describe('errorCodes', () => {
  let CodedError, errorBody, withCode, buildCatalog, ERROR_CODES, logger
  const env = process.env.NODE_ENV

  beforeEach(() => {
    jest.resetModules()
    ;({
      CodedError,
      errorBody,
      withCode,
      buildCatalog,
      ERROR_CODES
    } = require('../src/utils/errorCodes'))
    logger = require('../src/utils/logger')
  })

  afterEach(() => {
    process.env.NODE_ENV = env
    jest.clearAllMocks()
  })

  it('adds the code of a CodedError and keeps its message', () => {
    expect(errorBody(new CodedError('ACCOUNT_NOT_FOUND', '账户不存在'))).toEqual({
      error: '账户不存在',
      message: '账户不存在',
      code: 'ACCOUNT_NOT_FOUND'
    })
  })

  it('copies params and keeps status on the error', () => {
    const err = new CodedError('VALIDATION_FAILED', 'bad', { field: 'name' }, 400)
    expect(err.status).toBe(400)
    expect(err).toBeInstanceOf(Error)
    expect(errorBody(err)).toEqual({
      error: 'bad',
      message: 'bad',
      code: 'VALIDATION_FAILED',
      params: { field: 'name' }
    })
  })

  it('leaves a plain Error or string without code', () => {
    expect(errorBody(new Error('x'))).toEqual({ error: 'x', message: 'x' })
    expect(errorBody('y')).toEqual({ error: 'y', message: 'y' })
  })

  it('uses the fallback code only for an uncoded error', () => {
    expect(errorBody('z', { code: 'NOT_FOUND', params: { id: 1 } })).toEqual({
      error: 'z',
      message: 'z',
      code: 'NOT_FOUND',
      params: { id: 1 }
    })
    expect(errorBody(new CodedError('ACCOUNT_NOT_FOUND', 'a'), { code: 'NOT_FOUND' }).code).toBe(
      'ACCOUNT_NOT_FOUND'
    )
  })

  it('throws on an unknown code in test', () => {
    expect(() => new CodedError('NO_SUCH_CODE', 'x')).toThrow(/NO_SUCH_CODE/)
    expect(() => errorBody('x', { code: 'NO_SUCH_CODE' })).toThrow(/NO_SUCH_CODE/)
  })

  it('only warns on an unknown code in production', () => {
    process.env.NODE_ENV = 'production'
    expect(errorBody(new CodedError('NO_SUCH_CODE', 'x'))).toEqual({
      error: 'x',
      message: 'x',
      code: 'NO_SUCH_CODE'
    })
    expect(logger.warn).toHaveBeenCalled()
  })

  it('exposes a frozen catalog of SNAKE_CASE codes', () => {
    expect(Object.isFrozen(ERROR_CODES)).toBe(true)
    for (const [key, value] of Object.entries(ERROR_CODES)) {
      expect(key).toMatch(/^[A-Z][A-Z0-9_]*$/)
      expect(value).toBe(key)
    }
    expect(ERROR_CODES.INTERNAL_ERROR).toBe('INTERNAL_ERROR')
  })

  describe('withCode', () => {
    it('adds the code to each body shape and changes nothing else', () => {
      expect(withCode({ error: 'e' }, 'NOT_FOUND')).toEqual({ error: 'e', code: 'NOT_FOUND' })
      expect(withCode({ success: false, message: 'm' }, 'NOT_FOUND')).toEqual({
        success: false,
        message: 'm',
        code: 'NOT_FOUND'
      })
      expect(withCode({ error: 'e', message: 'm' }, 'NOT_FOUND', { id: 1 })).toEqual({
        error: 'e',
        message: 'm',
        code: 'NOT_FOUND',
        params: { id: 1 }
      })
    })

    it('takes code and params from a CodedError', () => {
      const err = new CodedError('VALIDATION_FAILED', 'bad', { field: 'name' })
      expect(withCode({ error: 'Failed', message: err.message }, err)).toEqual({
        error: 'Failed',
        message: 'bad',
        code: 'VALIDATION_FAILED',
        params: { field: 'name' }
      })
    })

    it('leaves the body as is for an uncoded error, and checks the code', () => {
      expect(withCode({ error: 'e' }, new Error('x'))).toEqual({ error: 'e' })
      expect(() => withCode({ error: 'e' }, 'NO_SUCH_CODE')).toThrow(/NO_SUCH_CODE/)
    })
  })

  it('refuses a code declared by two groups', () => {
    expect(buildCatalog({ common: ['A', 'B'], web: ['C'] })).toEqual({ A: 'A', B: 'B', C: 'C' })
    expect(() => buildCatalog({ common: ['A', 'B'], web: ['B'] })).toThrow(
      'Error code B is declared in both common and web'
    )
  })

  it('keeps the params given with a CodedError that has none', () => {
    const err = new CodedError('NOT_FOUND', 'x')
    expect(withCode({ error: 'e' }, err, { id: 1 })).toEqual({
      error: 'e',
      code: 'NOT_FOUND',
      params: { id: 1 }
    })
  })

  it('never throws on an odd error value', () => {
    expect(errorBody(undefined)).toEqual({ error: 'undefined', message: 'undefined' })
    expect(errorBody(null)).toEqual({ error: 'null', message: 'null' })
    expect(errorBody(42)).toEqual({ error: '42', message: '42' })
  })
})
