<template>
  <el-dialog
    :append-to-body="true"
    class="request-detail-modal"
    :close-on-click-modal="false"
    :destroy-on-close="true"
    :fullscreen="isMobileViewport"
    :model-value="show"
    :show-close="false"
    top="6vh"
    width="960px"
    @close="emitClose"
  >
    <template #header>
      <div class="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap sm:items-center">
        <div class="min-w-0 flex-1">
          <h3 class="text-lg font-bold text-gray-900 dark:text-gray-100">
            {{ detail?.model || t('common.loading') }}
          </h3>
          <p class="mt-1 break-all text-xs text-gray-500 dark:text-gray-400 sm:text-sm">
            {{ t('requests.detail.requestId', { id: requestId || t('common.status.unknown') }) }}
          </p>
        </div>
        <div class="flex items-center gap-2 self-start sm:self-center">
          <el-tag v-if="detail" effect="dark" :type="statusTagType(detail.statusCode)">
            {{ detail.statusCode || 200 }}
          </el-tag>
          <button
            :aria-label="t('common.actions.close')"
            class="modal-close-button"
            type="button"
            @click="emitClose"
          >
            <i class="fas fa-times" />
          </button>
        </div>
      </div>
    </template>

    <div v-loading="loading" class="space-y-4">
      <div
        v-if="!loading && !detail"
        class="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400"
      >
        {{ t('requests.detail.notFound') }}
      </div>

      <template v-else-if="detail">
        <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div class="info-card">
            <p class="info-label">{{ t('requests.columns.endpoint') }}</p>
            <p class="info-value">{{ detail.endpoint || '-' }}</p>
            <p class="info-sub">{{ detail.method || 'POST' }}</p>
          </div>
          <div class="info-card">
            <p class="info-label">{{ t('requests.columns.duration') }}</p>
            <p class="info-value">{{ formatDuration(detail.durationMs) }}</p>
            <p class="info-sub">
              {{ detail.stream ? t('requests.detail.stream') : t('requests.detail.nonStream') }}
            </p>
          </div>
          <div class="info-card">
            <p class="info-label">{{ t('requests.columns.cost') }}</p>
            <p class="info-value text-amber-600 dark:text-amber-400">
              {{ formatCost(detail.cost) }}
            </p>
            <p class="info-sub">
              {{
                detail.costRecomputed
                  ? t('requests.detail.estimatedCost')
                  : t('requests.detail.realCost')
              }}
              {{ formatCost(detail.realCost) }}
              <span v-if="detail.usedFallbackPricing">{{
                t('requests.detail.fallbackPricing')
              }}</span>
            </p>
          </div>
          <div class="info-card">
            <p class="info-label">{{ t('requests.columns.cacheHitRate') }}</p>
            <p class="info-value text-cyan-600 dark:text-cyan-400">
              {{ formatPercent(detail.cacheHitRate) }}
            </p>
            <p class="info-sub">{{ cacheHitRateLabel }}</p>
          </div>
        </div>

        <div class="grid gap-4 xl:grid-cols-[1.2fr,0.8fr]">
          <div
            class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
          >
            <h4 class="section-title">{{ t('requests.detail.basicInfo') }}</h4>
            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <p class="field-label">{{ t('requests.detail.time') }}</p>
                <p class="field-value">{{ formatDate(detail.timestamp) }}</p>
              </div>
              <div>
                <p class="field-label">{{ t('requests.columns.apiKey') }}</p>
                <p class="field-value">{{ detail.apiKeyName || detail.apiKeyId || '-' }}</p>
                <p class="field-sub">{{ detail.apiKeyId || '-' }}</p>
              </div>
              <div>
                <p class="field-label">{{ t('requests.columns.account') }}</p>
                <p class="field-value">{{ detail.accountName || detail.accountId || '-' }}</p>
                <p class="field-sub">{{ detail.accountTypeName || detail.accountType || '-' }}</p>
              </div>
              <div>
                <p class="field-label">{{ t('requests.columns.model') }}</p>
                <p class="field-value">{{ detail.model || '-' }}</p>
                <p class="field-sub">
                  {{
                    detail.isLongContextRequest
                      ? t('requests.detail.longContext')
                      : t('requests.detail.standardContext')
                  }}
                </p>
              </div>
              <div>
                <p class="field-label">{{ t('requests.columns.reasoning') }}</p>
                <p class="field-value">{{ formatReasoning(detail.reasoningDisplay) }}</p>
                <p class="field-sub">
                  {{
                    detail.reasoningSource
                      ? t('requests.detail.reasoningSource', { source: detail.reasoningSource })
                      : t('requests.detail.unspecified')
                  }}
                </p>
              </div>
            </div>
          </div>

          <div
            class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
          >
            <h4 class="section-title">{{ t('requests.detail.tokens') }}</h4>
            <div class="space-y-2 text-sm">
              <div class="metric-row">
                <span>{{ t('requests.columns.input') }}</span>
                <span class="font-semibold text-blue-600 dark:text-blue-400">{{
                  formatNumber(detail.inputTokens)
                }}</span>
              </div>
              <div class="metric-row">
                <span>{{ t('requests.columns.output') }}</span>
                <span class="font-semibold text-green-600 dark:text-green-400">{{
                  formatNumber(detail.outputTokens)
                }}</span>
              </div>
              <div class="metric-row">
                <span>{{ t('requests.columns.cacheRead') }}</span>
                <span class="font-semibold text-cyan-600 dark:text-cyan-400">{{
                  formatNumber(detail.cacheReadTokens)
                }}</span>
              </div>
              <div class="metric-row">
                <span>{{ t('requests.columns.cacheCreate') }}</span>
                <span class="font-semibold text-purple-600 dark:text-purple-400">{{
                  formatCacheCreate(detail.cacheCreateTokens, detail.cacheCreateNotApplicable)
                }}</span>
              </div>
              <div
                class="metric-row border-t border-dashed border-gray-200 pt-2 dark:border-gray-700"
              >
                <span>{{ t('requests.detail.totalTokens') }}</span>
                <span class="font-semibold text-gray-900 dark:text-gray-100">{{
                  formatNumber(detail.totalTokens)
                }}</span>
              </div>
            </div>
          </div>
        </div>

        <div
          class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
        >
          <h4 class="section-title">{{ t('requests.detail.costBreakdown') }}</h4>
          <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div class="cost-chip">
              <span>{{ t('requests.columns.input') }}</span>
              <strong>{{ formatCost(costBreakdown.input) }}</strong>
            </div>
            <div class="cost-chip">
              <span>{{ t('requests.columns.output') }}</span>
              <strong>{{ formatCost(costBreakdown.output) }}</strong>
            </div>
            <div class="cost-chip">
              <span>{{ t('requests.columns.cacheCreate') }}</span>
              <strong>{{
                formatCacheCreateCost(costBreakdown.cacheCreate, detail.cacheCreateNotApplicable)
              }}</strong>
            </div>
            <div class="cost-chip">
              <span>{{ t('requests.columns.cacheRead') }}</span>
              <strong>{{ formatCost(costBreakdown.cacheRead) }}</strong>
            </div>
            <div class="cost-chip">
              <span>{{ t('requests.detail.total') }}</span>
              <strong>{{ formatCost(costBreakdown.total || detail.cost) }}</strong>
            </div>
          </div>
        </div>

        <div
          class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-900"
        >
          <div class="mb-3 flex items-center justify-between gap-3">
            <h4 class="section-title mb-0">{{ t('requests.detail.snapshot') }}</h4>
            <el-button v-if="hasRequestBodySnapshot" size="small" @click="copySnapshot">
              {{ t('requests.detail.copyJson') }}
            </el-button>
          </div>
          <div v-if="hasRequestBodySnapshot" class="snapshot-panel">
            <pre>{{ formattedSnapshot }}</pre>
          </div>
          <div
            v-else-if="!bodyPreviewEnabled"
            class="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-4 py-6 text-sm text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-amber-300"
          >
            {{ t('requests.detail.previewDisabled') }}
          </div>
          <div
            v-else
            class="rounded-lg border border-dashed border-gray-300 px-4 py-6 text-sm text-gray-500 dark:border-gray-700 dark:text-gray-400"
          >
            {{ t('requests.detail.noSnapshot') }}
          </div>
        </div>
      </template>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import dayjs from 'dayjs'
