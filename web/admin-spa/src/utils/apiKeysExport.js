// API key list export (ApiKeysView): rows keyed by column id, headers translated only when the
// sheet is written. Widths and styles depend on the id, never on the translated header.

// Column widths that differ from the default 15, by column id or model column kind
export const EXPORT_WIDTHS = {
  id: 40,
  name: 25,
  description: 30,
  apiKey: 45,
  tags: 20,
  activatedAt: 20,
  expiresAt: 20,
  createdAt: 20,
  lastUsedAt: 20,
  requests: 12,
  claudeAccount: 30,
  claudeConsoleAccount: 30,
  geminiAccount: 30,
  openaiAccount: 30,
  azureOpenaiAccount: 30,
  bedrockAccount: 30,
  droidAccount: 30,
  grokAccount: 30,
  permissions: 20,
  allowedClients: 20,
  expirationMode: 18,
  activationDays: 18,
  activationUnit: 18,
  activated: 18
}
// Columns shown as money (blue, bold) and as counts (right-aligned), by column id or model kind
export const EXPORT_MONEY = ['dailyCostLimit', 'totalCostLimit', 'cost']
export const EXPORT_COUNTS = [
  'rateLimitRequests',
  'requests',
  'tokens',
  'inputTokens',
  'outputTokens'
]

const isModelColumn = (id) => id.startsWith('model:')

/** Model columns are "model:<name>:<kind>"; their kind decides width and style */
export const exportColumnKind = (id) => (isModelColumn(id) ? id.split(':')[2] : id)

export const exportColumnWidth = (id) => ({ wch: EXPORT_WIDTHS[exportColumnKind(id)] || 15 })

/** Column id -> header in the current language */
export const exportHeader = (id, t) => {
  if (id === 'id') return 'ID'
  if (isModelColumn(id)) {
    const [, modelName, kind] = id.split(':')
    return `${modelName}_${t(`apikeys.view.export.modelColumns.${kind}`)}`
  }
  return t(`apikeys.view.export.columns.${id}`)
}

export const exportHeaderStyle = (id) => ({
  fill: {
    fgColor: { rgb: isModelColumn(id) ? '70AD47' : '4472C4' }
  },
  font: {
    color: { rgb: 'FFFFFF' },
    bold: true,
    sz: 12
  },
  alignment: {
    horizontal: 'center',
    vertical: 'center'
  },
  border: {
    top: { style: 'thin', color: { rgb: '2F5597' } },
    bottom: { style: 'thin', color: { rgb: '2F5597' } },
    left: { style: 'thin', color: { rgb: '2F5597' } },
    right: { style: 'thin', color: { rgb: '2F5597' } }
  }
})

/**
 * Style of a data cell. row: sheet row (1 = first data row); none and neverUsed: the translated
 * "无" and "从未使用" written in the tags and last used columns.
 */
export const exportCellStyle = (id, value, row, { none, neverUsed }) => {
  const kind = exportColumnKind(id)
  // 基础样式
  const cellStyle = {
    font: { sz: 11 },
    border: {
      top: { style: 'thin', color: { rgb: 'D3D3D3' } },
      bottom: { style: 'thin', color: { rgb: 'D3D3D3' } },
      left: { style: 'thin', color: { rgb: 'D3D3D3' } },
      right: { style: 'thin', color: { rgb: 'D3D3D3' } }
    }
  }

  // 偶数行背景色
  if (row % 2 === 0) {
    cellStyle.fill = { fgColor: { rgb: 'F2F2F2' } }
  }

  // 根据列类型设置对齐和特殊样式
  if (id === 'name') {
    cellStyle.alignment = { horizontal: 'left', vertical: 'center' }
  } else if (id === 'tags') {
    cellStyle.alignment = { horizontal: 'left', vertical: 'center' }
    if (value === none) {
      cellStyle.font = { ...cellStyle.font, color: { rgb: '999999' }, italic: true }
    }
  } else if (id === 'lastUsedAt') {
    cellStyle.alignment = { horizontal: 'right', vertical: 'center' }
    if (value === neverUsed) {
      cellStyle.font = { ...cellStyle.font, color: { rgb: '999999' }, italic: true }
    }
  } else if (EXPORT_MONEY.includes(kind)) {
    cellStyle.alignment = { horizontal: 'right', vertical: 'center' }
    cellStyle.font = { ...cellStyle.font, color: { rgb: '0066CC' }, bold: true }
  } else if (EXPORT_COUNTS.includes(kind)) {
    cellStyle.alignment = { horizontal: 'right', vertical: 'center' }
  }
  return cellStyle
}

/**
 * One export row keyed by column id, in column order.
 * ctx: { t, formatDate, formatTokenCount, period: { requests, cost, tokens, inputTokens,
 * outputTokens }, lastUsedAccount, lastUsedType, modelsData }
 */
