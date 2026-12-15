<template>
  <div
    class="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-500/40 dark:bg-green-950/30 sm:p-4"
  >
    <h6 class="mb-2 text-sm font-medium text-green-800 dark:text-green-300 sm:text-base">
      {{ t('tutorial.verify.title') }}
    </h6>
    <p class="mb-2 text-xs text-green-700 dark:text-green-300 sm:mb-3 sm:text-sm">
      {{
        t('tutorial.verify.openTerminal', { terminal: terminal ?? t('tutorial.verify.terminal') })
      }}
    </p>
    <div
      class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
    >
      <div class="whitespace-nowrap text-gray-300">{{ CMD.nodeVersion }}</div>
      <div class="whitespace-nowrap text-gray-300">{{ CMD.npmVersion }}</div>
    </div>
    <p class="mt-2 text-xs text-green-700 dark:text-green-300 sm:text-sm">
      {{ t('tutorial.verify.success') }}
    </p>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

defineProps({
  // Name of the terminal to open; defaults to the translated word for "terminal"
  terminal: {
    type: String,
    default: undefined
  }
})

const { t } = useI18n()
const CMD = { nodeVersion: 'node --version', npmVersion: 'npm --version' }
</script>
