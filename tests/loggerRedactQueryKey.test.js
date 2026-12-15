const mockLines = []

jest.mock('winston-daily-rotate-file', () => {
  const Transport = require('winston-transport')
  return class MockRotateFile extends Transport {
    log(info, callback) {
      mockLines.push(info[Symbol.for('message')])
      callback()
    }
  }
})

jest.mock(
  '../config/config',
  () => ({
    system: { timezoneOffset: 8 },
    logging: { dirname: require('os').tmpdir(), level: 'info', maxSize: '1m', maxFiles: 1 }
  }),
  { virtual: true }
)

const logger = require('../src/utils/logger')

describe('logger redacts API keys passed in query strings', () => {
  beforeEach(() => {
    mockLines.length = 0
  })

  it('redacts ?key= in messages and metadata written to log files', async () => {
    logger.info('POST /gemini/v1beta/models/x:generateContent?alt=sse&key=cr_secret123456', {
      url: '/gemini/v1beta/models/x?key=cr_secret123456'
    })
    await new Promise((resolve) => setImmediate(resolve))

    const output = mockLines.join('\n')
    expect(output).toContain('alt=sse')
    expect(output).toContain('key=[REDACTED]')
    expect(output).not.toContain('cr_secret123456')
  })
})