export const buildExportRow = (key, ctx) => {
  const { t, formatDate, formatTokenCount, period, modelsData } = ctx
  const none = t('apikeys.view.export.none')
  const unlimited = t('apikeys.view.limits.unlimited')
  const yesNo = (value) => (value ? t('common.yes') : t('common.no'))
  // 0 means no limit
  const limitOr = (value, shown = value) => (value === '0' || value === 0 ? unlimited : shown || '')

  // 基础数据
  const baseData = {
    id: key.id || '',
    name: key.name || '',
    description: key.description || '',
    status: key.isActive ? t('common.status.enabled') : t('common.status.disabled'),
    apiKey: key.apiKey || '',

    // 过期配置
    expirationMode:
      key.expirationMode === 'activation'
        ? t('apikeys.view.export.expirationModes.activation')
        : key.expirationMode === 'fixed'
          ? t('apikeys.view.export.expirationModes.fixed')
          : none,
    activationDays: key.activationDays || '',
    activationUnit:
      key.activationUnit === 'hours'
        ? t('apikeys.view.export.units.hours')
        : key.activationUnit === 'days'
          ? t('apikeys.view.export.units.days')
          : '',
    activated: yesNo(key.isActivated),
    activatedAt: key.activatedAt ? formatDate(key.activatedAt) : '',
    expiresAt: key.expiresAt ? formatDate(key.expiresAt) : '',

    // 权限配置
    permissions: (() => {
      const p = key.permissions
      if (!p || p === 'all') return t('apikeys.view.export.allServices')
      if (Array.isArray(p)) {
        return p.length === 0 ? t('apikeys.view.export.allServices') : p.join(', ')
      }
      return p
    })(),

    // 限制配置
    tokenLimit: limitOr(key.tokenLimit),
    concurrencyLimit: limitOr(key.concurrencyLimit),
    rateLimitWindow: limitOr(key.rateLimitWindow),
    rateLimitRequests: limitOr(key.rateLimitRequests),
    dailyCostLimit: limitOr(key.dailyCostLimit, `$${key.dailyCostLimit}`),
    totalCostLimit: limitOr(key.totalCostLimit, `$${key.totalCostLimit}`),

    // 账户绑定
    claudeAccount: key.claudeAccountId || '',
    claudeConsoleAccount: key.claudeConsoleAccountId || '',
    geminiAccount: key.geminiAccountId || '',
    openaiAccount: key.openaiAccountId || '',
    azureOpenaiAccount: key.azureOpenaiAccountId || '',
    bedrockAccount: key.bedrockAccountId || '',
    droidAccount: key.droidAccountId || '',
    grokAccount: key.grokAccountId || '',

    // 模型和客户端限制
    modelRestriction: yesNo(key.enableModelRestriction),
    restrictedModels:
      key.restrictedModels && key.restrictedModels.length > 0
        ? key.restrictedModels.join('; ')
        : '',
    clientRestriction: yesNo(key.enableClientRestriction),
    allowedClients:
      key.allowedClients && key.allowedClients.length > 0 ? key.allowedClients.join('; ') : '',

    // 创建信息
    createdAt: key.createdAt ? formatDate(key.createdAt) : '',
    createdBy: key.createdBy || '',
    userId: key.userId || '',
    username: key.userUsername || '',

    // 使用统计
    tags: key.tags && key.tags.length > 0 ? key.tags.join(', ') : none,
    requests: period.requests,
    cost: period.cost.toFixed(2),
    tokens: formatTokenCount(period.tokens),
    inputTokens: formatTokenCount(period.inputTokens),
    outputTokens: formatTokenCount(period.outputTokens),
    lastUsedAt: key.lastUsedAt ? formatDate(key.lastUsedAt) : t('apikeys.view.table.neverUsed'),
    lastUsedAccount: ctx.lastUsedAccount,
    lastUsedType: ctx.lastUsedType
  }

  // 添加分模型统计
  const modelStats = {}
  if (modelsData) {
    Object.entries(modelsData).forEach(([model, stats]) => {
      // 简化模型名称，去掉前缀
      let modelName = model
      if (model.includes(':')) {
        modelName = model.split(':').pop() // 取最后一部分
      }
      modelName = modelName.replace(/[:/]/g, '_')

      modelStats[`model:${modelName}:requests`] = stats.requests || 0
      modelStats[`model:${modelName}:cost`] = (stats.cost || 0).toFixed(2)
      modelStats[`model:${modelName}:tokens`] = formatTokenCount(stats.totalTokens || 0)
      modelStats[`model:${modelName}:inputTokens`] = formatTokenCount(stats.inputTokens || 0)
      modelStats[`model:${modelName}:outputTokens`] = formatTokenCount(stats.outputTokens || 0)
    })
  }

  return { ...baseData, ...modelStats }
}
