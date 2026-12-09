import ts from 'typescript';
import {parse} from 'parse5';

export const han = /[\u3400-\u9fff]/u;
export const languageTags = {zh:'zh-Hans','zh-hant':'zh-Hant',en:'en'};
export const locales = Object.keys(languageTags);
export const textAttributes = new Set(['alt','title','aria-label','aria-description','aria-valuetext','placeholder','data-title','data-alt','data-caption','data-story-text','data-lab-label','data-name','data-label','data-description']);
export const get = (node,name)=>node.attrs?.find(a=>a.name===name)?.value;
export function set(node,name,value){
  const attr=node.attrs.find(a=>a.name===name);
  if(attr)attr.value=value;else node.attrs.push({name,value});
}
export function walk(node,visit) {
  if(visit(node)===false)return;
  for(const child of node.childNodes||[])walk(child,visit);
  if(node.content)walk(node.content,visit);
}
export function keysFromScript(source) {
  const keys=new Set();
  const file=ts.createSourceFile('client.ts',source,ts.ScriptTarget.Latest,true);
  function add(value){
    if(!han.test(value)||value.length>22000)return;
    for(const part of value.split(/<[^>]*>|[\r\n]+/u)){
      if(!han.test(part))continue;
      const stripped=part.trim();
      if(stripped)keys.add(stripped);
    }
  }
  function scan(n){
    if(ts.isStringLiteralLike(n))add(n.text);
    if(ts.isTemplateExpression(n)){
      add(n.head.text+n.templateSpans.map((span,i)=>'{'+i+'}'+span.literal.text).join(''));
      for(const span of n.templateSpans){scan(span.expression);add(span.literal.text)}
      add(n.head.text);return;
    }
    ts.forEachChild(n,scan);
  }
  scan(file);return keys;
}
export function original(node){
  const cl=' '+(get(node,'class')||'')+' ';
  return get(node,'translate')==='no'||get(node,'data-original')!==undefined||
    ['cite','code','style'].includes(node.tagName)||/ (feature-author|feature-byline|feature-signature|essay-quote|lyric|lyrics|song-lyrics|drift-author) /.test(cl);
}
export function visitMessages(doc,onText,{script=()=>{},url=()=>{}}={}){
  walk(doc,node=>{
    if(original(node))return false;
    if(node.tagName==='script'){script(node);return false}
    if(node.nodeName==='#text'&&han.test(node.value))node.value=onText(node.value);
    for(const a of node.attrs||[]){
      if(a.name==='href'||a.name==='action'||a.name==='data-href')a.value=url(a.value,node,a.name);
      if(textAttributes.has(a.name)&&han.test(a.value))a.value=onText(a.value);
      if(a.name==='content'&&node.tagName==='meta'&&/^(description|og:title|og:description|twitter:title|twitter:description)$/.test(get(node,'name')||get(node,'property')||''))a.value=onText(a.value);
    }
  });
}
export const htmlTree=source=>parse(source,{scriptingEnabled:false});
