const { getDefaultSecretNames } = require('../src/utils/commonHelper')

describe('getDefaultSecretNames', () => {
  it('flags missing or public default secrets', () => {
    expect(
      getDefaultSecretNames({
        encryptionKey: 'CHANGE-THIS-32-CHARACTER-KEY-NOW',
        jwtSecret: ''
      })
    ).toEqual(['encryptionKey', 'jwtSecret'])
  })

  // 直接传入配置，避免依赖本地 config/config.js
  it('accepts configured secrets', () => {
    expect(
      getDefaultSecretNames({ encryptionKey: 'x'.repeat(32), jwtSecret: 'y'.repeat(32) })
    ).toEqual([])
  })
})
