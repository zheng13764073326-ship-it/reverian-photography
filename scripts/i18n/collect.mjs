import {readFile,readdir,writeFile} from 'node:fs/promises';
import {join,extname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {get,han,keysFromScript,visitMessages,htmlTree} from './messages.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
export async function files(dir) {
  const entries=await readdir(dir,{withFileTypes:true});
  const result=[];
  for(const entry of entries){
    if(entry.name.startsWith('.'))continue;
    const file=join(dir,entry.name);
    if(entry.isDirectory())result.push(...await files(file));else result.push(file);
  }
  return result;
}
function strings(value,add){
  if(typeof value==='string')add(value);
  else if(value&&typeof value==='object')Object.values(value).forEach(v=>strings(v,add));
}
export function scriptMessages(node,add) {
  const source=node.childNodes?.[0]?.value||'';
  if(!han.test(source)&&!source.includes('\\u'))return;
  if(get(node,'type')==='application/json'){strings(JSON.parse(source),add);return}
  keysFromScript(source).forEach(add);
}
export async function collect(dist=join(root,'apps/web/dist')){
  const pages={},dynamic={},all=new Set();
  const add=(set,raw)=>{
    const s=raw.trim();if(s&&han.test(s)){
      if(s.includes('\n')){s.split(/\n+/).forEach(v=>add(set,v));}
      else{set.add(s);all.add(s)}
    }
    return raw;
  };
  for(const file of await files(dist)){
    if(!file.endsWith('.html'))continue;
    const path='/'+relative(dist,file).replaceAll('\\','/').replace(/index\.html$/,'');
    if(/^\/(?:en|zh-hant)\//.test(path))continue;
    const source=await readFile(file,'utf8');
    const set=new Set();
    visitMessages(htmlTree(source),v=>add(set,v),{script:node=>scriptMessages(node,s=>add(set,s))});
    pages[path]=[...set];
  }
  const src=join(root,'apps/web/src');
  for(const file of await files(src)){
    const ext=extname(file);
    if(!['.ts','.js','.json','.astro'].includes(ext))continue;
    const source=await readFile(file,'utf8');
    const name=relative(src,file).replaceAll('\\','/');
    if(name.startsWith('i18n/'))continue;
    const set=new Set();
    if(ext==='.json')strings(JSON.parse(source),v=>add(set,v));
    else if(ext==='.astro')for(const match of source.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/gi))keysFromScript(match[1]).forEach(v=>add(set,v));
    else keysFromScript(source).forEach(v=>add(set,v));
    if(set.size)dynamic[name]=[...set];
  }
  return {all:[...all],pages,dynamic};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const data=await collect();await writeFile(process.argv[2],JSON.stringify(data));
  console.log(Object.keys(data.pages).length,'routes;',data.all.length,'distinct strings;',data.all.join('').length,'characters');
}
