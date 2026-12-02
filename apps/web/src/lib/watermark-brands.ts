export type WatermarkMetadata = {
  brand:string; camera:string; lens:string; focal:string; aperture:string; shutter:string; iso:string; captured:string;
};

type Layout = 'alpha'|'caption'|'nameplate'|'film'|'gallery'|'margin'|'ledger'|'imprint'|'signature'|'mobile'|'split';
type FrameStyle = {
  label:string; sample:string; layout:Layout; paper:string; ink:string; accent:string;
};

// Interpretations for a bottom strip, using the original metadata as the inscription.
export const frameStyles = {
  sony:      {label:'SONY', sample:'ILCE-7CM2',layout:'alpha',paper:'#dedede',ink:'#171717',accent:'#c85824'},
  canon:     {label:'Canon',sample:'EOS R5',layout:'caption',paper:'#fffdf9',ink:'#20201f',accent:'#ae2027'},
  nikon:     {label:'Nikon',sample:'Z 8',layout:'nameplate',paper:'#1c1d1c',ink:'#f7f6ee',accent:'#ffe017'},
  fuji:      {label:'FUJIFILM',sample:'X-T5',layout:'film',paper:'#252824',ink:'#f4f0dc',accent:'#edac6c'},
  lumix:     {label:'LUMIX',sample:'DC-S5M2',layout:'gallery',paper:'#f5f3ee',ink:'#222627',accent:'#89424e'},
  leica:     {label:'Leica',sample:'Leica Q3',layout:'margin',paper:'#faf8f4',ink:'#201d1b',accent:'#b92224'},
  ricoh:     {label:'RICOH',sample:'GR III',layout:'ledger',paper:'#eaecea',ink:'#252b28',accent:'#68726d'},
  om:        {label:'OM SYSTEM',sample:'OM-1',layout:'ledger',paper:'#f8f8f4',ink:'#202e3d',accent:'#a18c5a'},
  pentax:    {label:'PENTAX',sample:'PENTAX K-1',layout:'nameplate',paper:'#292929',ink:'#f6f5f1',accent:'#e8d3c9'},
  hasselblad:{label:'Hasselblad',sample:'X2D 100C',layout:'gallery',paper:'#f4f3ef',ink:'#302b28',accent:'#a87844'},
  dji:       {label:'DJI',sample:'FC3582',layout:'ledger',paper:'#20282a',ink:'#eff4f0',accent:'#8cb5a5'},
  apple:     {label:'Apple',sample:'iPhone 15 Pro',layout:'signature',paper:'#fff',ink:'#171717',accent:'#656565'},
  samsung:   {label:'Samsung',sample:'Galaxy S24 Ultra',layout:'imprint',paper:'#f4f5f8',ink:'#1b2033',accent:'#53648c'},
  xiaomi:    {label:'Xiaomi',sample:'Xiaomi 14 Ultra',layout:'mobile',paper:'#fff',ink:'#1d1d1c',accent:'#a71b24'},
  vivo:      {label:'vivo',sample:'vivo X100 Pro',layout:'split',paper:'#202228',ink:'#f5f6ff',accent:'#78a5ea'},
  huawei:    {label:'HUAWEI',sample:'HUAWEI Pura 70 Ultra',layout:'imprint',paper:'#fffaf5',ink:'#252324',accent:'#a64539'},
  oppo:      {label:'OPPO',sample:'OPPO Find X8 Pro',layout:'mobile',paper:'#f8f5f0',ink:'#292925',accent:'#a46b40'},
  oneplus:   {label:'OnePlus',sample:'OnePlus 12',layout:'nameplate',paper:'#f7f5f3',ink:'#242323',accent:'#eea6a1'},
  honor:     {label:'HONOR',sample:'HONOR Magic6 Pro',layout:'gallery',paper:'#f1f3fa',ink:'#273043',accent:'#897ca6'},
  pixel:     {label:'Google',sample:'Pixel 9 Pro',layout:'signature',paper:'#edf2ec',ink:'#28312a',accent:'#517458'},
  xperia:    {label:'Sony Xperia',sample:'Xperia 1 VI',layout:'split',paper:'#25232a',ink:'#fbf8ff',accent:'#c1b3d6'},
  neutral:   {label:'通用',sample:'',layout:'caption',paper:'#faf9f6',ink:'#2f322e',accent:'#667266'},
} as const satisfies Record<string,FrameStyle>;
export type FrameId = keyof typeof frameStyles;

