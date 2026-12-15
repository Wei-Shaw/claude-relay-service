const express = require('express')
const request = require('supertest')

jest.mock('../src/utils/logger', () => ({
  api: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
  security: jest.fn()
}))
jest.mock('../src/models/redis', () => ({ getClientSafe: jest.fn(() => ({})) }))
jest.mock('../src/services/userService', () => ({}))
jest.mock('../src/services/apiKeyService', () => ({}))
jest.mock('../src/services/claudeRelayConfigService', () => ({}))

// 与 app.js 相同：公共路由先用小上限解析，其余路由用 100mb
function buildApp(serverConfig) {
  let app
  jest.isolateModules(() => {
    jest.doMock('../config/config', () => ({ server: serverConfig }), { virtual: true })
    const { publicBodyParser } = require('../src/middleware/auth')
    app = express()
    app.use('/apiStats', publicBodyParser())
    app.use(express.json({ limit: '100mb' }))
    app.post('*', (req, res) => res.json({ size: req.body.data.length }))
    app.use((err, req, res, _next) => res.status(err.status || 500).end())
  })
  return app
}

const body = { data: 'x'.repeat(2 * 1024 * 1024) }

describe('public route body limit', () => {
  it('rejects bodies over the 1mb default on public routes', async () => {
    const app = buildApp({})
    expect((await request(app).post('/apiStats/api/x').send(body)).status).toBe(413)
    expect((await request(app).post('/api/v1/messages').send(body)).status).toBe(200)
  })

  it('accepts larger bodies when PUBLIC_ROUTE_BODY_LIMIT is raised', async () => {
    const app = buildApp({ publicRouteBodyLimit: '5mb' })
    expect((await request(app).post('/apiStats/api/x').send(body)).status).toBe(200)
  })
})
