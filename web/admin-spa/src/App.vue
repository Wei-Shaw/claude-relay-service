<template>
  <el-config-provider :locale="elementLocale">
    <div id="app">
      <router-view />

      <!-- 全局组件 -->
      <ToastNotification ref="toastRef" />
    </div>
  </el-config-provider>
</template>

<script setup>
import { onMounted, ref, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { elementLocale } from '@/i18n/index.js'
import { useAuthStore } from '@/stores/auth'
import { useThemeStore } from '@/stores/theme'
import ToastNotification from '@/components/common/ToastNotification.vue'

const authStore = useAuthStore()
const themeStore = useThemeStore()
const toastRef = ref()
const { t } = useI18n()

// 页面标题随语言和 OEM 站点名称更新
watchEffect(() => {
  const siteName = authStore.oemSettings.siteName || 'Claude Relay Service'
  document.title = t('common.appTitle', { siteName })
})

onMounted(() => {
  // 初始化主题
  themeStore.initTheme()

  // 监听系统主题变化
  themeStore.watchSystemTheme()

  // 检查本地存储的认证状态
  authStore.checkAuth()

  // 加载OEM设置（包括网站图标）
  authStore.loadOemSettings()
})
</script>

<style scoped>
#app {
  min-height: 100vh;
}
</style>