import { useI18n } from 'vue-i18n'
import { getRequestDetailApi } from '@/utils/http_apis'
import { showToast, formatNumber } from '@/utils/tools'

const props = defineProps({
  show: {
    type: Boolean,
    default: false
  },
  requestId: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['close'])
const { t, n } = useI18n()

const loading = ref(false)
const detail = ref(null)
const bodyPreviewEnabled = ref(false)
const isMobileViewport = ref(false)

const costBreakdown = computed(() => {
  const breakdown = detail.value?.realCostBreakdown || detail.value?.costBreakdown || {}
  return {
    input: breakdown.input || 0,
    output: breakdown.output || 0,
    cacheCreate: breakdown.cacheCreate || breakdown.cacheWrite || 0,
    cacheRead: breakdown.cacheRead || 0,
    total: breakdown.total || detail.value?.realCost || detail.value?.cost || 0
  }
})

const previewSuffixPattern = /\.\.\.\[\d+ chars\]$/

const tryFormatJsonString = (value) => {
  if (typeof value !== 'string') {
    return null
  }

  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch (error) {
    return null
  }
}

const formatJsonLikeText = (value) => {
  if (typeof value !== 'string') {
    return ''
  }

  const suffix = value.match(previewSuffixPattern)?.[0] || ''
  const source = suffix ? value.slice(0, -suffix.length) : value
  let formatted = ''
  let indent = 0
  let inString = false
  let escaping = false

  const appendIndent = () => {
    formatted += '  '.repeat(Math.max(0, indent))
  }

  for (const char of source) {
    if (escaping) {
      formatted += char
      escaping = false
      continue
    }

    if (char === '\\') {
      formatted += char
      escaping = inString
      continue
    }

    if (char === '"') {
      inString = !inString
      formatted += char
      continue
    }

    if (inString) {
      formatted += char
      continue
    }

    if (char === '{' || char === '[') {
      formatted += `${char}\n`
      indent += 1
      appendIndent()
      continue
    }

    if (char === '}' || char === ']') {
      formatted = formatted.replace(/[ \t]+$/g, '')
      formatted = formatted.replace(/\n?$/, '\n')
      indent = Math.max(0, indent - 1)
      appendIndent()
      formatted += char
      continue
    }

    if (char === ',') {
      formatted += ',\n'
      appendIndent()
      continue
    }

    if (char === ':') {
      formatted += ': '
      continue
    }

    formatted += char
  }

  const trimmed = formatted.trim()
  if (!trimmed) {
    return suffix
  }

  return suffix ? `${trimmed}\n${suffix}` : trimmed
}

const extractSnapshotDisplaySource = (snapshot) => {
  if (!snapshot) {
    return ''
  }

  if (
    typeof snapshot === 'object' &&
    !Array.isArray(snapshot) &&
    typeof snapshot.preview === 'string'
  ) {
    return snapshot.preview
  }

  return snapshot
}

const hasRequestBodySnapshot = computed(() => Boolean(detail.value?.requestBodySnapshot))

const formattedSnapshot = computed(() => {
  if (!detail.value?.requestBodySnapshot) {
    return ''
  }

  const snapshotSource = extractSnapshotDisplaySource(detail.value.requestBodySnapshot)

  if (typeof snapshotSource === 'string') {
    return tryFormatJsonString(snapshotSource) || formatJsonLikeText(snapshotSource)
  }

  return JSON.stringify(snapshotSource, null, 2)
})

const cacheHitRateLabel = computed(() => t('requests.detail.cacheHitFormula'))

const emitClose = () => emit('close')

const fetchDetail = async () => {
  if (!props.show || !props.requestId) {
    return
  }

  const targetRequestId = props.requestId

  loading.value = true
  detail.value = null
  try {
    const response = await getRequestDetailApi(targetRequestId)
    if (targetRequestId !== props.requestId || !props.show) return
    if (response?.success === false) {
      showToast(response.message || t('requests.detail.loadFailed'), 'error')
      return
    }
    bodyPreviewEnabled.value = response.data?.bodyPreviewEnabled === true
    detail.value = response.data?.record || null
  } catch (error) {
    if (targetRequestId !== props.requestId || !props.show) return
    detail.value = null
    bodyPreviewEnabled.value = false
    showToast(
      t('requests.detail.loadFailedWithError', {
        error: error.message || t('requests.messages.unknownError')
      }),
      'error'
    )
  } finally {
    if (targetRequestId === props.requestId) {
      loading.value = false
    }
  }
}

const copySnapshot = async () => {
  if (!formattedSnapshot.value) {
    showToast(t('requests.detail.nothingToCopy'), 'info')
    return
  }

  try {
    await navigator.clipboard.writeText(formattedSnapshot.value)
    showToast(t('requests.detail.copied'), 'success')
  } catch (error) {
    showToast(t('requests.detail.copyFailed'), 'error')
  }
}

const formatDate = (value) => (value ? dayjs(value).format('YYYY-MM-DD HH:mm:ss') : '-')
const formatDuration = (value) => `${Number(value || 0)}ms`
const formatPercent = (value) =>
  n(Number(value || 0) / 100, {
    key: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false
  })
const formatCacheCreate = (value, notApplicable = false) =>
  notApplicable ? '-' : formatNumber(value)
const formatReasoning = (value) => value || '-'
const formatCost = (value) => {
  const num = Number(value || 0)
  const digits = num >= 1 ? 2 : num >= 0.001 ? 4 : 6
  return n(num, {
    key: 'currency',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false
  })
}
const formatCacheCreateCost = (value, notApplicable = false) =>
  notApplicable ? '-' : formatCost(value)

const statusTagType = (statusCode) => {
  if (statusCode >= 500) return 'danger'
  if (statusCode >= 400) return 'warning'
  return 'success'
}

const syncViewportState = () => {
  if (typeof window === 'undefined') {
    return
  }
  isMobileViewport.value = window.innerWidth < 768
}

watch(
  () => [props.show, props.requestId],
  () => {
    fetchDetail()
  },
  { immediate: true }
)

watch(
  () => props.show,
  (visible) => {
    if (!visible) {
      detail.value = null
      bodyPreviewEnabled.value = false
    }
  }
)

onMounted(() => {
  syncViewportState()
  window.addEventListener('resize', syncViewportState)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', syncViewportState)
})
</script>

<style scoped>
.request-detail-modal :deep(.el-dialog) {
  width: min(960px, calc(100vw - 32px));
  max-width: calc(100vw - 32px);
  margin: 0 auto;
  overflow: hidden;
  border-radius: 24px;
}

.request-detail-modal :deep(.el-dialog__header) {
  margin: 0;
  padding: 18px 20px 0;
  position: sticky;
  top: 0;
  z-index: 3;
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(10px);
}

.dark .request-detail-modal :deep(.el-dialog__header) {
  background: rgba(17, 24, 39, 0.98);
}

.request-detail-modal :deep(.el-dialog__body) {
  padding: 12px 20px 20px;
  max-height: min(78vh, 920px);
  overflow-y: auto;
}

.request-detail-modal :deep(.el-dialog.is-fullscreen) {
  width: 100vw !important;
  max-width: none;
  height: 100vh;
  margin: 0;
  border-radius: 0;
}

.request-detail-modal :deep(.el-dialog.is-fullscreen .el-dialog__header) {
  padding: 14px 16px 0;
}

.request-detail-modal :deep(.el-dialog.is-fullscreen .el-dialog__body) {
  padding: 12px 16px 24px;
  max-height: none;
  height: calc(100vh - 76px);
}

.modal-close-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 9999px;
  color: rgb(100 116 139);
  transition: all 0.2s ease;
}

