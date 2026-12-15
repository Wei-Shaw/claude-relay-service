import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './assets/fonts/inter/inter.css'
import App from './App.vue'
import router from './router'
import { useUserStore } from './stores/user'
import { i18n, setLocale } from './i18n/index.js'
import './assets/styles/main.css'
import './assets/styles/global.css'

// 创建Vue应用
const app = createApp(App)

// 使用Pinia状态管理
const pinia = createPinia()
app.use(pinia)

// 使用路由
app.use(router)

// 多语言
app.use(i18n)

// 使用Element Plus（语言由 App.vue 的 el-config-provider 提供）
app.use(ElementPlus)

// 设置axios拦截器
const userStore = useUserStore()
userStore.setupAxiosInterceptors()

// 加载检测到的语言后挂载应用（不保存为用户选择）
setLocale(i18n.global.locale.value, { persist: false })
  .catch((error) => console.error('[i18n] failed to load the language', error))
  .finally(() => app.mount('#app'))
