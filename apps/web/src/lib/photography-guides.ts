// Old bookmarks opened a drawer or scrolled to a now-retired card.
export function guideLandingUrl(url:URL):URL | undefined {
  if(url.pathname!=='/lab/')return;
  const next=new URL(url);
  next.searchParams.delete('guide');
  if(/^#(?:guide-card-(?:lens|focal-length|exposure)|guide-reading-path|guide-catalog)$/.test(next.hash)){
    next.hash='';
  }
  if(next.href!==url.href)return next;
}
