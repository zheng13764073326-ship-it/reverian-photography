type NetworkInfo = {saveData?: boolean; effectiveType?: string; downlink?: number; rtt?: number};

function getConnection(): NetworkInfo | undefined {
  return (navigator as Navigator & {connection?: NetworkInfo}).connection;
}

export function isDataSaver(): boolean {
  const connection = getConnection();
  return !navigator.onLine || Boolean(connection?.saveData) || matchMedia('(prefers-reduced-data: reduce)').matches;
}

export function isConstrainedNetwork(): boolean {
  if (isDataSaver()) return true;
  const connection = getConnection();
  if (!connection) return false;
  return /^(slow-)?2g$/.test(connection.effectiveType || '')
    || connection.effectiveType === '3g'
    || (connection.downlink !== undefined && connection.downlink < 2)
    || (connection.rtt !== undefined && connection.rtt >= 350);
}

export function spareBandwidth() {
  const connection = getConnection();
  return !document.hidden && navigator.onLine && !connection?.saveData
    && (!connection?.effectiveType || connection.effectiveType === '4g')
    && (connection?.downlink === undefined || connection.downlink >= 2)
    && (connection?.rtt === undefined || connection.rtt < 350);
}

function prefetchTarget(link: HTMLAnchorElement | null): string | null {
  if (!(link instanceof HTMLAnchorElement)) return null;
  if (link.hasAttribute('download') || link.hasAttribute('data-lightbox')) return null;
  if (link.target && link.target !== '_self') return null;
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return null;
  }
  if (
    url.origin !== location.origin ||
    url.search ||
    !url.pathname.endsWith('/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/audio/') ||
    url.pathname === location.pathname
  ) {
    return null;
  }
  return url.pathname;
}

// Warm documents on press (desktop & touch) and deliberate hover/focus.
// Native links stay responsible for navigation, history and touch.
export function enablePagePrefetch() {
  const supportsLinkPrefetch = document.createElement('link').relList.supports('prefetch');
  const requested = new Set<string>();
  const maxHoverPrefetches = 8;
  let candidate: HTMLAnchorElement | null = null;
  let timer = 0;

  function warm(pathname: string, immediate: boolean) {
    if (requested.has(pathname) || document.hidden || isDataSaver()) return;
    if (!immediate && requested.size >= maxHoverPrefetches) return;
    requested.add(pathname);
    if (supportsLinkPrefetch) {
      const hint = document.createElement('link');
      hint.rel = 'prefetch';
      hint.href = pathname;
      hint.as = 'document';
      document.head.append(hint);
    }
    // Also issue a low-priority fetch when link prefetch is unsupported (e.g. Safari/iOS)
    // or when a Service Worker controls the page so the HTML enters the SW cache.
    if (!supportsLinkPrefetch || navigator.serviceWorker?.controller) {
      void fetch(pathname, {
        credentials: 'same-origin',
        headers: {Accept: 'text/html'},
        priority: immediate ? 'high' : 'low',
      } as RequestInit).catch(() => {
        requested.delete(pathname);
      });
    }
  }

  function cancel() {
    clearTimeout(timer);
    candidate = null;
  }

  function scheduleHover(event: FocusEvent | PointerEvent) {
    if (event instanceof PointerEvent && event.pointerType !== 'mouse') return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    if (link === candidate) return;
    cancel();
    if (isDataSaver()) return;
    const connection = getConnection();
    if (/^(slow-)?2g$/.test(connection?.effectiveType || '')) return;
    const pathname = prefetchTarget(link);
    if (!pathname || requested.has(pathname)) return;
    candidate = link;
    timer = window.setTimeout(() => {
      if (!link || (!link.matches(':hover') && link !== document.activeElement)) return;
      warm(pathname, false);
    }, 65);
  }

  // Head-start HTML fetch on press (80-150ms before click completes), works on touch & weak networks.
  function onPress(event: PointerEvent | TouchEvent) {
    if (event instanceof PointerEvent && event.button !== 0) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
    const pathname = prefetchTarget(link);
    if (pathname) warm(pathname, true);
  }

  document.addEventListener('pointerover', scheduleHover, {passive: true});
  document.addEventListener('focusin', scheduleHover);
  document.addEventListener('pointerdown', onPress, {passive: true});
  document.addEventListener('touchstart', onPress, {passive: true});
  window.addEventListener('pagehide', cancel);

  // Progressive enhancement: browser-native Speculation Rules prefetch on moderate eagerness.
  const ScriptCtor = HTMLScriptElement as typeof HTMLScriptElement & {supports?: (type: string) => boolean};
  if (typeof ScriptCtor.supports === 'function' && ScriptCtor.supports('speculationrules') && !isDataSaver()) {
    const rule = document.createElement('script');
    rule.type = 'speculationrules';
    rule.textContent = JSON.stringify({
      prefetch: [{
        where: {
          and: [
            {href_matches: '/*/'},
            {not: {href_matches: '/api/*'}},
            {not: {href_matches: '/audio/*'}},
            {not: {selector_matches: '[download], [data-lightbox], [target="_blank"]'}},
          ],
        },
        eagerness: 'moderate',
      }],
    });
    document.head.append(rule);
  }
}
