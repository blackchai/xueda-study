<script setup lang="ts">
import { Refresh } from '@element-plus/icons-vue'
import { RouterView } from 'vue-router'

function refreshPage(): void {
  window.location.reload()
}
</script>

<template>
  <RouterView />
  <button class="page-refresh" type="button" title="刷新整个页面" aria-label="刷新整个页面" @click="refreshPage">
    <Refresh aria-hidden="true" />
  </button>
</template>

<style scoped>
.page-refresh {
  position: fixed;
  z-index: 40;
  right: max(24px, env(safe-area-inset-right));
  bottom: max(24px, env(safe-area-inset-bottom));
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 1px solid #ffffff75;
  border-radius: 50%;
  background: var(--primary);
  color: white;
  box-shadow: 0 5px 16px #33358b42;
  cursor: pointer;
}
.page-refresh svg { width: 24px; height: 24px; transition: transform 220ms ease; }
.page-refresh:hover { background: #4849c5; }
.page-refresh:hover svg { transform: rotate(45deg); }
.page-refresh:active svg { transform: rotate(120deg); }
.page-refresh:focus-visible { outline: 3px solid #3839ab; outline-offset: 3px; }
@media (max-width: 819px) {
  .page-refresh {
    right: max(16px, env(safe-area-inset-right));
    bottom: calc(max(10px, env(safe-area-inset-bottom)) + 76px);
    width: 44px;
    height: 44px;
  }
}
</style>
