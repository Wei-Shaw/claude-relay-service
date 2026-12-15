import { LOCALES } from './locales.js'

// Same Intl options for every language; zh-CN reproduces the formats used before i18n:
// short = toLocaleDateString('zh-CN') -> 2026/12/12
// long = formatDateTime() in utils/tools.js -> 2026/12/12 16:05:09
// medium = toLocaleString('zh-CN') -> 2026/1/5 06:05:09
// time = toLocaleTimeString('zh-CN', { hour, minute: '2-digit' }) -> 16:05
const datetime = {
  short: { year: 'numeric', month: 'numeric', day: 'numeric' },
  long: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  },
  medium: {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  },
  time: { hour: '2-digit', minute: '2-digit' }
}

// decimal = toLocaleString(); currency keeps the plain "$" sign (zh-CN would otherwise print "US$")
const number = {
  decimal: { style: 'decimal' },
  percent: { style: 'percent' },
  currency: { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' }
}

export const datetimeFormats = Object.fromEntries(LOCALES.map(({ code }) => [code, datetime]))
export const numberFormats = Object.fromEntries(LOCALES.map(({ code }) => [code, number]))
