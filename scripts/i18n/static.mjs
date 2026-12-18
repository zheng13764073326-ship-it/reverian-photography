import {parseFragment,serialize} from 'parse5';
import {get,set,walk,visitMessages,languageTags,locales,htmlTree} from './messages.mjs';
import {translate} from './translate.mjs';
const byTag=(root,tag)=>{let result;walk(root,n=>{if(!result&&n.tagName===tag)result=n});return result};
const classHas=(n,c)=>(get(n,'class')||'').split(' ').includes(c);
const flatten=node=>node.nodeName==='#text'?node.value:(node.childNodes||[]).map(flatten).join('');
const writeText=(node,value)=>{node.childNodes=[{nodeName:'#text',value,parentNode:node}]};
const attach=(node,html)=>{for(const child of parseFragment(html).childNodes){child.parentNode=node;node.childNodes.push(child)}};
export function prefixPath(path,locale){return (locale==='zh'?'':'/'+locale)+path}
export function localHref(href,locale,manifest,site){
  if(!href||href.startsWith('#')||href.startsWith('?')||(!href.startsWith('/')&&!href.startsWith(site+'/')))return href;
  let url;try{url=new URL(href,site)}catch{return href}
  if(url.origin!==site||!manifest.has(url.pathname))return href;
  return prefixPath(url.pathname,locale)+url.search+url.hash;
}
export function renderPage(source,{locale,path,manifest,site,missing,packs=[],hantFonts}){
  const doc=htmlTree(source);
  const head=byTag(doc,'head');
  if(!head)return source;
  const html=byTag(doc,'html');
  const tr=s=>translate(s,locale,missing);
  const tag=languageTags[locale];
  set(html,'lang',locale==='zh-hant'?'zh-Hant-HK':tag);
  if(locale==='zh-hant'&&hantFonts){
    const link='<link rel="stylesheet" href="'+hantFonts+'">';
    // The homepage carries its opening glyphs in the HTML. Its complete HK
    // character catalog can start in parallel without holding up the first paint.
    if (path.startsWith('/albums/') && source.includes('id="album-image-loader"')) {
      attach(head,'<template data-album-fonts>'+link+'</template><noscript>'+link+'</noscript>');
    } else attach(head,path==='/'?link.replace('<link ',`<link media="print" onload="this.onload=null;this.media='all'" `)+'<noscript>'+link+'</noscript>':link);
  }
  let titleBlock,dualTitle,menu;
  walk(doc,n=>{if(classHas(n,'album-title-block'))titleBlock=n;if(get(n,'data-language-menu')!==undefined)menu=n});
  if(titleBlock){
    const main=byTag(titleBlock,'h1'),city=main.childNodes?.find(n=>classHas(n,'album-city'));
    const split=main.childNodes?.find(n=>classHas(n,'album-subtitle'));
    const chinese=city&&split?flatten(city)+' · '+flatten(split):flatten(main);
    const prior=titleBlock.childNodes.find(n=>classHas(n,'album-english'));
    const priorEnglish=prior&&!/[\u3400-\u9fff]/.test(flatten(prior))?flatten(prior):'';
    dualTitle={main,chinese,prior,priorEnglish};
  }
  visitMessages(doc,tr,{script:n=>{
    if(get(n,'type')!=='application/json'||get(n,'id')!=='photos')return;
    const photos=JSON.parse(n.childNodes[0].value);
    for(const p of photos){
      for(const field of ['title','city','album','alt','note'])if(typeof p[field]==='string')p[field]=tr(p[field]);
      if(p.url)p.url=localHref(p.url,locale,manifest,site);
    }
    n.childNodes[0].value=JSON.stringify(photos).replaceAll('<','\\u003c');
  },url:(value,n,name)=>{
    if(n.tagName==='a'||(name!=='href'&&n.tagName!=='link'))return localHref(value,locale,manifest,site);
    return value;
  }});
  if(locale!=='zh')walk(doc,node=>{
    if(node.tagName!=='template'||get(node,'data-prompt-template')===undefined)return;
    const lines=[];
    walk(node.content,child=>{if(child.tagName==='section'){const label=byTag(child,'h3'),body=byTag(child,'p');if(label&&body)lines.push(flatten(label)+(locale==='en'?': ':'：')+flatten(body));}});
    if(lines.length)set(node,'data-prompt',lines.join('\n'));
  });
  if(dualTitle){
    const {chinese,prior,priorEnglish}=dualTitle;
    const english=priorEnglish||translate(chinese,'en',missing);
    let second=priorEnglish&&prior;
    if(!second){second=parseFragment('<p class="album-english"></p>').childNodes[0];second.parentNode=titleBlock;titleBlock.childNodes.splice(titleBlock.childNodes.indexOf(dualTitle.main)+1,0,second)}
    for(const attr of titleBlock.attrs.filter(a=>a.name.startsWith('data-astro-cid-')))set(second,attr.name,attr.value);
    set(second,'lang',locale==='en'?'zh-Hans':'en');
    set(second,'translate','no');
    writeText(second,locale==='en'?chinese:english);
  }
  const canonicalPath=path==='/lab/print-studio/editor/'?'/lab/print-studio/':path;
  const canonical=new URL(prefixPath(canonicalPath,locale),site).href;
  walk(head,n=>{
    if(n.tagName==='link'&&get(n,'rel')==='canonical')set(n,'href',canonical);
    if(get(n,'property')==='og:url')set(n,'content',canonical);
    if(get(n,'name')==='description'&&!get(n,'content')?.trim())set(n,'content',flatten(byTag(head,'title')));
  });
  if(!byTag(head,'title'))throw Error('Missing title '+path);
  if(!head.childNodes.some(n=>get(n,'name')==='description')){
    const meta=parseFragment('<meta name="description">').childNodes[0];
    set(meta,'content',flatten(byTag(head,'title')));meta.parentNode=head;head.childNodes.push(meta);
  }
  if(path==='/404.html'&&!head.childNodes.some(n=>get(n,'name')==='robots'))attach(head,'<meta name="robots" content="noindex">');
  for(const l of [...locales,'x-default']){
    const link=parseFragment('<link rel="alternate">').childNodes[0];
    set(link,'hreflang',languageTags[l]||l);
    set(link,'href',new URL(prefixPath(canonicalPath,l==='x-default'?'zh':l),site).href);
    link.parentNode=head;head.childNodes.push(link);
  }
  attach(head,'<meta property="og:locale" content="'+({zh:'zh_CN','zh-hant':'zh_HK',en:'en_US'})[locale]+'">');
  if(menu){
    const names={zh:['简中','选择语言'],'zh-hant':['繁中','選擇語言'],en:['EN','Choose language']};
    const summary=byTag(menu,'summary');set(summary,'aria-label',names[locale][1]);set(summary,'title',names[locale][1]);
    walk(menu,n=>{
      if(get(n,'data-language-short')!==undefined)writeText(n,names[locale][0]);
      const code=get(n,'data-language');if(!code)return;
      const target=locales.find(l=>languageTags[l]===code);
      set(n,'href',prefixPath(path,target));
      n.attrs=n.attrs.filter(a=>a.name!=='aria-current');
      if(target===locale)set(n,'aria-current','true');
    });
  }
  if(locale!=='zh'){
    for(const url of packs)attach(head,'<script defer src="'+url+'"></script>');
    attach(head,'<script defer src="/i18n/display.js"></script>');
  }
  return serialize(doc);
}
