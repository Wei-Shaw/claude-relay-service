<template>
  <Teleport to="body">
    <div v-if="show" class="modal fixed inset-0 z-50 flex items-center justify-center p-4">
      <!-- 背景遮罩 -->
      <div
        class="fixed inset-0 bg-gray-900 bg-opacity-50 backdrop-blur-sm"
        @click="$emit('close')"
      />

      <!-- 模态框内容 -->
      <div class="modal-content relative mx-auto w-full max-w-lg p-8">
        <!-- 头部 -->
        <div class="mb-6 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div
              class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600"
            >
              <i class="fas fa-clock text-white" />
            </div>
            <div>
              <h3 class="text-xl font-bold text-gray-900 dark:text-gray-100">
                {{ t('accounts.components.expiry.title') }}
              </h3>
              <p class="text-sm text-gray-600 dark:text-gray-400">
                {{ t('accounts.components.expiry.subtitle', { name: account.name || 'Account' }) }}
              </p>
            </div>
          </div>
          <button
            class="text-gray-400 transition-colors hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
            @click="$emit('close')"
          >
            <i class="fas fa-times text-xl" />
          </button>
        </div>

        <div class="space-y-6">
          <!-- 当前状态显示 -->
          <div
            class="rounded-lg border border-gray-200 bg-gradient-to-r from-gray-50 to-gray-100 p-4 dark:border-gray-600 dark:from-gray-700 dark:to-gray-800"
          >
            <div class="flex items-center justify-between">
              <div>
                <p class="mb-1 text-xs font-medium text-gray-600 dark:text-gray-400">
                  {{ t('accounts.components.expiry.current') }}
                </p>
                <p class="text-sm font-semibold text-gray-800 dark:text-gray-200">
                  <!-- 已设置过期时间 -->
                  <template v-if="account.expiresAt">
                    {{ formatFullExpireDate(account.expiresAt) }}
                    <span
                      v-if="getExpiryStatus(account.expiresAt)"
                      class="ml-2 text-xs font-normal"
                      :class="getExpiryStatus(account.expiresAt).class"
                    >
                      ({{ getExpiryStatus(account.expiresAt).text }})
                    </span>
                  </template>
                  <!-- 永不过期 -->
                  <template v-else>
                    <i class="fas fa-infinity mr-1 text-gray-500" />
                    {{ t('accounts.components.neverExpires') }}
                  </template>
                </p>
              </div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-lg bg-white shadow-sm dark:bg-gray-700"
              >
                <i
                  :class="[
                    'fas fa-hourglass-half text-lg',
                    account.expiresAt && isExpired(account.expiresAt)
                      ? 'text-red-500'
                      : 'text-gray-400'
                  ]"
                />
              </div>
            </div>
          </div>

          <!-- 快捷选项 -->
          <div>
            <label class="mb-3 block text-sm font-semibold text-gray-700 dark:text-gray-300">{{
              t('accounts.components.expiry.choose')
            }}</label>
            <div class="mb-3 grid grid-cols-3 gap-2">
              <button
                v-for="option in quickOptions"
                :key="option.value"
                :class="[
                  'rounded-lg px-3 py-2 text-sm font-medium transition-all',
                  localForm.expireDuration === option.value
                    ? 'bg-blue-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
                ]"
                @click="selectQuickOption(option.value)"
              >
                {{ option.label }}
              </button>
              <button
                :class="[
                  'rounded-lg px-3 py-2 text-sm font-medium transition-all',
                  localForm.expireDuration === 'custom'
                    ? 'bg-blue-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600'
                ]"
                @click="selectQuickOption('custom')"
              >
                <i class="fas fa-calendar-alt mr-1" />
                {{ t('accounts.components.expiry.custom') }}
              </button>
            </div>
          </div>

          <!-- 自定义日期选择 -->
          <div v-if="localForm.expireDuration === 'custom'" class="animate-fadeIn">
            <label class="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">{{
              t('accounts.components.expiry.chooseDateTime')
            }}</label>
            <input
              v-model="localForm.customExpireDate"
              class="form-input w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
              :min="minDateTime"
              type="datetime-local"
              @change="updateCustomExpiryPreview"
            />
            <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
              {{ t('accounts.components.expiry.customHint') }}
            </p>
          </div>

          <!-- 预览新的过期时间 -->
          <div
            v-if="localForm.expiresAt !== account.expiresAt"
            class="rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-blue-700 dark:from-blue-900/20 dark:to-indigo-900/20"
          >
            <div class="flex items-center justify-between">
              <div>
                <p class="mb-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                  <i class="fas fa-arrow-right mr-1" />
                  {{ t('accounts.components.expiry.newDate') }}
                </p>
                <p class="text-sm font-semibold text-blue-900 dark:text-blue-200">
                  <template v-if="localForm.expiresAt">
                    {{ formatFullExpireDate(localForm.expiresAt) }}
                    <span
                      v-if="getExpiryStatus(localForm.expiresAt)"
                      class="ml-2 text-xs font-normal"
                      :class="getExpiryStatus(localForm.expiresAt).class"
                    >
                      ({{ getExpiryStatus(localForm.expiresAt).text }})
                    </span>
                  </template>
                  <template v-else>
                    <i class="fas fa-infinity mr-1" />
                    {{ t('accounts.components.neverExpires') }}
                  </template>
                </p>
              </div>
              <div
                class="flex h-12 w-12 items-center justify-center rounded-lg bg-white shadow-sm dark:bg-gray-700"
              >
                <i class="fas fa-check text-lg text-green-500" />
              </div>
            </div>
          </div>

          <!-- 操作按钮 -->
          <div class="flex gap-3 pt-2">
            <button
              class="flex-1 rounded-lg bg-gray-100 px-4 py-2.5 font-semibold text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
              @click="$emit('close')"
            >
              {{ t('common.actions.cancel') }}
            </button>
            <button
              class="btn btn-primary flex-1 px-4 py-2.5 font-semibold"
              :disabled="saving || localForm.expiresAt === account.expiresAt"
              @click="handleSave"
            >
              <div v-if="saving" class="loading-spinner mr-2" />
              <i v-else class="fas fa-save mr-2" />
              {{ saving ? t('common.saving') : t('accounts.components.expiry.saveChanges') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  show: {
    type: Boolean,
    required: true
  },
  account: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['close', 'save'])

const { t, d } = useI18n()

const saving = ref(false)

// 表单数据
const localForm = reactive({
  expireDuration: '',
  customExpireDate: '',
  expiresAt: null
})

// 快捷选项
const quickOptions = computed(() => [
  { value: '', label: t('accounts.components.neverExpires') },
  { value: '30d', label: t('accounts.components.expiry.days', 30) },
  { value: '90d', label: t('accounts.components.expiry.days', 90) },
  { value: '180d', label: t('accounts.components.expiry.days', 180) },
  { value: '365d', label: t('accounts.components.expiry.years', 1) },
  { value: '730d', label: t('accounts.components.expiry.years', 2) }
])

// 计算最小日期时间
const minDateTime = computed(() => {
  const now = new Date()
  now.setMinutes(now.getMinutes() + 1)
  return now.toISOString().slice(0, 16)
})

// 监听显示状态，初始化表单
watch(
  () => props.show,
  (newVal) => {
    if (newVal) {
      initializeForm()
    }
  }
)

// 监听 account 变化，重新初始化
watch(
  () => props.account?.id,
  (newId) => {
    if (newId && props.show) {
      initializeForm()
    }
  }
)

// 初始化表单
const initializeForm = () => {
  saving.value = false

  if (props.account.expiresAt) {
    localForm.expireDuration = 'custom'
    localForm.customExpireDate = new Date(props.account.expiresAt).toISOString().slice(0, 16)
    localForm.expiresAt = props.account.expiresAt
  } else {
    localForm.expireDuration = ''
    localForm.customExpireDate = ''
    localForm.expiresAt = null
  }
}

// 选择快捷选项
const selectQuickOption = (value) => {
  localForm.expireDuration = value

  if (!value) {
    localForm.expiresAt = null
    return
  }

  if (value === 'custom') {
    return
  }

  const now = new Date()
  const match = value.match(/(\d+)([dhmy])/)

  if (match) {
    const [, num, unit] = match
    const amount = parseInt(num)

    switch (unit) {
      case 'd':
        now.setDate(now.getDate() + amount)
        break
      case 'h':
        now.setHours(now.getHours() + amount)
        break
      case 'm':
        now.setMonth(now.getMonth() + amount)
        break
      case 'y':
        now.setFullYear(now.getFullYear() + amount)
        break
    }

    localForm.expiresAt = now.toISOString()
  }
}

// 更新自定义过期时间
const updateCustomExpiryPreview = () => {
  if (localForm.customExpireDate) {
    try {
      // 手动解析日期时间字符串，确保它被正确解释为本地时间
      const [datePart, timePart] = localForm.customExpireDate.split('T')
      const [year, month, day] = datePart.split('-').map(Number)
      const [hours, minutes] = timePart.split(':').map(Number)

      // 使用构造函数创建本地时间的 Date 对象，然后转换为 UTC ISO 字符串
      const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0)

      // 验证日期有效性
      if (isNaN(localDate.getTime())) {
        console.error('Invalid date:', localForm.customExpireDate)
        return
      }

      localForm.expiresAt = localDate.toISOString()
    } catch (error) {
      console.error('Failed to parse custom expire date:', error)
    }
  }
}

