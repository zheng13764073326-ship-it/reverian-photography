import {readFile,readdir,writeFile,mkdir,cp,copyFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {collect} from './collect.mjs';
import {renderPage,prefixPath} from './static.mjs';
import {locales,languageTags} from './messages.mjs';
import {translate} from './translate.mjs';
import {inlineHomeFonts} from '../home-fonts.mjs';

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
  const css=styles.join('\n');
  const filename=createHash('sha256').update(css).digest('hex').slice(0,16)+'.css';
  await writeFile(join(dist,'fonts','hk',filename),css);
  return '/fonts/hk/'+filename;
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
