<template>
  <svg class="streak-flame" viewBox="0 0 32 36" aria-hidden="true">
    <path fill="#ff803e" d="M16 34C2 34-2 19 8 11c-.5 4 1 6 2 6 5-5 7-10 4-16 10 5 11 14 10 16 2-1 3-4 3-5 9 12 1 22-11 22Z"/>
    <path fill="#ffda72" d="M16 33c-7 0-9-7-5-12 0 2 1 3 2 3 4-4 4-7 4-10 10 12 5 19-1 19Z"/>
  </svg>
</template>
<style scoped>
.streak-flame { width: 24px; height: 27px; transform-origin: center bottom; }
@media (prefers-reduced-motion: no-preference) {
  .streak-flame { animation: flicker 3.6s ease-in-out infinite; }
}
@keyframes flicker {
  0%, 24%, 100% { transform: none; }
  10% { transform: translateY(-3px) rotate(5deg) scale(.96,1.06); }
  17% { transform: scale(1.06,.94); }
}
</style>
