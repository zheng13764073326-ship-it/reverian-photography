import {readFile,readdir,writeFile,mkdir,cp,copyFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {collect} from './collect.mjs';
import {renderPage,prefixPath} from './static.mjs';
import {get,htmlTree,locales,languageTags,walk} from './messages.mjs';
import {translate} from './translate.mjs';
import {inlineHomeFonts,subsets} from '../home-fonts.mjs';

function relevant(file,path){
  if(file.startsWith('i18n/'))return false;
  if(/lab|camera|guide|critique|watermark|observatory|afterglow|sunset|print-studio|ai-creations|ai-prompt/i.test(file))return path.startsWith('/lab');
  if(/tacit|quiz|footprint|report|surface-feedback/i.test(file))return path==='/about/';
  if(/memory-tree|selected-works/i.test(file))return path==='/memory-tree/';
  if(/essay/i.test(file))return path.startsWith('/essays/');
  if(/film|drift/i.test(file))return path==='/'||path.startsWith('/film/');
  if(/collections/i.test(file))return ['/above/','/wild/'].includes(path);
  return true;
}
async function writeHongKongFonts(dist){
  const resolveFont=createRequire(new URL('../../apps/web/package.json',import.meta.url)).resolve;
  const styles=[];
  for(const family of ['noto-serif-hk','noto-sans-hk']){
    const source=dirname(resolveFont('@fontsource-variable/'+family+'/wght.css'));
    const {version}=JSON.parse(await readFile(join(source,'package.json'),'utf8'));
    const folder=family+'-'+version;
    const dest=join(dist,'fonts','hk',folder);
    await mkdir(dest,{recursive:true});
    await cp(join(source,'files'),join(dest,'files'),{recursive:true});
    await copyFile(join(source,'LICENSE'),join(dest,'LICENSE'));
    const css=await readFile(join(source,'wght.css'),'utf8');
    styles.push(css.replaceAll('url(./files/','url(./'+folder+'/files/'));
  }
  return writeFontSheet(dist,styles.join('\n'));
}
async function writeFontSheet(dist,css){
  const filename=createHash('sha256').update(css).digest('hex').slice(0,16)+'.css';
  await writeFile(join(dist,'fonts','hk',filename),css);
  return '/fonts/hk/'+filename;
}

async function labFontSheet(dist,{serif,sans}){
  const titles=await subsets('@fontsource-variable/noto-serif-hk/wght.css',serif,'Noto Serif HK Variable','normal');
  const labels=await subsets('@fontsource-variable/noto-sans-hk/wght.css',sans,'Noto Sans HK Variable','normal');
  return writeFontSheet(dist,titles.css+labels.css);
}

// Both lab routes can open the grid without navigating. Deliver its translated
// glyphs together so individual Unicode ranges never swap mid-sentence.
async function addPromptFonts(dist){
  const lab=join(dist,'zh-hant','lab');
  const prompts=join(lab,'ai-prompts','index.html');
  const html=await readFile(prompts,'utf8');
  const textOf=node=>node.nodeName==='#text'?node.value:(node.childNodes||[]).map(textOf).join('');
  const grid={serif:'',sans:''},drawer={serif:'',sans:''};
  const serifClasses=['tools-title','camera-actions','tool-detail','lab-prompt-copy'];
  const sansClasses=['skip-link','brand','footer-copyright','lab-subtitle','lab-filter-toolbar',
    'lab-prompt-search-panel','lab-prompt-empty','tools-topics'];
  walk(htmlTree(html),node=>{
    if(!node.tagName)return;
    const id=get(node,'id');
    const classes=(get(node,'class')||'').split(' ');
    if(['main-nav','lab-page-title','lab-prompt-grid'].includes(id)||classes.some(c=>serifClasses.includes(c))){
      grid.serif+=textOf(node);
    }
    if(classes.includes('tool-copy')){
      for(const child of node.childNodes){
        if(child.tagName==='h2')grid.serif+=textOf(child);
        if(child.tagName==='p')grid.sans+=textOf(child);
      }
    }
    if(get(node,'data-language-menu')!==undefined||get(node,'data-lab-count')!==undefined||classes.some(c=>sansClasses.includes(c))){
      grid.sans+=textOf(node);
    }
    if(get(node,'data-prompt-search')!==undefined)grid.sans+=get(node,'placeholder')||'';
    if(get(node,'data-prompt-text')!==undefined)drawer.serif+=textOf(node);
    if(classes.includes('lab-prompt-meta')||classes.includes('lab-prompt-close'))drawer.sans+=textOf(node);
  });
  // The JS-only drawer can load in the background. Avoid downloading its
  // shared characters twice or delaying the first view for the prompt text.
  for(const face of ['serif','sans']){
    const used=new Set(grid[face]);
    drawer[face]=[...new Set(drawer[face])].filter(c=>!used.has(c)).join('');
  }
  const gridSheet=await labFontSheet(dist,grid);
  const drawerSheet=await labFontSheet(dist,drawer);
  const links=`<link rel="stylesheet" href="${gridSheet}"><link rel="stylesheet" href="${drawerSheet}" media="print" onload="this.onload=null;this.media='all'">`;
  const insert=source=>source.replace('</head>',links+'</head>');
  const landing=join(lab,'index.html');
  await writeFile(prompts,insert(html));
  await writeFile(landing,insert(await readFile(landing,'utf8')));
}
export async function buildLanguages(dist){
  const corpus=await collect(dist);
  const hantFonts=await writeHongKongFonts(dist);
  const manifest=new Set(Object.keys(corpus.pages));
  const sourceMap=await readFile(join(dist,'sitemap.xml'),'utf8');
  const seoPaths=[...sourceMap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]));
  const src=await readFile(join(dist,'index.html'),'utf8');
  const site=new URL(src.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)[1]).origin;
  const missing=new Set();
  const packsDir=join(dist,'i18n','packs');await mkdir(packsDir,{recursive:true});
  const saved=new Set();
  async function pack(keys,l){
    const dict=Object.fromEntries([...new Set(keys)].sort().map(s=>[s,translate(s,l,missing)]).filter(([source,target])=>source!==target));
    const content='Object.assign(window.reverianMessages ||= Object.create(null),'+JSON.stringify(dict).replaceAll('<','\\u003c')+');';
    const hash=createHash('sha256').update(content).digest('hex').slice(0,16);
    const name=l+'-'+hash+'.js';
    if(!saved.has(name)){await writeFile(join(packsDir,name),content);saved.add(name)}
    return '/i18n/packs/'+name;
  }
  for(const path of manifest){
    const end=path.endsWith('/')?path.slice(1)+'index.html':path.slice(1);
    const original=await readFile(join(dist,end),'utf8');
    for(const locale of locales){
      const packs=[];
      if(locale!=='zh'){
        const shared=[],specific=[];
        for(const [file,keys] of Object.entries(corpus.dynamic)){
          if(!relevant(file,path))continue;
          (relevant(file,'/__common/')?shared:specific).push(...keys);
        }
        packs.push(await pack(shared,locale));
        packs.push(await pack([...specific,...corpus.pages[path]],locale));
      }
      const output=join(dist,locale==='zh'?'':locale,end);
      await mkdir(dirname(output),{recursive:true});
      const html=renderPage(original,{locale,path,manifest,site,missing,packs,hantFonts});
      await writeFile(output,path==='/'?await inlineHomeFonts(html,locale):html);
    }
  }
  if(manifest.has('/lab/ai-prompts/'))await addPromptFonts(dist);
  const urls=seoPaths.filter(u=>manifest.has(u.pathname));
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const entries=urls.flatMap(u=>locales.map(l=>{
    const addr=tag=>escape(new URL(prefixPath(u.pathname,tag),site).href);
    return '<url><loc>'+addr(l)+'</loc>'+[...locales,'x-default'].map(k=>'<xhtml:link rel="alternate" hreflang="'+(languageTags[k]||k)+'" href="'+addr(k==='x-default'?'zh':k)+'"/>').join('')+'</url>';
  }));
  await writeFile(join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'+entries.join('')+'</urlset>');
  const redirectsFile=join(dist,'_redirects');const redirects=await readFile(redirectsFile,'utf8');
  const aliases=redirects.split(/\r?\n/).filter(line=>/^\/(?:works|street|journal|lab)\b/.test(line));
  await writeFile(redirectsFile,redirects+'\n'+['zh-hant','en'].flatMap(l=>aliases.map(line=>line.replace(/(^|\s)\//g,'$1/'+l+'/'))).join('\n')+'\n');
  if(missing.size)throw Error('English translations needed for '+missing.size+' source strings: '+[...missing].slice(0,8).join(' / '));
  console.log('International editions:',manifest.size,'pages in each language;',entries.length,'sitemap entries.');
}
