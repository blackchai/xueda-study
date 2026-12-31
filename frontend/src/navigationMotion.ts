import type { Directive } from 'vue'

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

// Animate reused panels without remounting forms or interrupting keyboard focus.
const transitions = new WeakMap<HTMLElement, Animation>()
function reveal(element: HTMLElement) {
  transitions.get(element)?.cancel()
  if (reduced.matches || !element.animate) return
  const animation = element.animate(
    [{ opacity: 0.55, translate: '0 6px' }, { opacity: 1, translate: '0 0' }],
    { duration: 210, easing: 'ease-out' },
  )
  transitions.set(element, animation)
}

export const switchPanel: Directive<HTMLElement> = {
  mounted: reveal,
  updated(element, { value, oldValue }) {
    if (value !== oldValue) reveal(element)
  },
  beforeUnmount(element) {
    transitions.get(element)?.cancel()
  },
}

// Keep the short click feedback visible even when navigation removes its source.
export function navigationFeedback(event: MouseEvent) {
  if (reduced.matches || !event.detail || !(event.target instanceof Element)) return
  const control = event.target.closest(
    'a[href],button,[role="tab"],[role="menuitem"],.el-radio-button,.el-pager li,.el-calendar-day,.el-select-dropdown__item,.el-dialog__close,.el-drawer__close',
  )
  if (!control || control.closest(':disabled,.is-disabled,.is-loading,[aria-disabled="true"],.page-refresh')) return
  const pulse = document.createElement('span')
  pulse.className = 'navigation-pulse'
  pulse.setAttribute('aria-hidden', 'true')
  pulse.style.left = event.clientX + 'px'
  pulse.style.top = event.clientY + 'px'
  document.body.append(pulse)
  window.setTimeout(() => pulse.remove(), 350)
}
