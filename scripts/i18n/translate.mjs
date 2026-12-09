import {readFileSync} from 'node:fs';
import {Converter,CustomConverter} from 'opencc-js';
import {han} from './messages.mjs';
const data=name=>JSON.parse(readFileSync(new URL('../../apps/web/src/i18n/'+name,import.meta.url),'utf8'));
const draft=data('english.json');
const albumPhotos=data('album-photos.json');
const edited={...data('demo.en.json'),...data('editorial.json'),...data('film.en.json'),...data('essay.en.json'),...data('interface.en.json'),...data('tools.en.json')};
const wildlife=JSON.parse(readFileSync(new URL('../../apps/web/src/data/collections/wild-encounters.json',import.meta.url),'utf8'));
for(const photo of wildlife){
  if(photo.metaLeft && /[A-Za-z]{3}/.test(photo.metaLeft))edited[photo.title]=photo.metaLeft;
  if(photo.otherBird)edited[photo.otherBird.name]=photo.otherBird.english;
}
const hkForms=Converter({from:'cn',to:'hk'});
const hk=data('hong-kong.json');
const hkTerms=CustomConverter(Object.entries(hk.terms).map(([source,target])=>[hkForms(source),target]));
const brand=/^(?:REVERIAN|Beyond the ordinary\.|《喜欢你》|@.+)$/;
function english(s){
  if(albumPhotos[s])return albumPhotos[s].en;
  if(edited[s])return edited[s];
  if(/^(CAPTURED BY |— )/.test(s)&&!s.includes(' · '))return s;
  const dated=s.match(/^(.+) · (\d{4}(?:–\d{4})?)$/);
  if(dated&&english(dated[1]))return english(dated[1])+' · '+dated[2];
  const location=s.split(/\s*\/\s*/);
  if(location.length===2&&location.every(x=>edited[x]||!han.test(x)))return location.map(x=>edited[x]||x).join(' / ');
  const kitPrice=s.match(/^([\d,]+)(?:[–-]([\d,]+))? 元(以内|以上)?$/);
  if(kitPrice)return (kitPrice[3]==='以内'?'Under ':kitPrice[3]==='以上'?'Over ':'')+'¥'+Number(kitPrice[1].replaceAll(',','')).toLocaleString('en-US')+(kitPrice[2]?'–'+Number(kitPrice[2].replaceAll(',','')).toLocaleString('en-US'):'');
  const enlarge=s.match(/^放大查看[：:](.+?)(；附拍摄手记，点开阅读)?$/);
  if(enlarge&&english(enlarge[1]))return 'Enlarge: '+english(enlarge[1])+(enlarge[2]?' Field note available.':'');
  const promptPreview=s.match(/^放大(.+)第 (\d+) 组(原片|成品)$/);
  if(promptPreview&&english(promptPreview[1]))return 'Enlarge '+english(promptPreview[1])+' · '+(promptPreview[3]==='原片'?'source photograph':'finished image')+' '+promptPreview[2];
  const finder=s.match(/^(.+)，查看 (\d+) 本影集预览$/);
  if(finder&&english(finder[1]))return 'Preview '+finder[2]+' '+(finder[2]==='1'?'album':'albums')+' from '+english(finder[1]);
  const kit=s.match(/^(?:重新加载 (.+) 的照片|(.+) 产品照片)$/);
  if(kit)return kit[1]?'Reload the photograph of '+(english(kit[1])||kit[1]):'Product photograph of '+(english(kit[2])||kit[2]);
  const example=s.match(/^(.+?)(示例|显示版本)$/);
  if(example&&english(example[1]))return english(example[1])+(example[2]==='示例'?' examples':' · image version');
  const prompt=s.match(/^查看(.+)提示词$/);
  if(prompt&&english(prompt[1]))return 'View the prompt for '+english(prompt[1]);
  const mark=s.match(/^(\d+)\s*(张作品|本影集|个地点|张照片|条提示词)$/);
  if(mark){const label={'张作品':'photograph','张照片':'photograph','本影集':'album','个地点':'location','条提示词':'prompt'}[mark[2]];return mark[1]+' '+label+(mark[1]==='1'?'':'s')}
  if(s.startsWith('预览 ')&&english(s.slice(3)))return 'Preview: '+english(s.slice(3));
  if(s.includes('、')&&s.split('、').every(v=>edited[v]))return s.split('、').map(english).join(' and ');
  const test=s.match(/^(.+?) · 第 (\d+) 组(原片|成品)(预览)?$/);
  if(test&&english(test[1]))return english(test[1])+' · '+(test[3]==='原片'?'Source photograph':'Finished image')+' '+test[2]+(test[4]?' preview':'');
  const site=s.split(' — ');
  if(site.length>1){const words=site.map(english);if(words.every(Boolean))return words.join(' — ')}
  const zoom=s.match(/^(放大查看[：:]|翻开影集[：:]|翻阅)(.+)$/);
  if(zoom){const words=zoom[2].split('，').map(english);if(words.every(Boolean))return (zoom[1].startsWith('放大')?'Enlarge: ':'Open ')+words.join(', ')}
  if(s.includes(' · ')){
    const parts=s.split(' · ');
    const translations=parts.map(english);
    if(translations.every(Boolean))return translations.join(' · ');
  }
  if(s.startsWith('← ')&&english(s.slice(2)))return '← '+english(s.slice(2));
  if(!han.test(s)||brand.test(s))return s;
  return draft[s];
}
export function translate(raw,locale,missing) {
  if(locale==='zh'||!han.test(raw))return raw;
  if(raw.includes('\n'))return raw.split('\n').map(s=>translate(s,locale,missing)).join('\n');
  const value=raw.trim();
  if(!value||brand.test(value))return raw;
  let result;
  const photoLabel=value.match(/^放大查看[：:](.+?)(；附拍摄手记，点开阅读)?$/);
  const labelCopy=photoLabel&&albumPhotos[photoLabel[1]];
  if(labelCopy){
    result=locale==='zh-hant'
      ? '放大查看：'+labelCopy.hk+(photoLabel[2]?'；附拍攝手記，按此閱讀':'')
      : 'Enlarge: '+labelCopy.en+(photoLabel[2]?' Field note available.':'');
  }
  else if(locale==='zh-hant'){result=albumPhotos[value]?.hk??hk.copy[value]??hkTerms(hkForms(value))}
  else result=english(value);
  if(!result){missing?.add(value);return raw}
  return raw.replace(value,()=>result);
}
