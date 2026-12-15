// Error codes of the web group (admin login, user routes, admin/user auth middleware):
// each response keeps its status and body, and gains a stable `code`.
const express = require('express')
const request = require('supertest')
const bcrypt = require('bcryptjs')

jest.mock('../src/utils/logger', () => ({
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
  security: jest.fn(),
  success: jest.fn()
}))

jest.mock('../src/models/redis', () => ({
  getSession: jest.fn(),
  setSession: jest.fn(),
  deleteSession: jest.fn(),
  getApiKey: jest.fn(),
  getClient: jest.fn(),
  getClientSafe: jest.fn(() => {
    throw new Error('no redis in tests')
  })
}))

jest.mock('../config/config', () => ({
  security: { adminSessionTimeout: 86400 },
  userManagement: { enabled: true, maxApiKeysPerUser: 1 },
  ldap: { enabled: true }
}))

jest.mock('../src/services/userService', () => ({
  validateUserSession: jest.fn(),
  updateUserStatus: jest.fn(),
  updateUserRole: jest.fn()
}))
jest.mock('../src/services/ldapService', () => ({ authenticateUserCredentials: jest.fn() }))
jest.mock('../src/services/apiKeyService', () => ({ validateApiKey: jest.fn() }))
jest.mock('../src/services/quotaCardService', () => ({}))
jest.mock('../src/services/claudeRelayConfigService', () => ({}))
jest.mock('../src/validators/clientValidator', () => ({}))
jest.mock('../src/validators/clients/claudeCodeValidator', () => ({}))

const redis = require('../src/models/redis')
const userService = require('../src/services/userService')
const ldapService = require('../src/services/ldapService')
const quotaCardService = require('../src/services/quotaCardService')
const { CodedError } = require('../src/utils/errorCodes')
const auth = require('../src/middleware/auth')

function appWith(path, router) {
  const app = express()
  app.use(express.json())
  app.use(path, router)
  return app
}

function mockResponse() {
  const res = {}
  res.status = jest.fn(() => res)
  res.json = jest.fn(() => res)
  return res
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('web routes (admin login)', () => {
  const app = appWith('/web', require('../src/routes/web'))

  test('login without credentials', async () => {
    const res = await request(app).post('/web/auth/login').send({})
    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: 'Missing credentials',
      message: 'Username and password are required',
      code: 'CREDENTIALS_REQUIRED'
    })
  })

  test('login with a wrong password', async () => {
    redis.getSession.mockResolvedValue({
      username: 'admin',
      passwordHash: bcrypt.hashSync('right-password', 4)
    })
    const res = await request(app)
      .post('/web/auth/login')
      .send({ username: 'admin', password: 'wrong-password' })
    expect(res.status).toBe(401)
    expect(res.body).toEqual({
      error: 'Invalid credentials',
      message: 'Invalid username or password',
      code: 'INVALID_CREDENTIALS'
    })
  })

  test('user info without a token', async () => {
    const res = await request(app).get('/web/auth/user')
    expect(res.status).toBe(401)
    expect(res.body).toEqual({
      error: 'No token provided',
      message: 'Authentication required',
      code: 'AUTH_REQUIRED'
    })
  })

  test('refresh with an unknown session', async () => {
    redis.getSession.mockResolvedValue({})
    const res = await request(app).post('/web/auth/refresh').set('Authorization', 'Bearer abc')
    expect(res.status).toBe(401)
    expect(res.body).toEqual({
      error: 'Invalid token',
      message: 'Session expired or invalid',
      code: 'SESSION_INVALID'
    })
  })
})