// 格式化完整过期日期（包含时分）
const formatFullExpireDate = (dateString) => {
  if (!dateString) return ''
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return date.toLocaleString()
  return d(date, { key: 'long', second: undefined })
}

// 检查是否已过期
const isExpired = (dateString) => {
  if (!dateString) return false
  return new Date(dateString) < new Date()
}

// 获取过期状态
const getExpiryStatus = (expiresAt) => {
  if (!expiresAt) return null

  const now = new Date()
  const expiryDate = new Date(expiresAt)
  const diffMs = expiryDate - now
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffMs < 0) {
    return {
      text: t('accounts.components.expired'),
      class: 'text-red-600'
    }
  } else if (diffDays <= 7) {
    return {
      text: t('accounts.components.expiry.expiresInDays', diffDays),
      class: 'text-orange-600'
    }
  } else if (diffDays <= 30) {
    return {
      text: t('accounts.components.expiry.expiresInDays', diffDays),
      class: 'text-yellow-600'
    }
  } else {
    return {
      text: t('accounts.components.expiry.expiresInMonths', Math.ceil(diffDays / 30)),
      class: 'text-green-600'
    }
  }
}

// 保存
const handleSave = () => {
  saving.value = true
  emit('save', {
    accountId: props.account.id,
    expiresAt: localForm.expiresAt
  })
}

// 重置保存状态
const resetSaving = () => {
  saving.value = false
}

// 暴露方法给父组件
defineExpose({
  resetSaving
})
</script>

<style scoped>
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fadeIn {
  animation: fadeIn 0.2s ease-out;
}

.loading-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top: 2px solid white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  display: inline-block;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}
</style>
