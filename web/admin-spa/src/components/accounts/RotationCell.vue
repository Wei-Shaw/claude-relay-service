<template>
  <div v-if="rotation" class="min-w-[170px] space-y-1.5 text-xs">
    <div class="flex flex-wrap items-center gap-2">
      <span
        :class="[
          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold',
          style.badge
        ]"
      >
        <span :class="['h-1.5 w-1.5 rounded-full', style.dot]" />
        {{ stateLabel }}
      </span>
      <span class="text-gray-500 dark:text-gray-400">{{
        t('accounts.components.rotation.threshold', { value: percent(rotation.switchAt) })
      }}</span>
    </div>
    <div v-if="reason" class="text-gray-600 dark:text-gray-300">{{ reason }}</div>
    <div v-for="w in gauges" :key="w.label" class="flex items-center gap-2">
      <span
        class="w-14 shrink-0 truncate text-gray-500 dark:text-gray-400"
        :title="windowLabel(w.label)"
      >
        {{ windowLabel(w.label) }}
      </span>
      <div class="relative h-1.5 flex-1 rounded-full bg-gray-200 dark:bg-gray-700">
        <div
          :class="['h-full rounded-full', barColor(w.utilization)]"
          :style="{ width: `${Math.min(100, w.utilization)}%` }"
        />
        <div
          class="absolute -top-0.5 h-2.5 w-0.5 bg-gray-900 dark:bg-white"
          :style="{ left: `${rotation.switchAt}%` }"
          :title="
            t('accounts.components.rotation.thresholdTitle', { value: percent(rotation.switchAt) })
          "
        />
      </div>
      <span class="w-9 shrink-0 text-right tabular-nums text-gray-700 dark:text-gray-200">
        {{ percent(w.utilization) }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// rotation：GET /admin/claude-accounts/rotation 中该账户的条目（未设置 switchAt 时为空）
const props = defineProps({ rotation: { type: Object, default: null } })
const { t, n, d } = useI18n()

const STYLES = {
  normal: {
    badge: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    dot: 'bg-green-500'
  },
  deprioritized: {
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    dot: 'bg-amber-500'
  },
  excluded: {
    badge: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
    dot: 'bg-red-500'
  }
}

const style = computed(() => STYLES[props.rotation.state] || STYLES.normal)
const stateLabel = computed(() =>
  STYLES[props.rotation.state]
    ? t(`accounts.components.rotation.states.${props.rotation.state}`)
    : props.rotation.state
)

const gauges = computed(() =>
  (props.rotation?.windows || []).filter((w) => typeof w.utilization === 'number')
)

// 服务端的窗口标识（fiveHour / sevenDay / daily）；按模型的窗口显示模型名
const WINDOWS = ['fiveHour', 'sevenDay', 'daily']
const windowLabel = (label) =>
  WINDOWS.includes(label) ? t(`accounts.components.rotation.windows.${label}`) : label

const percent = (value) => n(Math.round(value) / 100, 'percent')

const reason = computed(() => {
  const { state, reasonParams: p, resumeAt } = props.rotation
  if (!p || !STYLES[state] || state === 'normal') return null
  const params = { window: windowLabel(p.window), percent: percent(p.percent) }
  if (state === 'excluded' && resumeAt) {
    const time = d(new Date(resumeAt), { weekday: 'short', hour: '2-digit', minute: '2-digit' })
    return t('accounts.components.rotation.reason.excludedUntil', { ...params, time })
  }
  return t(`accounts.components.rotation.reason.${state}`, params)
})

const barColor = (u) =>
  u >= props.rotation.switchAt ? 'bg-red-500' : u >= 70 ? 'bg-amber-500' : 'bg-green-500'
</script>
