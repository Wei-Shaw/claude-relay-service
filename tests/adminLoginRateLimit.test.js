const express = require('express')
const request = require('supertest')
const bcrypt = require('bcryptjs')

const mockAdmin = { username: 'admin', passwordHash: bcrypt.hashSync('right-password', 4) }

jest.mock('../src/models/redis', () => ({
  getSession: jest.fn(async () => ({ ...mockAdmin })),
  setSession: jest.fn(async () => true),
  getClientSafe: jest.fn(() => ({}))
}))
jest.mock('../src/utils/logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  success: jest.fn(),
  security: jest.fn()
}))
jest.mock('../config/config', () => ({ security: { adminSessionTimeout: 86400000 } }), {
  virtual: true
})

const mockStore = new Map()
jest.mock('rate-limiter-flexible', () => ({
  RateLimiterRedis: jest.fn().mockImplementation(({ points }) => ({
    points,
    get: jest.fn(async (key) =>
      mockStore.has(key) ? { consumedPoints: mockStore.get(key), msBeforeNext: 60000 } : null
    ),
    consume: jest.fn(async (key) => {
      mockStore.set(key, (mockStore.get(key) || 0) + 1)
    }),
    delete: jest.fn(async (key) => mockStore.delete(key))
  }))
}))

const app = express()
app.use(express.json())
app.use('/web', require('../src/routes/web'))

const login = (password) =>
  request(app).post('/web/auth/login').send({ username: 'admin', password })

describe('admin login failure limit', () => {
  afterEach(() => {
    delete process.env.ADMIN_LOGIN_MAX_FAILURES
    mockStore.clear()
  })

  it('is off by default', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await login('wrong')).status).toBe(401)
    }
    expect((await login('right-password')).status).toBe(200)
  })

  it('blocks an IP after ADMIN_LOGIN_MAX_FAILURES failed attempts', async () => {
    process.env.ADMIN_LOGIN_MAX_FAILURES = '3'
    for (let i = 0; i < 3; i++) {
      expect((await login('wrong')).status).toBe(401)
    }
    const blocked = await login('right-password')
    expect(blocked.status).toBe(429)
    expect(blocked.headers['retry-after']).toBe('60')
  })

  it('resets the failure count after a successful login', async () => {
    process.env.ADMIN_LOGIN_MAX_FAILURES = '3'
    for (let i = 0; i < 2; i++) {
      expect((await login('wrong')).status).toBe(401)
    }
    expect((await login('right-password')).status).toBe(200)
    for (let i = 0; i < 2; i++) {
      expect((await login('wrong')).status).toBe(401)
    }
    expect((await login('right-password')).status).toBe(200)
  })
})