.modal-close-button:hover {
  background: rgba(148, 163, 184, 0.14);
  color: rgb(51 65 85);
}

.dark .modal-close-button {
  color: rgb(203 213 225);
}

.dark .modal-close-button:hover {
  background: rgba(71, 85, 105, 0.35);
  color: rgb(248 250 252);
}

.info-card {
  border: 1px solid rgba(148, 163, 184, 0.2);
  border-radius: 16px;
  padding: 16px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.98), rgba(240, 249, 255, 0.94));
}

.dark .info-card {
  background: linear-gradient(135deg, rgba(17, 24, 39, 0.94), rgba(15, 23, 42, 0.92));
  border-color: rgba(71, 85, 105, 0.35);
}

.info-label,
.field-label {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(100 116 139);
}

.info-value,
.field-value {
  margin-top: 6px;
  font-size: 18px;
  font-weight: 700;
  color: rgb(15 23 42);
}

.dark .info-value,
.dark .field-value {
  color: rgb(241 245 249);
}

.info-sub,
.field-sub {
  margin-top: 4px;
  font-size: 12px;
  color: rgb(100 116 139);
}

.section-title {
  margin-bottom: 12px;
  font-size: 14px;
  font-weight: 700;
  color: rgb(30 41 59);
}

.dark .section-title {
  color: rgb(226 232 240);
}

.metric-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.cost-chip {
  border-radius: 14px;
  background: rgb(248 250 252);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.dark .cost-chip {
  background: rgba(30, 41, 59, 0.75);
}

.snapshot-panel {
  max-height: 380px;
  overflow: auto;
  border-radius: 14px;
  background: rgb(15 23 42);
  padding: 16px;
}

.snapshot-panel pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  line-height: 1.55;
  color: rgb(226 232 240);
}

@media (max-width: 767px) {
  .request-detail-modal :deep(.el-dialog__header) {
    padding: 14px 16px 0;
  }

  .request-detail-modal :deep(.el-dialog__body) {
    padding: 12px 16px 20px;
    max-height: calc(100vh - 88px);
  }

  .info-card {
    padding: 14px;
  }

  .info-value,
  .field-value {
    font-size: 16px;
  }

  .cost-chip {
    padding: 10px 12px;
  }

  .snapshot-panel {
    max-height: min(42vh, 420px);
    padding: 14px;
  }

  .snapshot-panel pre {
    font-size: 11px;
    line-height: 1.5;
  }
}
</style>
