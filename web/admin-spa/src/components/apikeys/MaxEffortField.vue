<template>
  <div>
    <label class="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300" :for="id">{{
      t('apikeys.components.form.maxEffort')
    }}</label>
    <select
      :id="id"
      class="form-input w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
      data-field="max-effort"
      :value="modelValue"
      @change="$emit('update:modelValue', $event.target.value)"
    >
      <option value="">{{ t('apikeys.components.form.maxEffortUnlimited') }}</option>
      <option v-for="effort in EFFORTS" :key="effort" :value="effort">{{ effort }}</option>
    </select>
    <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
      {{ t('apikeys.components.form.maxEffortHint') }}
    </p>
  </div>
</template>

<script setup>
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

// 空字符串 = 不限制；取值与后端 src/utils/effortLimiter.js 保持一致
defineProps({ modelValue: { type: String, default: '' } })
defineEmits(['update:modelValue'])
const { t } = useI18n()
const id = useId()

const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
</script>