describe('user routes', () => {
  const app = appWith('/users', require('../src/routes/userRoutes'))
  // Admin calls go through the real auth middleware with a valid admin session
  const asAdmin = (req) => req.set('Authorization', `Bearer ${'a'.repeat(64)}`)
  beforeEach(() => {
    redis.getSession.mockResolvedValue({ username: 'admin', loginTime: new Date().toISOString() })
  })

  test('login without credentials', async () => {
    const res = await request(app).post('/users/login').send({})
    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: 'Missing credentials',
      message: 'Username and password are required',
      code: 'CREDENTIALS_REQUIRED'
    })
  })

  test('login with a too short username keeps the validator text', async () => {
    const res = await request(app)
      .post('/users/login')
      .send({ username: 'ab', password: 'password123' })
    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: 'Invalid input',
      message: '用户名长度必须在3-64个字符之间',
      code: 'USERNAME_LENGTH_INVALID'
    })
  })

  test('login refused by LDAP passes its code on', async () => {
    ldapService.authenticateUserCredentials.mockResolvedValue({
      success: false,
      message: 'Invalid username or password',
      code: 'INVALID_CREDENTIALS'
    })
    const res = await request(app)
      .post('/users/login')
      .send({ username: 'alice', password: 'password123' })
    expect(res.status).toBe(401)
    expect(res.body).toEqual({
      error: 'Authentication failed',
      message: 'Invalid username or password',
      code: 'INVALID_CREDENTIALS'
    })
  })

  test('user status that is not a boolean', async () => {
    const res = await asAdmin(request(app).patch('/users/u2/status')).send({ isActive: 'yes' })
    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: 'Invalid status',
      message: 'isActive must be a boolean value',
      code: 'USER_STATUS_INVALID'
    })
  })

  test('user status of an unknown user', async () => {
    userService.updateUserStatus.mockRejectedValue(
      new CodedError('USER_NOT_FOUND', 'User not found')
    )
    const res = await asAdmin(request(app).patch('/users/u2/status')).send({ isActive: true })
    expect(res.status).toBe(500)
    expect(res.body).toEqual({
      error: 'Update status error',
      message: 'User not found',
      code: 'USER_NOT_FOUND'
    })
  })

  test('invalid role carries the allowed roles', async () => {
    const res = await asAdmin(request(app).patch('/users/u2/role')).send({ role: 'root' })
    expect(res.status).toBe(400)
    expect(res.body).toEqual({
      error: 'Invalid role',
      message: 'Role must be one of: user, admin',
      code: 'USER_ROLE_INVALID',
      params: { roles: 'user, admin' }
    })
  })
})

describe('admin and user auth middleware', () => {
  test('admin token missing', async () => {
    const res = mockResponse()
    await auth.authenticateAdmin({ headers: {}, cookies: {} }, res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      error: 'Missing admin token',
      message: 'Please provide an admin token',
      code: 'ADMIN_TOKEN_MISSING'
    })
  })

  test('admin session unknown', async () => {
    redis.getSession.mockResolvedValue({})
    const res = mockResponse()
    const req = { headers: { authorization: `Bearer ${'a'.repeat(64)}` }, cookies: {} }
    // The session lookup races a 5 s timer that is never cleared: keep it off the real clock
    jest.useFakeTimers()
    await auth.authenticateAdmin(req, res, jest.fn())
    jest.useRealTimers()
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      error: 'Invalid admin token',
      message: 'Invalid or expired admin session',
      code: 'ADMIN_SESSION_INVALID'
    })
  })

  test('user session token missing', async () => {
    const res = mockResponse()
    await auth.authenticateUser({ headers: {}, cookies: {} }, res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      error: 'Missing user session token',
      message: 'Please login to access this resource',
      code: 'USER_SESSION_MISSING'
    })
  })

  test('admin required for a plain user', () => {
    const res = mockResponse()
    auth.requireAdmin({ user: { username: 'bob', role: 'user' } }, res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json).toHaveBeenCalledWith({
      error: 'Admin access required',
      message: 'This resource requires administrator privileges',
      code: 'ADMIN_PRIVILEGES_REQUIRED'
    })
  })

  test('relay API key auth answers API clients without a code', async () => {
    const res = mockResponse()
    await auth.authenticateApiKey({ headers: {}, query: {}, body: {} }, res, jest.fn())
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({
      error: 'Missing API key',
      message: 'Please provide an API key in the x-api-key, x-goog-api-key, or Authorization header'
    })
  })

  describe('redeem-card', () => {
    const app = appWith('/users', require('../src/routes/userRoutes'))
    const redeem = () =>
      request(app)
        .post('/users/redeem-card')
        .set('Authorization', `Bearer ${'u'.repeat(64)}`)
        .send({ code: 'C1', apiKeyId: 'k1' })
    beforeEach(() => {
      userService.validateUserSession.mockResolvedValue({
        session: {},
        user: { id: 'u1', username: 'alice', isActive: true, role: 'user' }
      })
      redis.getApiKey.mockResolvedValue({ userId: 'u1' })
    })

    test('a CodedError from the service adds its code and params', async () => {
      quotaCardService.redeemCard = jest
        .fn()
        .mockRejectedValue(new CodedError('STATS_API_KEY_REQUIRED', 'boom', { a: 1 }))
      const res = await redeem()
      expect(res.status).toBe(400)
      expect(res.body).toEqual({
        error: 'Redeem failed',
        message: 'boom',
        code: 'STATS_API_KEY_REQUIRED',
        params: { a: 1 }
      })
    })

    test('a plain Error gets no code', async () => {
      quotaCardService.redeemCard = jest.fn().mockRejectedValue(new Error('boom'))
      const res = await redeem()
      expect(res.status).toBe(400)
      expect(res.body).toEqual({ error: 'Redeem failed', message: 'boom' })
    })
  })
})
