<template>
  <div v-if="PLATFORMS.includes(platform)">
    <label class="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
      {{ t('accounts.form.switchAt.label') }}
    </label>
    <div class="flex flex-wrap items-center gap-2">
      <button :class="buttonClass(mode === 'off')" type="button" @click="pick(null)">
        {{ t('accounts.form.switchAt.off') }}
      </button>
      <button
        v-for="choice in CHOICES"
        :key="choice"
        :class="buttonClass(mode === 'preset' && modelValue === choice)"
        type="button"
        @click="pick(choice)"
      >
        {{ n(choice / 100, 'percent') }}
      </button>
      <button :class="buttonClass(mode === 'custom')" type="button" @click="custom = true">
        {{ t('accounts.form.switchAt.custom') }}
      </button>
      <input
        v-if="mode === 'custom'"
        :aria-label="t('accounts.form.switchAt.customLabel')"
        class="form-input w-24 border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
        max="100"
        min="1"
        step="1"
        type="number"
        :value="modelValue"
        @input="onCustom"
      />
    </div>
    <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
      {{ t('accounts.form.switchAt.hint') }}
    </p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const CHOICES = [80, 90, 100]
// 仅 Claude 官方（OAuth）与 Claude Console 账户支持用量切换
const PLATFORMS = ['claude', 'claude-console']

// null 表示关闭（默认）
const props = defineProps({
  modelValue: { type: Number, default: null },
  platform: { type: String, default: '' }
})
const emit = defineEmits(['update:modelValue'])
const { t, n } = useI18n()

const isCustomValue = (value) => value !== null && !CHOICES.includes(value)
const custom = ref(isCustomValue(props.modelValue))
// 表单载入账户数据时（编辑模式异步赋值）切换到自定义模式
watch(
  () => props.modelValue,
  (value) => {
    if (isCustomValue(value)) custom.value = true
  }
)
const mode = computed(() => {
  if (custom.value) return 'custom'
  return props.modelValue === null ? 'off' : 'preset'
})

const pick = (value) => {
  custom.value = false
  emit('update:modelValue', value)
}

// 服务端只接受 1-100 的整数：只回传这些值
const onCustom = (event) => {
  const value = Number(event.target.value)
  if (Number.isInteger(value) && value >= 1 && value <= 100) {
    emit('update:modelValue', value)
  }
}

const buttonClass = (active) => [
  'rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors',
  active
    ? 'border-blue-500 bg-blue-500 text-white'
    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
]
</script>
