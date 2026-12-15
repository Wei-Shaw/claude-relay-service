import { describe, expect, it } from 'vitest'
import zhView from '../../i18n/locales/zh-CN/apikeys.view.json'
import zhCommon from '../../i18n/locales/zh-CN/common.json'
import {
  EXPORT_COUNTS,
  EXPORT_MONEY,
  buildExportRow,
  exportCellStyle,
  exportColumnWidth,
  exportHeader,
  exportHeaderStyle
} from '../apiKeysExport.js'

// zh-CN t(): the export must keep the pre-i18n Chinese headers and values
const messages = { apikeys: { view: zhView }, common: zhCommon }
const t = (path) => path.split('.').reduce((node, part) => node?.[part], messages) ?? path

// Column order and headers of the export before i18n
const OLD_HEADERS = [
  ['id', 'ID'],
  ['name', '名称'],
  ['description', '描述'],
  ['status', '状态'],
  ['apiKey', 'API密钥'],
  ['expirationMode', '过期模式'],
  ['activationDays', '激活期限'],
  ['activationUnit', '激活单位'],
  ['activated', '已激活'],
  ['activatedAt', '激活时间'],
  ['expiresAt', '过期时间'],
  ['permissions', '服务权限'],
  ['tokenLimit', '令牌限制'],
  ['concurrencyLimit', '并发限制'],
  ['rateLimitWindow', '速率窗口(分钟)'],
  ['rateLimitRequests', '速率请求限制'],
  ['dailyCostLimit', '日费用限制($)'],
  ['totalCostLimit', '总费用限制($)'],
  ['claudeAccount', 'Claude专属账户'],
  ['claudeConsoleAccount', 'Claude控制台账户'],
  ['geminiAccount', 'Gemini专属账户'],
  ['openaiAccount', 'OpenAI专属账户'],
  ['azureOpenaiAccount', 'Azure OpenAI专属账户'],
  ['bedrockAccount', 'Bedrock专属账户'],
  ['droidAccount', 'Droid专属账户'],
  ['grokAccount', 'Grok专属账户'],
  ['modelRestriction', '启用模型限制'],
  ['restrictedModels', '限制的模型'],
  ['clientRestriction', '启用客户端限制'],
  ['allowedClients', '允许的客户端'],
  ['createdAt', '创建时间'],
  ['createdBy', '创建者'],
  ['userId', '用户ID'],
  ['username', '用户名'],
  ['tags', '标签'],
  ['requests', '请求总数'],
  ['cost', '总费用($)'],
  ['tokens', 'Token数'],
  ['inputTokens', '输入Token'],
  ['outputTokens', '输出Token'],
  ['lastUsedAt', '最后使用时间'],
  ['lastUsedAccount', '最后使用账号'],
  ['lastUsedType', '最后使用类型'],
  ['model:claude-sonnet-4:requests', 'claude-sonnet-4_请求数'],
  ['model:claude-sonnet-4:cost', 'claude-sonnet-4_费用($)'],
  ['model:claude-sonnet-4:tokens', 'claude-sonnet-4_Token'],
  ['model:claude-sonnet-4:inputTokens', 'claude-sonnet-4_输入Token'],
  ['model:claude-sonnet-4:outputTokens', 'claude-sonnet-4_输出Token']
]

// The pre-i18n cascade, copied from ApiKeysView.vue before the rewrite
const oldWidth = (header) => {
  if (header === 'ID') return { wch: 40 }
  if (header === '名称') return { wch: 25 }
  if (header === '描述') return { wch: 30 }
  if (header === 'API密钥') return { wch: 45 }
  if (header === '标签') return { wch: 20 }
  if (header.includes('时间')) return { wch: 20 }
  if (header.includes('限制')) return { wch: 15 }
  if (header.includes('费用')) return { wch: 15 }
  if (header.includes('Token')) return { wch: 15 }
  if (header.includes('请求')) return { wch: 12 }
  if (header.includes('账户')) return { wch: 30 }
  if (header.includes('权限') || header.includes('模型') || header.includes('客户端'))
    return { wch: 20 }
  if (header.includes('激活') || header.includes('过期')) return { wch: 18 }
  return { wch: 15 }
}

