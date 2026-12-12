import {setupAICreations} from './ai-creations';
import {PROMPT_SEARCH_THRESHOLD,matchesPromptSearch} from './ai-prompt-catalog';

export function setupPromptLibrary(root:HTMLElement) {
  const filters=[...root.querySelectorAll<HTMLButtonElement>('[data-prompt-filter]')];
  const prompts=[...root.querySelectorAll<HTMLElement>('[data-prompt-category]')];
  const searchToggle=root.querySelector<HTMLButtonElement>('[data-prompt-search-toggle]')!;
  const searchPanel=root.querySelector<HTMLElement>('[data-prompt-search-panel]')!;
  const search=root.querySelector<HTMLInputElement>('[data-prompt-search]')!;
  const empty=root.querySelector<HTMLElement>('[data-prompt-empty]')!;
  const aiGallery=setupAICreations(root);
  let category='all',query='';
  searchToggle.hidden=prompts.length<PROMPT_SEARCH_THRESHOLD;
  function writeLocation(replace=false){
    const url=new URL(location.href);
    url.searchParams.delete('tab');
    if(category!=='all')url.searchParams.set('use',category);else url.searchParams.delete('use');
    if(query)url.searchParams.set('q',query);else url.searchParams.delete('q');
    if(url.href!==location.href){
      history[replace?'replaceState':'pushState'](null,'',url);
      window.dispatchEvent(new Event('reverian:route'));
    }
  }
  function filter(id:string,write=false) {
    category=id;
    filters.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.promptFilter===id)));
    prompts.forEach(card=>{card.hidden=(id!=='all'&&card.dataset.promptCategory!==id)||!matchesPromptSearch([card.dataset.promptSearchText,card.querySelector('h3')?.textContent,card.querySelector('p')?.textContent].join(' '),query);});
    const visible=prompts.filter(card=>!card.hidden).length;
    root.querySelector<HTMLElement>('[data-prompt-count]')!.textContent=`${visible} 条提示词`;
    empty.hidden=visible>0;aiGallery.layout();
    if(write)writeLocation();
  }
  function setSearchOpen(open:boolean){searchPanel.hidden=!open;searchToggle.setAttribute('aria-expanded',String(open));}
  function restore() {
    const params=new URL(location.href).searchParams;
    const use=params.get('use');
    query=params.get('q')?.slice(0,100).trim()||'';search.value=query;
    searchToggle.hidden=prompts.length<PROMPT_SEARCH_THRESHOLD&&!query;
    setSearchOpen(Boolean(query));
    filter(filters.some(button=>button.dataset.promptFilter===use)?use!:'all');
    writeLocation(true);
  }
  filters.forEach(button=>button.addEventListener('click',()=>filter(button.dataset.promptFilter!,true)));
  searchToggle.addEventListener('click',()=>{setSearchOpen(searchPanel.hidden);if(!searchPanel.hidden)search.focus();});
  search.addEventListener('input',()=>{if(search.matches(':disabled'))return;query=search.value.slice(0,100).trim();filter(category);writeLocation(true);});
  root.querySelector('[data-prompt-search-clear]')!.addEventListener('click',()=>{query='';search.value='';filter(category);writeLocation(true);search.focus();});
  root.querySelector('[data-prompt-reset]')!.addEventListener('click',()=>{query='';search.value='';filter('all',true);});

  window.addEventListener('popstate',()=>{aiGallery.close();restore();});
  restore();
}
