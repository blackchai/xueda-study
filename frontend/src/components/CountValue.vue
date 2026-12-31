<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ value: number; format?: (n: number) => string }>()
const current = ref(0)
const formatValue = (n: number) => props.format?.(n) ?? String(n)

watch(() => props.value, (target, _, cleanup) => {
  const start = current.value
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (motion.matches || start === target) {
    current.value = target
    return
  }
  const precision = Number.isInteger(target) && Number.isInteger(start) ? 1 : 10
  const begin = performance.now()
  let frame: number
  function tick(time: number) {
    const t = Math.min(1, Math.max(0, (time - begin) / 620))
    const next = start + (target - start) * (1 - (1 - t) ** 3)
    current.value = t === 1 || motion.matches ? target : Math.round(next * precision) / precision
    if (t < 1 && !motion.matches) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  cleanup(() => cancelAnimationFrame(frame))
}, { immediate: true })
</script>

<template>
  <span class="count-value" role="img" :aria-label="formatValue(value)">
    <span aria-hidden="true" :key="value">{{ formatValue(current) }}</span>
  </span>
</template>

<style scoped>
.count-value { display: inline-flex; overflow: hidden; vertical-align: bottom; font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: no-preference) {
  .count-value > span { animation: roll-in 420ms ease-out; }
}
@keyframes roll-in { from { translate: 0 65%; opacity: 0; } }
</style>
