import axios from 'axios'

import { APP_CONFIG, getLoginUrl } from '@/utils/tools'
import { i18n } from '@/i18n'

const axiosInstance = axios.create({
  baseURL: APP_CONFIG.apiPrefix,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
})

axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken')
  if (token) config.headers['Authorization'] = `Bearer ${token}`
  return config
})

axiosInstance.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname + window.location.hash
      // api-stats 和 user-login 是公开页面，401 是业务错误不是认证错误
      const isPublicPage = path.includes('/api-stats') || path.includes('/user-login')
      if (!path.includes('/login') && !path.endsWith('/') && !isPublicPage) {
        localStorage.removeItem('authToken')
        window.location.href = getLoginUrl()
      }
    }
    return Promise.reject(error)
  }
)

// errors.<code>, or errors.<group>.<code> from a file errors.<group>.json; undefined if unknown
function codeKey(code) {
  const { te, tm } = i18n.global
  if (!code) return undefined
  const groups = Object.keys(tm('errors')).map((g) => `errors.${g}.${code}`)
  return [`errors.${code}`, ...groups].find((key) => te(key))
}

/**
 * Text to show for a failed request: a known backend code, else the server's message, else the
 * HTTP status text (errors.http.<status>), else fallback.
 */
export function errorMessage(data, status, fallback) {
  const { t, te } = i18n.global
  const key = codeKey(data?.code)
  if (key) return t(key, data.params || {})
  if (data?.message || data?.error) return data.message || data.error
  if (status && te(`errors.http.${status}`)) return t(`errors.http.${status}`)
  return fallback
}

// A { success: false, code } body gets its message translated; any other body is left as is
function translated(data) {
  const key = data?.success === false && codeKey(data.code)
  return key ? { ...data, message: i18n.global.t(key, data.params || {}) } : data
}

// 通用请求函数 - 只会 resolve，调用方无需 try-catch
const request = async (config) => {
  try {
    return translated(await axiosInstance(config))
  } catch (error) {
    console.error('Request failed:', error)
    const data = error.response?.data
    // 如果后端返回了 { success, message } 格式的数据，直接返回
    if (data && typeof data.success !== 'undefined') return translated(data)
    const fallback = error.message || i18n.global.t('errors.requestFailed')
    return { success: false, message: errorMessage(data, error.response?.status, fallback) }
  }
}

export default request
