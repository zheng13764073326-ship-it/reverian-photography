import {currentPath,sourcePath,languagePrefix} from './locale-route.ts';
type Visit = Pick<NavigationHistoryEntry, 'index' | 'key' | 'url'>;
type AlbumNavigation = {currentEntry: Visit | null; entries(): Visit[]};

// Walk only the current run of albums. An in-page anchor or a second volume
// must not turn the return link into a jump to the preceding photo.
export function archiveSource(entries: Visit[], index: number, origin: string) {
  for (let i = index - 1; i >= 0; i--) {
    const entry = entries[i];
    if (!entry?.url) break;
    const url = new URL(entry.url);
    const here = entries[index]?.url;
    if(here && languagePrefix(url.pathname)!==languagePrefix(new URL(here).pathname)) break;
    const path=sourcePath(url.pathname);
    if (url.origin !== origin) break;
    if (path === '/' || path === '/albums/') {
      return {key: entry.key, home: path === '/'};
    }
    if (!path.startsWith('/albums/')) break;
  }
}

export function setupAlbumReturn() {
  const links = document.querySelectorAll<HTMLAnchorElement>('[data-archive-return]');
  if (!links.length) return;
  const nav = (window as Window & {navigation?: AlbumNavigation}).navigation;
  const source = nav?.currentEntry && archiveSource(nav.entries(), nav.currentEntry.index, location.origin);
  const referrer = document.referrer ? new URL(document.referrer) : null;
  const from = referrer?.origin === location.origin ? sourcePath(referrer.pathname) : '';
  // The shelf already saves its position for browsers without history entries.
  let shelf = false;
  try {
    shelf = JSON.parse(sessionStorage.getItem('photobook:'+currentPath('/')) || 'null')?.opening === true;
  } catch { /* Storage can be disabled. Keep the normal destination usable. */ }
  const home = source?.home ?? (from === '/' || (shelf && /^\/albums\/.+/.test(from)));

  for (const link of links) {
    if (home) {
      link.href = currentPath(shelf ? '/#albums' : '/');
      link.querySelector('[data-return-label]')!.textContent = '首页';
    }
    if (!source || !nav) continue;
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      // Re-read the index because opening #album-sequence adds a history entry.
      const target = nav.entries().find(entry => entry.key === source.key);
      if (!target || !nav.currentEntry || target.index >= nav.currentEntry.index) return;
      event.preventDefault();
      history.go(target.index - nav.currentEntry.index);
    });
  }
}
