import { defineStore } from 'pinia'
import { ref } from 'vue'

import { i18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { getOemSettingsApi, updateOemSettingsApi } from '@/utils/http_apis'

export const useSettingsStore = defineStore('settings', () => {
  // 状态
  const oemSettings = ref({
    siteName: 'Claude Relay Service',
    siteIcon: '',
    siteIconData: '',
    showAdminButton: true,
    apiStatsNotice: { enabled: false, title: '', content: '' },
    updatedAt: null
  })

  const loading = ref(false)
  const saving = ref(false)

  // Actions
  const loadOemSettings = async () => {
    loading.value = true
    const res = await getOemSettingsApi()
    if (res.success) {
      oemSettings.value = { ...oemSettings.value, ...res.data }
      applyOemSettings()
    }
    loading.value = false
    return res
  }

  const saveOemSettings = async (settings) => {
    saving.value = true
    const res = await updateOemSettingsApi(settings)
    if (res.success) {
      oemSettings.value = { ...oemSettings.value, ...res.data }
      applyOemSettings()
    }
    saving.value = false
    return res
  }

  const resetOemSettings = async () => {
    const defaultSettings = {
      siteName: 'Claude Relay Service',
      siteIcon: '',
      siteIconData: '',
      showAdminButton: true,
      apiStatsNotice: { enabled: false, title: '', content: '' },
      updatedAt: null
    }

    oemSettings.value = { ...defaultSettings }
    return await saveOemSettings(defaultSettings)
  }

  // 应用OEM设置到页面
  const applyOemSettings = () => {
    // Coupling: App.vue (tab title) and AppHeader read authStore.oemSettings, so keep it in sync
    const authOem = useAuthStore().oemSettings
    if (oemSettings.value.siteName) authOem.siteName = oemSettings.value.siteName
    authOem.siteIcon = oemSettings.value.siteIcon
    authOem.siteIconData = oemSettings.value.siteIconData

    // 更新favicon
    if (oemSettings.value.siteIconData || oemSettings.value.siteIcon) {
      const favicon = document.querySelector('link[rel="icon"]') || document.createElement('link')
      favicon.rel = 'icon'
      favicon.href = oemSettings.value.siteIconData || oemSettings.value.siteIcon
      if (!document.querySelector('link[rel="icon"]')) {
        document.head.appendChild(favicon)
      }
    }
  }

  // 格式化日期时间
  const formatDateTime = (dateString) => {
    if (!dateString) return ''
    return i18n.global.d(new Date(dateString), 'long')
  }

  // 验证文件上传
  const validateIconFile = (file) => {
    const errors = []

    // 检查文件大小 (350KB)
    if (file.size > 350 * 1024) {
      errors.push(i18n.global.t('settings.branding.iconTooLarge'))
    }

    // 检查文件类型
    const allowedTypes = ['image/x-icon', 'image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml']
    if (!allowedTypes.includes(file.type)) {
      errors.push(i18n.global.t('settings.branding.iconTypeUnsupported'))
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  // 将文件转换为Base64
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target.result)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  return {
    // State
    oemSettings,
    loading,
    saving,

    // Actions
    loadOemSettings,
    saveOemSettings,
    resetOemSettings,
    applyOemSettings,
    formatDateTime,
    validateIconFile,
    fileToBase64
  }
})