// Published model codes are matched exactly, including the regional suffix.
const modelCodes=new Map<string,[FrameId,string]>([
  ['sm-s928b',['samsung','Galaxy S24 Ultra']],['sm-s928b/ds',['samsung','Galaxy S24 Ultra']],
  ['24030pn60g',['xiaomi','Xiaomi 14 Ultra']],['v2324a',['vivo','vivo X100 Pro']],
  ['cph2659',['oppo','OPPO Find X8 Pro']]
]);
export function displayModel(id:FrameId,model:string):string{
  const match=modelCodes.get(clean(model));
  return match?.[0]===id?match[1]:model;
}
const manufacturers:[RegExp,FrameId][]=[
  [/^(?:sony\b|索尼)/,'sony'],[/^(?:canon\b|佳能)/,'canon'],[/^(?:nikon\b|尼康)/,'nikon'],
  [/^(?:fuji\s*(?:film|photo)|富士)/,'fuji'],[/^(?:panasonic\b|lumix\b|matsushita\b|松下)/,'lumix'],
  [/^(?:leica\b|徕卡)/,'leica'],[/^(?:ricoh\b|理光)/,'ricoh'],[/^(?:pentax\b|宾得)/,'pentax'],
  [/^(?:olympus\b|om (?:digital|system)|奥林巴斯)/,'om'],[/^(?:hasselblad\b|victor hasselblad\b|哈苏)/,'hasselblad'],
  [/^(?:dji\b|sz dji\b|大疆)/,'dji'],[/^(?:apple\b|苹果)/,'apple'],[/^(?:samsung\b|三星)/,'samsung'],
  [/^(?:xiaomi\b|redmi\b|poco\b|小米|红米)/,'xiaomi'],[/^(?:vivo\b|iqoo\b)/,'vivo'],
  [/^(?:huawei\b|华为)/,'huawei'],[/^oppo\b/,'oppo'],[/^(?:oneplus\b|one plus\b|一加)/,'oneplus'],
  [/^(?:honor\b|荣耀)/,'honor'],[/^(?:google\b|谷歌)/,'pixel'],[/^xperia\b/,'xperia']
];
const modelFamilies:[RegExp,FrameId][]=[
  [/^(?:sony )?(?:xperia\b|xq-[a-z]{2}\d{2})/,'xperia'],
  [/^(?:(?:sony )?(?:ilce-|ilme-|dsc-|slt-|nex-|zv-))/,'sony'],[/^(?:canon )?(?:eos\b|powershot\b)/,'canon'],
  [/^(?:nikon\b|coolpix\b|z\s?(?:[5-9]\d?|30|50|fc|f)(?:\b|_))/,'nikon'],
  [/^(?:fujifilm\b|x-(?:t|h|pro|e|s|m|a)\d|x100(?:vi|v|f|t|s)?\b|gfx\s?\d)/,'fuji'],
  [/^(?:lumix\b|dmc-|dc-(?:s|g|f|t|l)\w*\d)/,'lumix'],[/^leica\b/,'leica'],
  [/^(?:ricoh\b|gr (?:i{1,3}|iv)x?\b)/,'ricoh'],[/^pentax\b/,'pentax'],
  [/^(?:olympus\b|om system\b|om-[15]\b|e-m(?:1|5|10)\b)/,'om'],
  [/^(?:hasselblad\b|x[12]d\b|907x\b)/,'hasselblad'],[/^(?:dji\b|fc\d{4}\b)/,'dji'],
  [/^(?:apple )?(?:iphone|ipad)\b/,'apple'],[/^(?:samsung\b|galaxy\b|sm-[a-z]\d)/,'samsung'],
  [/^(?:xiaomi\b|redmi\b|poco\b|mi \d)/,'xiaomi'],[/^(?:vivo\b|iqoo\b)/,'vivo'],
  [/^(?:huawei\b|pura \d|mate \d)/,'huawei'],[/^(?:oppo\b|find x\d)/,'oppo'],
  [/^(?:oneplus\b|one plus\b)/,'oneplus'],[/^(?:honor\b|荣耀)/,'honor'],[/^(?:google )?pixel\b/,'pixel']
];
const clean=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
export function identifyFrame(make:string,model:string):FrameId {
  const manufacturer=clean(make),body=clean(model);
  const family=modelCodes.get(body)?.[0]??modelFamilies.find(([rule])=>rule.test(body))?.[1];
  if(!manufacturer)return family??'neutral';
  const owner=manufacturers.find(([rule])=>rule.test(manufacturer))?.[1];
  if(owner==='sony'&&(family==='xperia'||/\b(?:mobile|xperia)\b/.test(manufacturer)))return 'xperia';
  if(owner==='ricoh'&&family==='pentax')return 'pentax';
  if(owner==='oppo'&&family==='oneplus')return 'oneplus';
  if(owner==='huawei'&&family==='honor')return 'honor';
  return owner??'neutral';
}

export function makerLabel(make:string,model:string,id:FrameId):string{
  if(id==='neutral')return make.trim();
  if(id==='om'&&/olympus|奥林巴斯/i.test(make+' '+model))return 'OLYMPUS';
  if(id==='xiaomi'&&/\b(redmi|poco)\b/i.test(make+' '+model))return /poco/i.test(make+' '+model)?'POCO':'Redmi';
  if(id==='vivo'&&/iqoo/i.test(make+' '+model))return 'iQOO';
  return frameStyles[id].label;
}

// Optical partnerships apply to specific devices, not to every handset from the manufacturer.
export function opticalPartner(id:FrameId,model:string):string{
  const name=clean(displayModel(id,model));
  if(id==='xiaomi'&&/^(?:(?:xiaomi )?14 ultra)$/.test(name))return 'LEICA';
  if(id==='vivo'&&/^(?:vivo )?x100 pro$/.test(name))return 'ZEISS';
  if(id==='oppo'&&/^(?:(?:oppo )?find x8 pro)$/.test(name))return 'HASSELBLAD';
  return '';
}
