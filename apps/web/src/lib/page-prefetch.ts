type NetworkInfo = {saveData?: boolean; effectiveType?: string; downlink?: number; rtt?: number};

export function spareBandwidth() {
  const connection = (navigator as Navigator & {connection?: NetworkInfo}).connection;
  return !document.hidden && navigator.onLine && !connection?.saveData
    && (!connection?.effectiveType || connection.effectiveType === '4g')
    && (connection?.downlink === undefined || connection.downlink >= 2)
    && (connection?.rtt === undefined || connection.rtt < 350);
}

// Warm at most two documents on deliberate hover or keyboard focus.
// Native links stay responsible for navigation, history and touch.
export function enablePagePrefetch() {
  if (!document.createElement('link').relList.supports('prefetch')) return;
  const requested = new Set<string>();
  let candidate: HTMLAnchorElement | null = null;
  let timer = 0;
  function cancel() {
    clearTimeout(timer);
    candidate = null;
  }
  function schedule(event: FocusEvent | PointerEvent) {
    if (event instanceof PointerEvent && event.pointerType !== 'mouse') return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    if (link === candidate) return;
    cancel();
    if (!(link instanceof HTMLAnchorElement) || !spareBandwidth() || requested.size >= 2 || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.search || !url.pathname.endsWith('/') || url.pathname.startsWith('/api/') || url.pathname === location.pathname || requested.has(url.pathname)) return;
    candidate = link;
    timer = window.setTimeout(() => {
      if (!spareBandwidth() || (!link.matches(':hover') && link !== document.activeElement)) return;
      const hint = document.createElement('link');
      hint.rel = 'prefetch';
      hint.href = url.pathname;
      hint.as = 'document';
      requested.add(url.pathname);
      document.head.append(hint);
    }, 100);
  }
  document.addEventListener('pointerover', schedule, {passive:true});
  document.addEventListener('focusin', schedule);
  window.addEventListener('pagehide', cancel);
}
