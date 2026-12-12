import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import subsetFont from 'subset-font';
import {get,htmlTree,walk} from './i18n/messages.mjs';

const resolveFont=createRequire(new URL('../apps/web/package.json',import.meta.url)).resolve;
const faceLists=new Map();
const textOf=node=>node.nodeName==='#text'?node.value:(node.childNodes||[]).map(textOf).join('');
const hasClass=(node,cls)=>(get(node,'class')||'').split(' ').includes(cls);

function coverText(html){
  const copy={normal:'',italic:'',serif:'',sans:''};
  walk(htmlTree(html),node=>{
    if(!node.tagName)return;
    const parent=node.parentNode;
    const value=()=>textOf(node).trim();
    if(hasClass(parent,'aperture-signature'))copy[node.tagName==='p'?'normal':'sans']+=value();
    else if(hasClass(node,'cover-note-zh'))copy.serif+=value();
    else if(hasClass(node,'cover-note-en') || (node.tagName==='h1' && hasClass(parent,'cover-title-focus')))copy.italic+=value();
    else if(hasClass(parent,'home-identity') && ['h1','p'].includes(node.tagName))copy.normal+=value();
    else if(hasClass(node,'cover-eyebrow') || hasClass(node,'cover-browse') || get(node,'data-language-short')!==undefined)copy.sans+=value();
    else if((node.tagName==='a' && get(parent,'id')==='main-nav') ||
      (node.tagName==='summary' && hasClass(parent,'portfolio-nav')))copy.normal+=value();
  });
  return copy;
}

// Fontsource distributes large scripts as separate WOFF2 files. Follow their
// unicode ranges to take each glyph from the original face for this edition.
async function fontFaces(sheet){
  if(!faceLists.has(sheet)){
    const path=resolveFont(sheet);
    const contents=await readFile(path,'utf8');
    const faces=Array.from(contents.matchAll(/@font-face\s*\{([^}]+)\}/g),([,rule])=>{
      const source=rule.match(/url\(([^)]+\.woff2)\)/)[1];
      const ranges=Array.from(rule.matchAll(/U\+([\da-f]+)(?:-([\da-f]+))?/gi),([,start,end])=>[parseInt(start,16),parseInt(end||start,16)]);
      const weights=rule.match(/font-weight:\s*([^;]+)/)[1];
      return {file:resolve(dirname(path),source),ranges,weights};
    });
    faceLists.set(sheet,faces.reverse());
  }
  return faceLists.get(sheet);
}

// HK centers these stops. Use the lower full-width forms from the matching
// Noto SC face without changing the HK letters, weight or advance widths.
export const lowStops='，。、；：';

export async function subsets(sheet,text,family,style,weight){
  if(!text)return {css:'',missing:''};
  const faces=await fontFaces(sheet);
  const stops=sheet.endsWith('-hk/wght.css')
    ? await fontFaces(sheet.replace('-hk/wght.css','-sc/wght.css'))
    : faces;
  const groups=new Map();
  let missing='',css='';
  for(const char of new Set(text)){
    const cp=char.codePointAt(0);
    const face=(lowStops.includes(char)?stops:faces).find(f=>f.ranges.some(([a,b])=>a<=cp&&cp<=b));
    if(!face){missing+=char;continue;}
    groups.set(face,(groups.get(face)||'')+char);
  }
  for(const [{file,weights},chars] of groups){
    const options={targetFormat:'woff2'};
    if(weight && sheet.includes('-variable/'))options.variationAxes={wght:weight==='400'?400:{min:400,max:500}};
    const data=await subsetFont(await readFile(file),chars,options);
    const range=Array.from(chars,c=>'U+'+c.codePointAt(0).toString(16)).join(',');
    css+=`@font-face{font-family:"${family}";font-style:${style};font-weight:${weight||weights};font-display:block;src:url(data:font/woff2;base64,${data.toString('base64')}) format("woff2");unicode-range:${range}}`;
  }
  return {css,missing};
}

export async function inlineHomeFonts(html,locale){
  const text=coverText(html);
  const region=locale==='zh-hant'?'hk':'sc';
  const roman=await subsets('@fontsource/cormorant-garamond/400.css',text.normal,'Cover Cormorant','normal','400');
  const italic=await subsets('@fontsource/cormorant-garamond/400-italic.css',text.italic,'Cover Cormorant','italic','400');
  const serif=await subsets('@fontsource-variable/noto-serif-'+region+'/wght.css',text.serif+roman.missing+italic.missing,'Cover Noto Serif','normal','400');
  const sans=await subsets('@fontsource-variable/noto-sans-'+region+'/wght.css',text.sans,'Cover Noto Sans','normal','400 500');
  const rules=`.home-header,.home-identity,#aperture-intro{--serif-zh:"Cover Noto Serif",var(--cjk-serif),serif;--serif:"Cover Cormorant","Cormorant Garamond",var(--serif-zh);--sans:"Cover Noto Sans",var(--cjk-sans),sans-serif}#aperture-intro{font-family:var(--sans)}`;
  return html.replace('</head>',()=>'<style id="home-cover-fonts">'+roman.css+italic.css+serif.css+sans.css+rules+'</style></head>');
}
