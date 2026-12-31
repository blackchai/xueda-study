<script setup lang="ts">
withDefaults(defineProps<{ title: string; description: string; symbol?: string }>(), { symbol: '✦' })
</script>

<template>
  <div class="empty-state" role="status">
    <svg class="empty-notebook" viewBox="0 0 120 84" aria-hidden="true">
      <ellipse cx="60" cy="75" rx="41" ry="5" fill="#e9e9fa"/>
      <g class="notebook">
        <rect x="33" y="13" width="54" height="60" rx="7" fill="#9289ed"/>
        <rect x="29" y="9" width="54" height="60" rx="7" fill="#f6f6ff" stroke="#7770de" stroke-width="2"/>
        <path d="M26 22h8m-8 11h8m-8 11h8m-8 11h8" stroke="#7770de" stroke-width="4" stroke-linecap="round"/>
        <path d="M45 29h23M45 39h17M45 49h11" stroke="#c2bdfa" stroke-width="4" stroke-linecap="round"/>
        <circle cx="82" cy="54" r="17" fill="#655edc" stroke="white" stroke-width="3"/>
        <text x="82" y="60" text-anchor="middle" font-size="19" fill="white">{{ symbol }}</text>
      </g>
      <path fill="#f4b257" d="M99 9l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/>
      <circle cx="13" cy="49" r="3" fill="#60c4c4"/>
    </svg>
    <strong>{{ title }}</strong>
    <p>{{ description }}</p>
    <slot />
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  min-height: 230px;
  align-items: center;
  justify-content: center;
  padding: 32px;
  color: var(--text-secondary);
  text-align: center;
  flex-direction: column;
}

.empty-notebook { width: 106px; margin-bottom: 10px; }
@media (prefers-reduced-motion: no-preference) {
  .notebook { animation: bob 3s ease-in-out infinite alternate; }
}
@keyframes bob { to { translate: 0 -5px; } }

.empty-state strong { color: var(--text-strong); font-size: 16px; }
.empty-state p { max-width: 330px; margin: 7px 0 16px; font-size: 13px; line-height: 1.7; }
</style>

