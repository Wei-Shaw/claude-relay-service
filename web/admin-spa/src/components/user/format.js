// Display helpers shared by the user screens; called while rendering, so they follow the language
import { i18n } from '@/i18n'
import { formatNumber } from '@/utils/tools'

/** Cost in dollars with 4 decimals: same output as `$` + toFixed(4) in zh-CN */
export const cost = (v) =>
  i18n.global.n(v || 0, {
    key: 'currency',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
    useGrouping: false
  })

/** "1.2K requests": the compact count is shown, the raw number picks the plural form */
export const requests = (v) =>
  i18n.global.t('user.requests', { count: formatNumber(v || 0) }, v || 0)

/** Label of a known role; any other server value is shown as is */
export const roleLabel = (role) =>
  i18n.global.te(`user.roles.${role}`) ? i18n.global.t(`user.roles.${role}`) : role
