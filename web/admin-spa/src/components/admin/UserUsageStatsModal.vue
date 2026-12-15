<template>
  <div
    v-if="show"
    class="fixed inset-0 z-50 h-full w-full overflow-y-auto bg-gray-600 bg-opacity-50"
  >
    <div class="relative top-10 mx-auto w-4/5 max-w-4xl rounded-md border bg-white p-5 shadow-lg">
      <div class="mt-3">
        <div class="mb-6 flex items-center justify-between">
          <div>
            <h3 class="text-lg font-medium text-gray-900">
              {{ t('user.admin.userUsage.title', { name: user?.displayName || user?.username }) }}
            </h3>
            <p class="text-sm text-gray-500">@{{ user?.username }} • {{ user?.role }}</p>
          </div>
          <button class="text-gray-400 hover:text-gray-600" @click="emit('close')">
            <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                d="M6 18L18 6M6 6l12 12"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
              />
            </svg>
          </button>
        </div>

        <!-- Period Selector -->
        <div class="mb-6">
          <select
            v-model="selectedPeriod"
            class="block w-32 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
            @change="loadUsageStats"
          >
            <option value="day">{{ t('user.admin.userUsage.periods.day') }}</option>
            <option value="week">{{ t('user.admin.userUsage.periods.week') }}</option>
            <option value="month">{{ t('user.admin.userUsage.periods.month') }}</option>
            <option value="quarter">{{ t('user.admin.userUsage.periods.quarter') }}</option>
          </select>
        </div>

        <!-- Loading State -->
        <div v-if="loading" class="py-12 text-center">
          <svg
            class="mx-auto h-8 w-8 animate-spin text-blue-600"
            fill="none"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle
              class="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              stroke-width="4"
            ></circle>
            <path
              class="opacity-75"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              fill="currentColor"
            ></path>
          </svg>
          <p class="mt-2 text-sm text-gray-500">{{ t('user.admin.userUsage.loading') }}</p>
        </div>

        <!-- Stats Content -->
        <div v-else class="space-y-6">
          <!-- Summary Cards -->
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div class="overflow-hidden rounded-lg bg-blue-50 shadow">
              <div class="p-5">
                <div class="flex items-center">
                  <div class="flex-shrink-0">
                    <svg
                      class="h-6 w-6 text-blue-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M13 10V3L4 14h7v7l9-11h-7z"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                      />
                    </svg>
                  </div>
                  <div class="ml-5 w-0 flex-1">
                    <dl>
                      <dt class="truncate text-sm font-medium text-blue-600">
                        {{ t('user.admin.userUsage.requests') }}
                      </dt>
                      <dd class="text-lg font-medium text-blue-900">
                        {{ formatNumber(usageStats?.totalRequests || 0) }}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div class="overflow-hidden rounded-lg bg-green-50 shadow">
              <div class="p-5">
                <div class="flex items-center">
                  <div class="flex-shrink-0">
                    <svg
                      class="h-6 w-6 text-green-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                      />
                    </svg>
                  </div>
                  <div class="ml-5 w-0 flex-1">
                    <dl>
                      <dt class="truncate text-sm font-medium text-green-600">
                        {{ t('user.admin.userUsage.inputTokens') }}
                      </dt>
                      <dd class="text-lg font-medium text-green-900">
                        {{ formatNumber(usageStats?.totalInputTokens || 0) }}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div class="overflow-hidden rounded-lg bg-purple-50 shadow">
              <div class="p-5">
                <div class="flex items-center">
                  <div class="flex-shrink-0">
                    <svg
                      class="h-6 w-6 text-purple-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                      />
                    </svg>
                  </div>
                  <div class="ml-5 w-0 flex-1">
                    <dl>
                      <dt class="truncate text-sm font-medium text-purple-600">
                        {{ t('user.admin.userUsage.outputTokens') }}
                      </dt>
                      <dd class="text-lg font-medium text-purple-900">
                        {{ formatNumber(usageStats?.totalOutputTokens || 0) }}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div class="overflow-hidden rounded-lg bg-yellow-50 shadow">
              <div class="p-5">
                <div class="flex items-center">
                  <div class="flex-shrink-0">
                    <svg
                      class="h-6 w-6 text-yellow-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                      />
                    </svg>
                  </div>
                  <div class="ml-5 w-0 flex-1">
                    <dl>
                      <dt class="truncate text-sm font-medium text-yellow-600">
                        {{ t('user.admin.userUsage.totalCost') }}
                      </dt>
                      <dd class="text-lg font-medium text-yellow-900">
                        {{ formatCost(usageStats?.totalCost) }}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- User API Keys Table -->
          <div
            v-if="userDetails?.apiKeys?.length > 0"
            class="rounded-lg border border-gray-200 bg-white"
          >
            <div class="border-b border-gray-200 px-4 py-5 sm:px-6">
              <h4 class="text-lg font-medium leading-6 text-gray-900">
                {{ t('user.admin.userUsage.apiKeysUsage') }}
              </h4>
            </div>
            <div class="overflow-hidden">
              <table class="min-w-full divide-y divide-gray-200">
                <thead class="bg-gray-50">
                  <tr>
                    <th
                      class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      scope="col"
                    >
                      {{ t('user.admin.userUsage.columns.apiKey') }}
                    </th>
                    <th
                      class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      scope="col"
                    >
                      {{ t('user.admin.userUsage.columns.status') }}
                    </th>
                    <th
                      class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      scope="col"
                    >
                      {{ t('user.admin.userUsage.columns.requests') }}
                    </th>
                    <th
                      class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      scope="col"
                    >
                      {{ t('user.admin.userUsage.columns.tokens') }}
                    </th>
                    <th
                      class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      scope="col"
                    >
                      {{ t('user.admin.userUsage.columns.cost') }}
                    </th>
                    <th
                      class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500"
                      scope="col"
                    >
                      {{ t('user.admin.userUsage.columns.lastUsed') }}
                    </th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-200 bg-white">
                  <tr v-for="apiKey in userDetails.apiKeys" :key="apiKey.id">
                    <td class="whitespace-nowrap px-6 py-4">
                      <div class="text-sm font-medium text-gray-900">{{ apiKey.name }}</div>
                      <div class="text-sm text-gray-500">{{ apiKey.keyPreview }}</div>
                    </td>
                    <td class="whitespace-nowrap px-6 py-4">
                      <span
                        :class="[
                          'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
                          apiKey.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        ]"
                      >
                        {{
                          apiKey.isActive
                            ? t('user.admin.userUsage.active')
                            : t('user.admin.userUsage.disabled')
                        }}
                      </span>
                    </td>
                    <td class="whitespace-nowrap px-6 py-4 text-sm text-gray-900">
                      {{ formatNumber(apiKey.usage?.requests || 0) }}
                    </td>
                    <td class="whitespace-nowrap px-6 py-4 text-sm text-gray-900">
                      <div>
                        {{
                          t('user.admin.userUsage.in', {
                            value: formatNumber(apiKey.usage?.inputTokens || 0)
                          })
                        }}
                      </div>
                      <div>
                        {{
                          t('user.admin.userUsage.out', {
                            value: formatNumber(apiKey.usage?.outputTokens || 0)
                          })
                        }}
                      </div>
                    </td>
                    <td class="whitespace-nowrap px-6 py-4 text-sm text-gray-900">
                      {{ formatCost(apiKey.usage?.totalCost) }}
                    </td>
                    <td class="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {{
                        apiKey.lastUsedAt
                          ? formatDate(apiKey.lastUsedAt)
                          : t('user.admin.userUsage.never')
                      }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Chart Placeholder -->
          <div class="rounded-lg border border-gray-200 bg-white">
            <div class="border-b border-gray-200 px-4 py-5 sm:px-6">
              <h4 class="text-lg font-medium leading-6 text-gray-900">
                {{ t('user.admin.userUsage.usageTrend') }}
              </h4>
            </div>
            <div class="p-6">
              <div
                class="flex h-64 items-center justify-center rounded-lg border-2 border-dashed border-gray-300"
              >
                <div class="text-center">
                  <svg
                    class="mx-auto h-12 w-12 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                    />
                  </svg>
                  <h3 class="mt-2 text-sm font-medium text-gray-900">
                    {{ t('user.admin.userUsage.usageChart') }}
                  </h3>
                  <p class="mt-1 text-sm text-gray-500">
                    {{
                      t('user.admin.userUsage.dailyTrends', {
                        period: t(`user.admin.userUsage.periodWord.${selectedPeriod}`)
                      })
                    }}
                  </p>
                  <p class="mt-2 text-xs text-gray-400">
                    {{ t('user.admin.userUsage.chartNote') }}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <!-- No Data State -->
          <div v-if="usageStats && usageStats.totalRequests === 0" class="py-12 text-center">
            <svg
              class="mx-auto h-12 w-12 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
              />
            </svg>
            <h3 class="mt-2 text-sm font-medium text-gray-900">
              {{ t('user.admin.userUsage.noData') }}
            </h3>
            <p class="mt-1 text-sm text-gray-500">
              {{ t('user.admin.userUsage.noDataHint') }}
            </p>
          </div>
        </div>

        <div class="mt-6 flex justify-end">
          <button
            class="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            @click="$emit('close')"
          >
            {{ t('common.actions.close') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getFrontUserUsageStatsApi, getFrontUserByIdApi } from '@/utils/http_apis'
import { showToast, formatNumber, formatDate } from '@/utils/tools'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  user: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['close'])
const { t, n } = useI18n()

const formatCost = (value) =>
  n(value || 0, {
    key: 'currency',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
    useGrouping: false
  })

const loading = ref(false)
const selectedPeriod = ref('week')
const usageStats = ref(null)
const userDetails = ref(null)

const loadUsageStats = async () => {
  if (!props.user) return

  loading.value = true
  try {
    const [statsResponse, userResponse] = await Promise.all([
      getFrontUserUsageStatsApi(props.user.id, { period: selectedPeriod.value }),
      getFrontUserByIdApi(props.user.id)
    ])

    if (statsResponse.success) {
      usageStats.value = statsResponse.stats
    }

    if (userResponse.success) {
      userDetails.value = userResponse.user
    }
  } catch (error) {
    console.error('Failed to load user usage stats:', error)
    showToast(t('user.admin.userUsage.loadFailed'), 'error')
  } finally {
    loading.value = false
  }
}

// Watch for when modal is shown and user changes
watch([() => props.show, () => props.user], ([show, user]) => {
  if (show && user) {
    loadUsageStats()
  }
})
</script>