const oldCellStyle = (header, value, R) => {
  const cellStyle = {
    font: { sz: 11 },
    border: {
      top: { style: 'thin', color: { rgb: 'D3D3D3' } },
      bottom: { style: 'thin', color: { rgb: 'D3D3D3' } },
      left: { style: 'thin', color: { rgb: 'D3D3D3' } },
      right: { style: 'thin', color: { rgb: 'D3D3D3' } }
    }
  }
  if (R % 2 === 0) cellStyle.fill = { fgColor: { rgb: 'F2F2F2' } }
  if (header === '名称') {
    cellStyle.alignment = { horizontal: 'left', vertical: 'center' }
  } else if (header === '标签') {
    cellStyle.alignment = { horizontal: 'left', vertical: 'center' }
    if (value === '无') {
      cellStyle.font = { ...cellStyle.font, color: { rgb: '999999' }, italic: true }
    }
  } else if (header === '最后使用时间') {
    cellStyle.alignment = { horizontal: 'right', vertical: 'center' }
    if (value === '从未使用') {
      cellStyle.font = { ...cellStyle.font, color: { rgb: '999999' }, italic: true }
    }
  } else if (header && header.includes('费用')) {
    cellStyle.alignment = { horizontal: 'right', vertical: 'center' }
    cellStyle.font = { ...cellStyle.font, color: { rgb: '0066CC' }, bold: true }
  } else if (header && (header.includes('Token') || header.includes('请求'))) {
    cellStyle.alignment = { horizontal: 'right', vertical: 'center' }
  }
  return cellStyle
}

const KEY = {
  id: 'key-1',
  name: 'prod',
  isActive: true,
  expirationMode: 'activation',
  activationUnit: 'days',
  activationDays: 30,
  tokenLimit: 0,
  dailyCostLimit: 50,
  totalCostLimit: 0,
  tags: [],
  lastUsedAt: null
}
const row = buildExportRow(KEY, {
  t,
  formatDate: (d) => `date(${d})`,
  formatTokenCount: (n) => `tok(${n})`,
  period: { requests: 3, cost: 1.5, tokens: 10, inputTokens: 6, outputTokens: 4 },
  lastUsedAccount: '未知账号',
  lastUsedType: '其他',
  modelsData: { 'us.anthropic:claude-sonnet-4': { requests: 2, cost: 1, totalTokens: 8 } }
})
const ids = OLD_HEADERS.map(([id]) => id)

describe('API key export', () => {
  it('keeps the column order: 43 base columns, then 5 per model', () => {
    expect(Object.keys(row)).toEqual(ids)
    expect(ids).toHaveLength(48)
  })

  it('writes the pre-i18n headers in zh-CN', () => {
    for (const [id, header] of OLD_HEADERS) expect(exportHeader(id, t), id).toBe(header)
  })

  it('gives every column the width of the old cascade', () => {
    for (const [id, header] of OLD_HEADERS) {
      expect(exportColumnWidth(id), `${id} (${header})`).toEqual(oldWidth(header))
    }
    expect(exportColumnWidth('rateLimitRequests')).toEqual({ wch: 15 })
    expect(exportColumnWidth('lastUsedAccount')).toEqual({ wch: 15 })
    expect(exportColumnWidth('model:claude-sonnet-4:requests')).toEqual({ wch: 12 })
  })

  it('colors the model column headers green, the others blue', () => {
    for (const [id, header] of OLD_HEADERS) {
      const rgb = exportHeaderStyle(id).fill.fgColor.rgb
      expect(rgb, id).toBe(header.includes('_') ? '70AD47' : '4472C4')
    }
  })

  it('styles every data cell as before, on odd and even rows', () => {
    const values = { tags: ['无', 'a, b'], lastUsedAt: ['从未使用', '2026-12-12 10:00:00'] }
    for (const [id, header] of OLD_HEADERS) {
      for (const value of values[id] || ['x']) {
        for (const R of [1, 2]) {
          const style = exportCellStyle(id, value, R, { none: '无', neverUsed: '从未使用' })
          expect(style, `${id} ${value} ${R}`).toEqual(oldCellStyle(header, value, R))
        }
      }
    }
  })

  it('lists the money and count columns', () => {
    expect(EXPORT_MONEY).toEqual(['dailyCostLimit', 'totalCostLimit', 'cost'])
    expect(EXPORT_COUNTS).toEqual([
      'rateLimitRequests',
      'requests',
      'tokens',
      'inputTokens',
      'outputTokens'
    ])
  })

  it('writes the pre-i18n values in zh-CN', () => {
    expect(row.status).toBe('启用')
    expect(row.expirationMode).toBe('首次使用后激活')
    expect(row.activationUnit).toBe('天')
    expect(row.activated).toBe('否')
    expect(row.permissions).toBe('全部服务')
    expect(row.tokenLimit).toBe('无限制')
    expect(row.dailyCostLimit).toBe('$50')
    expect(row.totalCostLimit).toBe('无限制')
    expect(row.tags).toBe('无')
    expect(row.cost).toBe('1.50')
    expect(row.lastUsedAt).toBe('从未使用')
    expect(row['model:claude-sonnet-4:cost']).toBe('1.00')
  })
})
