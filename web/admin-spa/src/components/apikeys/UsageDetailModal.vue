<template>
  <Teleport to="body">
    <div v-if="show" class="modal fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <!-- 背景遮罩 -->
      <div class="fixed inset-0 bg-gray-900 bg-opacity-50 backdrop-blur-sm" @click="close" />

      <!-- 模态框 -->
      <div
        class="modal-content relative mx-auto flex max-h-[90vh] w-[95%] max-w-5xl flex-col p-4 sm:w-full sm:p-6 md:p-8"
      >
        <!-- 标题栏 -->
        <div class="mb-4 flex items-center justify-between sm:mb-6">
          <div class="flex items-center gap-2 sm:gap-3">
            <div
              class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 sm:h-10 sm:w-10 sm:rounded-xl"
            >
              <i class="fas fa-chart-line text-sm text-white sm:text-base" />
            </div>
            <h3 class="text-lg font-bold text-gray-900 dark:text-gray-100 sm:text-xl">
              {{ t('apikeys.components.usage.title', { name: apiKey.name }) }}
            </h3>
          </div>
          <button class="p-1 text-gray-400 transition-colors hover:text-gray-600" @click="close">
            <i class="fas fa-times text-lg sm:text-xl" />
          </button>
        </div>

        <!-- 内容区 -->
        <div class="modal-scroll-content custom-scrollbar flex-1 overflow-y-auto">
          <!-- 总体统计卡片 -->
          <div class="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <!-- 请求统计卡片 -->
            <div
              class="rounded-lg border border-blue-200 bg-gradient-to-br from-blue-50 to-blue-100 p-4 dark:border-blue-700 dark:from-blue-900/20 dark:to-blue-800/20"
            >
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{
                  t('apikeys.components.usage.totalRequests')
                }}</span>
                <i class="fas fa-paper-plane text-blue-500" />
              </div>
              <div class="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {{ formatNumber(totalRequests) }}
              </div>
              <div class="mt-1 text-xs text-gray-600 dark:text-gray-400">
                {{
                  t('apikeys.components.usage.todayRequests', {
                    count: formatNumber(dailyRequests)
                  })
                }}
              </div>
            </div>

            <!-- Token统计卡片 -->
            <div
              class="rounded-lg border border-green-200 bg-gradient-to-br from-green-50 to-green-100 p-4 dark:border-green-700 dark:from-green-900/20 dark:to-green-800/20"
            >
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{
                  t('apikeys.components.usage.totalTokens')
                }}</span>
                <i class="fas fa-coins text-green-500" />
              </div>
              <div class="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {{ formatTokenCount(totalTokens) }}
              </div>
              <div class="mt-1 text-xs text-gray-600 dark:text-gray-400">
                {{ t('apikeys.components.usage.today', { value: formatTokenCount(dailyTokens) }) }}
              </div>
            </div>

            <!-- 费用统计卡片 -->
            <div
              class="rounded-lg border border-yellow-200 bg-gradient-to-br from-yellow-50 to-yellow-100 p-4 dark:border-yellow-700 dark:from-yellow-900/20 dark:to-yellow-800/20"
            >
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{
                  t('apikeys.components.record.totalCost')
                }}</span>
                <i class="fas fa-dollar-sign text-yellow-600" />
              </div>
              <div class="text-2xl font-bold text-gray-900 dark:text-gray-100">
                ${{ totalCost.toFixed(4) }}
              </div>
              <div class="mt-1 text-xs text-gray-600 dark:text-gray-400">
                {{ t('apikeys.components.usage.today', { value: `$${dailyCost.toFixed(4)}` }) }}
              </div>
            </div>

            <!-- 平均统计卡片 -->
            <div
              class="rounded-lg border border-purple-200 bg-gradient-to-br from-purple-50 to-purple-100 p-4 dark:border-purple-700 dark:from-purple-900/20 dark:to-purple-800/20"
            >
              <div class="mb-3 flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{
                  t('apikeys.components.usage.averageRate')
                }}</span>
                <i class="fas fa-tachometer-alt text-purple-500" />
              </div>
              <div class="space-y-1 text-sm">
                <div class="flex justify-between">
                  <span class="text-gray-600 dark:text-gray-400">{{
                    t('apikeys.components.usage.rpm')
                  }}</span>
                  <span class="font-semibold text-gray-900 dark:text-gray-100">{{ rpm }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-gray-600 dark:text-gray-400">{{
                    t('apikeys.components.usage.tpm')
                  }}</span>
                  <span class="font-semibold text-gray-900 dark:text-gray-100">{{ tpm }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Token详细分布 -->
          <div class="mb-6">
            <h4
              class="mb-3 flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300"
            >
              <i class="fas fa-chart-pie mr-2 text-indigo-500" />
              {{ t('apikeys.components.usage.tokenDistribution') }}
            </h4>
            <div class="space-y-3 rounded-lg bg-gray-50 p-4 dark:bg-gray-700/50">
              <div class="flex items-center justify-between">
                <div class="flex items-center">
                  <i class="fas fa-arrow-down mr-2 text-green-500" />
                  <span class="text-sm text-gray-600 dark:text-gray-400">{{
                    t('apikeys.components.record.inputTokens')
                  }}</span>
                </div>
                <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {{ formatTokenCount(inputTokens) }}
                </span>
              </div>
              <div class="flex items-center justify-between">
                <div class="flex items-center">
                  <i class="fas fa-arrow-up mr-2 text-blue-500" />
                  <span class="text-sm text-gray-600 dark:text-gray-400">{{
                    t('apikeys.components.record.outputTokens')
                  }}</span>
                </div>
                <span class="text-sm font-semibold text-gray-900 dark:text-gray-100">
                  {{ formatTokenCount(outputTokens) }}
                </span>
              </div>
              <div v-if="cacheCreateTokens > 0" class="flex items-center justify-between">
                <div class="flex items-center">
                  <i class="fas fa-save mr-2 text-purple-500" />
                  <span class="text-sm text-gray-600 dark:text-gray-400">{{
                    t('apikeys.components.usage.cacheCreateTokens')
                  }}</span>
                </div>
                <span class="text-sm font-semibold text-purple-600">
                  {{ formatTokenCount(cacheCreateTokens) }}
                </span>
              </div>
              <div v-if="cacheReadTokens > 0" class="flex items-center justify-between">
                <div class="flex items-center">
                  <i class="fas fa-download mr-2 text-purple-500" />
                  <span class="text-sm text-gray-600 dark:text-gray-400">{{
                    t('apikeys.components.usage.cacheReadTokens')
                  }}</span>
                </div>
                <span class="text-sm font-semibold text-purple-600">
                  {{ formatTokenCount(cacheReadTokens) }}
                </span>
              </div>
            </div>
          </div>

          <!-- 限制信息 -->
          <div v-if="hasLimits" class="mb-6">
            <h4
              class="mb-3 flex items-center text-sm font-semibold text-gray-700 dark:text-gray-300"
            >
              <i class="fas fa-shield-alt mr-2 text-red-500" />
              {{ t('apikeys.components.usage.limits') }}
            </h4>
            <div class="space-y-3 rounded-lg bg-gray-50 p-4 dark:bg-gray-700/50">
              <div v-if="Number(apiKey.dailyCostLimit) > 0" class="space-y-1.5">
                <LimitProgressBar
                  :current="Number(dailyCost) || 0"
                  :label="t('apikeys.components.usage.dailyLimit')"
                  :limit="Number(apiKey.dailyCostLimit) || 0"
                  :show-shine="true"
                  type="daily"
                />
                <div class="text-right text-xs text-gray-500 dark:text-gray-400">
                  {{
                    t('apikeys.components.usage.used', {
                      percent: formatPercent(dailyCostPercentage)
                    })
                  }}
                </div>
              </div>

              <div v-if="Number(apiKey.weeklyOpusCostLimit) > 0" class="space-y-1.5">
                <LimitProgressBar
                  :current="Number(weeklyOpusCost) || 0"
                  :label="t('apikeys.components.usage.claudeWeeklyLimit')"
                  :limit="Number(apiKey.weeklyOpusCostLimit) || 0"
                  :show-shine="true"
                  type="opus"
                />
                <div class="text-right text-xs text-gray-500 dark:text-gray-400">
                  {{
                    t('apikeys.components.usage.used', {
                      percent: formatPercent(opusUsagePercentage)
                    })
                  }}
                </div>
              </div>

              <div v-if="Number(apiKey.totalCostLimit) > 0" class="space-y-1.5">
                <LimitProgressBar
                  :current="Number(totalCost) || 0"
                  :label="t('apikeys.components.usage.totalLimit')"
                  :limit="Number(apiKey.totalCostLimit) || 0"
                  :show-shine="true"
                  type="total"
                />
                <div class="text-right text-xs text-gray-500 dark:text-gray-400">
                  {{
                    t('apikeys.components.usage.used', {
                      percent: formatPercent(totalUsagePercentage)
                    })
                  }}
                </div>
              </div>

              <div
                v-if="Number(apiKey.concurrencyLimit) > 0"
                class="flex items-center justify-between rounded-lg border border-purple-200/70 bg-white/60 px-3 py-2 text-sm shadow-sm dark:border-purple-500/40 dark:bg-purple-950/20"
              >
                <span class="text-gray-600 dark:text-gray-300">{{
                  t('apikeys.components.form.concurrencyLimit')
                }}</span>
                <span class="font-semibold text-purple-600 dark:text-purple-300">
                  {{ apiKey.currentConcurrency || 0 }} / {{ apiKey.concurrencyLimit }}
                </span>
              </div>

              <div
                v-if="
                  apiKey.rateLimitWindow > 0 ||
                  apiKey.rateLimitRequests > 0 ||
                  apiKey.tokenLimit > 0 ||
                  apiKey.rateLimitCost > 0
                "
                class="space-y-2"
              >
                <h5 class="text-sm font-medium text-gray-700 dark:text-gray-300">
                  <i class="fas fa-clock mr-1 text-blue-500" />
                  {{ t('apikeys.components.usage.windowLimits') }}
                </h5>
                <div
                  v-if="apiKey.rateLimitWindow <= 0"
                  class="rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-xs text-yellow-800 dark:border-yellow-700/50 dark:bg-yellow-900/20 dark:text-yellow-200"
                >
                  {{ t('apikeys.components.usage.noWindow') }}
                </div>
                <WindowCountdown
                  :cost-limit="apiKey.rateLimitCost"
                  :current-cost="apiKey.currentWindowCost"
                  :current-requests="apiKey.currentWindowRequests"
                  :current-tokens="apiKey.currentWindowTokens"
                  :label="t('apikeys.components.usage.windowStatus')"
                  :rate-limit-window="apiKey.rateLimitWindow"
                  :request-limit="apiKey.rateLimitRequests"
                  :show-progress="true"
                  :show-tooltip="true"
                  :token-limit="apiKey.tokenLimit"
                  :window-end-time="apiKey.windowEndTime"
                  :window-remaining-seconds="apiKey.windowRemainingSeconds"
                  :window-start-time="apiKey.windowStartTime"
                />
              </div>

              <!-- 访问控制限制（模型/客户端/服务权限） -->
              <div v-if="hasAccessRestrictions" class="space-y-2">
                <h5 class="text-sm font-medium text-gray-700 dark:text-gray-300">
                  <i class="fas fa-lock mr-1 text-gray-500" />
                  {{ t('apikeys.components.usage.accessControl') }}
                </h5>

                <div
                  class="rounded-lg border border-gray-200 bg-white/60 px-3 py-2 text-sm shadow-sm dark:border-gray-600/50 dark:bg-gray-800/40"
                >
                  <div class="flex items-center justify-between">
                    <span class="text-gray-600 dark:text-gray-300">{{
                      t('apikeys.components.form.servicePermissions')
                    }}</span>
                    <span class="font-semibold text-gray-900 dark:text-gray-100">
                      {{ permissionsDisplay }}
                    </span>
                  </div>
                </div>

                <div
                  v-if="enableModelRestriction"
                  class="rounded-lg border border-gray-200 bg-white/60 px-3 py-2 text-sm shadow-sm dark:border-gray-600/50 dark:bg-gray-800/40"
                >
                  <div class="mb-1 flex items-center justify-between">
                    <span class="text-gray-600 dark:text-gray-300">{{
                      t('apikeys.components.usage.modelRestrictions')
                    }}</span>
                    <span class="font-semibold text-gray-900 dark:text-gray-100">
                      {{ restrictedModels.length }}
                    </span>
                  </div>
                  <div v-if="restrictedModels.length > 0" class="flex flex-wrap gap-1.5">
                    <span
                      v-for="model in restrictedModels"
                      :key="model"
                      class="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200"
                    >
                      {{ model }}
                    </span>
                  </div>
                  <div v-else class="text-xs text-gray-500 dark:text-gray-400">
                    {{ t('apikeys.components.usage.noModels') }}
                  </div>
                </div>

                <div
                  v-if="enableClientRestriction"
                  class="rounded-lg border border-gray-200 bg-white/60 px-3 py-2 text-sm shadow-sm dark:border-gray-600/50 dark:bg-gray-800/40"
                >
                  <div class="mb-1 flex items-center justify-between">
                    <span class="text-gray-600 dark:text-gray-300">{{
                      t('apikeys.components.usage.clientRestrictions')
                    }}</span>
                    <span class="font-semibold text-gray-900 dark:text-gray-100">
                      {{ allowedClients.length }}
                    </span>
                  </div>
                  <div v-if="allowedClients.length > 0" class="flex flex-wrap gap-1.5">
                    <span
                      v-for="client in allowedClients"
                      :key="client"
                      class="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-700 dark:text-gray-200"
                    >
                      {{ client }}
                    </span>
                  </div>
                  <div v-else class="text-xs text-gray-500 dark:text-gray-400">
                    {{ t('apikeys.components.usage.noClients') }}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部按钮 -->
        <div class="mt-4 flex justify-end gap-2 sm:mt-6 sm:gap-3">
          <button class="btn btn-primary px-4 py-2 text-sm" type="button" @click="openTimeline">
            {{ t('apikeys.components.usage.viewTimeline') }}
          </button>
          <button class="btn btn-secondary px-4 py-2 text-sm" type="button" @click="close">
            {{ t('common.actions.close') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import LimitProgressBar from './LimitProgressBar.vue'
import WindowCountdown from './WindowCountdown.vue'

import { formatNumber } from '@/utils/tools'

const { t, n } = useI18n()

const props = defineProps({
  show: {
    type: Boolean,
    required: true
  },
  apiKey: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['close', 'open-timeline'])

// Same digits as toFixed(1) + '%' in zh-CN, local separators elsewhere
const formatPercent = (value) =>
  n(Math.min(value, 100) / 100, {
    key: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })

// 计算属性
const totalRequests = computed(() => props.apiKey.usage?.total?.requests || 0)
const dailyRequests = computed(() => props.apiKey.usage?.daily?.requests || 0)
const totalTokens = computed(() => props.apiKey.usage?.total?.tokens || 0)
const dailyTokens = computed(() => props.apiKey.usage?.daily?.tokens || 0)
const totalCost = computed(() => props.apiKey.usage?.total?.cost || 0)
const dailyCost = computed(() => props.apiKey.dailyCost || 0)
const totalCostLimit = computed(() => props.apiKey.totalCostLimit || 0)
const weeklyOpusCost = computed(() => props.apiKey.weeklyOpusCost || 0)
const weeklyOpusCostLimit = computed(() => props.apiKey.weeklyOpusCostLimit || 0)
const inputTokens = computed(() => props.apiKey.usage?.total?.inputTokens || 0)
const outputTokens = computed(() => props.apiKey.usage?.total?.outputTokens || 0)
const cacheCreateTokens = computed(() => props.apiKey.usage?.total?.cacheCreateTokens || 0)
const cacheReadTokens = computed(() => props.apiKey.usage?.total?.cacheReadTokens || 0)
const rpm = computed(() => props.apiKey.usage?.averages?.rpm || 0)
const tpm = computed(() => props.apiKey.usage?.averages?.tpm || 0)

const enableModelRestriction = computed(
  () =>
    props.apiKey.enableModelRestriction === true || props.apiKey.enableModelRestriction === 'true'
)
const restrictedModels = computed(() =>
  Array.isArray(props.apiKey.restrictedModels) ? props.apiKey.restrictedModels : []
)
const enableClientRestriction = computed(
  () =>
    props.apiKey.enableClientRestriction === true || props.apiKey.enableClientRestriction === 'true'
)
const allowedClients = computed(() =>
  Array.isArray(props.apiKey.allowedClients) ? props.apiKey.allowedClients : []
)
const permissions = computed(() => props.apiKey.permissions || [])

const permissionsDisplay = computed(() => {
  if (!Array.isArray(permissions.value) || permissions.value.length === 0) {
    return t('apikeys.components.usage.allServices')
  }
  return permissions.value.join(', ')
})

const hasAccessRestrictions = computed(() => {
  return (
    enableModelRestriction.value ||
    enableClientRestriction.value ||
    (Array.isArray(permissions.value) && permissions.value.length > 0)
  )
})

const hasLimits = computed(() => {
  return (
    Number(props.apiKey.dailyCostLimit) > 0 ||
    Number(props.apiKey.totalCostLimit) > 0 ||
    Number(props.apiKey.concurrencyLimit) > 0 ||
    Number(props.apiKey.weeklyOpusCostLimit) > 0 ||
    Number(props.apiKey.rateLimitWindow) > 0 ||
    Number(props.apiKey.rateLimitRequests) > 0 ||
    Number(props.apiKey.rateLimitCost) > 0 ||
    Number(props.apiKey.tokenLimit) > 0 ||
    hasAccessRestrictions.value
  )
})

const dailyCostPercentage = computed(() => {
  if (!props.apiKey.dailyCostLimit || props.apiKey.dailyCostLimit === 0) return 0
  return (dailyCost.value / props.apiKey.dailyCostLimit) * 100
})

const totalUsagePercentage = computed(() => {
  if (!totalCostLimit.value || totalCostLimit.value === 0) return 0
  return (totalCost.value / totalCostLimit.value) * 100
})

const opusUsagePercentage = computed(() => {
  if (!weeklyOpusCostLimit.value || weeklyOpusCostLimit.value === 0) return 0
  return (weeklyOpusCost.value / weeklyOpusCostLimit.value) * 100
})

// 方法

// 格式化Token数量（使用K/M单位）
const formatTokenCount = (count) => {
  if (count >= 1000000) {
    return (count / 1000000).toFixed(1) + 'M'
  } else if (count >= 1000) {
    return (count / 1000).toFixed(1) + 'K'
  }
  return count.toString()
}

const close = () => {
  emit('close')
}

const openTimeline = () => {
  emit('open-timeline', props.apiKey?.id)
}
</script>
