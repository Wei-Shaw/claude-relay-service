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

/**
 * Text to show for a failed request: a known backend code (errors.<code>), else the server's
 * message, else the HTTP status text (errors.http.<status>), else fallback.
 */
export function errorMessage(data, status, fallback) {
  const { t, te } = i18n.global
  if (data?.code && te(`errors.${data.code}`)) return t(`errors.${data.code}`, data.params || {})
  if (data?.message || data?.error) return data.message || data.error
  if (status && te(`errors.http.${status}`)) return t(`errors.http.${status}`)
  return fallback
}

// 通用请求函数 - 只会 resolve，调用方无需 try-catch
const request = async (config) => {
  try {
    return await axiosInstance(config)
  } catch (error) {
    console.error('Request failed:', error)
    const data = error.response?.data
    // 如果后端返回了 { success, message } 格式的数据，直接返回
    if (data && typeof data.success !== 'undefined') return data
    const fallback = error.message || i18n.global.t('errors.requestFailed')
    return { success: false, message: errorMessage(data, error.response?.status, fallback) }
  }
}

export default request
