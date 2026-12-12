import {languagePrefix,sourcePath} from './locale-route.ts';
import {AI_PROMPTS_PATH} from './ai-prompt-catalog.ts';

// Only old bookmarks and shared reports still use the former tool directory.
export function legacyLabUrl(url:URL):URL | undefined {
  if(sourcePath(url.pathname)!=='/lab/')return;
  const target=new URL(url);
  const tab=url.searchParams.get('tab');
  const camera=url.searchParams.has('guide') || url.hash.startsWith('#guide-') || url.hash==='#finder';
  const path=tab==='ai'?AI_PROMPTS_PATH:tab==='sunset'||tab==='critique'?'/lab/'+tab+'/':camera?'/lab/guides/camera/':'/';
  target.pathname=languagePrefix(url.pathname)+path;
  target.hash=path==='/'?'tools':camera && url.hash==='#finder'?'finder':'';
  target.searchParams.delete('tab');
  target.searchParams.delete('guide');
  return target;
}
