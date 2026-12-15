// 用量切换状态（设置了 switchAt 的 Claude 账户）
// 只有存在设置了阈值的账户时才请求，并在页面打开期间每 60 秒刷新
import { ref, watch, onUnmounted } from 'vue'
import { getClaudeAccountRotationApi } from '@/utils/http_apis'

/**
 * @param {import('vue').Ref<object[]>} accounts 账户列表（含 switchAt）
 */
export function useRotation(accounts) {
  const rotation = ref({})
  let timer = null
  // request 不会抛出；失败时为空对象，该列隐藏，账户列表不受影响
  const load = async () => {
    rotation.value = (await getClaudeAccountRotationApi())?.data || {}
  }
  const stop = () => {
    clearInterval(timer)
    timer = null
  }
  // 阈值有变化（新增、修改、清除）时重新读取
  const thresholds = () =>
    accounts.value
      .filter((a) => a.switchAt)
      .map((a) => `${a.id}:${a.switchAt}`)
      .join(',')
  watch(
    thresholds,
    (key) => {
      stop()
      if (!key) {
        rotation.value = {}
        return
      }
      load()
      timer = setInterval(load, 60000)
    },
    { immediate: true }
  )
  onUnmounted(stop)
  return rotation
}
