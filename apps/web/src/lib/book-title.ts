const easing = 'cubic-bezier(.2,.75,.2,1)';

// Work from the rendered translation so repeated words, punctuation and spaces stay intact.
export function revealBookTitle(element: HTMLElement, delay = 0) {
  const text = element.textContent || '';
  if (!text || !element.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const english = document.documentElement.lang.startsWith('en');
  const parts = english ? text.match(/\S+|\s+/gu) || [] : Array.from(text);
  const range = document.createRange();
  range.selectNodeContents(element);
  const multiline = [...range.getClientRects()].some(rect => rect.top > element.getBoundingClientRect().top + parseFloat(getComputedStyle(element).fontSize));
  if (multiline || parts.length > (english ? 13 : 12)) {
    element.animate([{opacity:0},{opacity:1}], {duration:310,delay,easing,fill:'backwards'});
    return;
  }
  const visual = document.createElement('span');
  visual.setAttribute('aria-hidden','true');
  const spoken = document.createElement('span');
  spoken.className = 'book-title-spoken';
  spoken.textContent = text;
  let index = 0;
  for (const part of parts) {
    if (!part.trim()) { visual.append(part); continue; }
    const unit = document.createElement('span');
    unit.style.display = 'inline-block';
    unit.textContent = part;
    visual.append(unit);
    unit.animate([{opacity:0,transform:'translateY(.36em)',clipPath:'inset(0 0 65%)'},
      {opacity:1,transform:'none',clipPath:'inset(0)'}],
      {duration:340,delay:delay + index++ * 34,easing,fill:'backwards'});
  }
  element.replaceChildren(spoken, visual);
  // Restore ordinary selectable, wrapping text as soon as the reveal ends.
  Promise.allSettled(visual.getAnimations({subtree:true}).map(animation => animation.finished)).then(() => {
    if (visual.parentNode === element) element.textContent = text;
  });
}
