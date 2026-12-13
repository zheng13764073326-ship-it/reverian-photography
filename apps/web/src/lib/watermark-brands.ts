export type WatermarkMetadata = {
  brand:string; camera:string; lens:string; focal:string; aperture:string; shutter:string; iso:string; captured:string; photoStyle?:string;
};

export const frameStyles = {
  sony: { label: "SONY", sample: "ILCE-7CM2", cameraFrame: false },
  canon: { label: "Canon", sample: "EOS R5", cameraFrame: true },
  nikon: { label: "Nikon", sample: "NIKON Z 6_2", cameraFrame: true },
  fuji: { label: "FUJIFILM", sample: "X100F", cameraFrame: true },
  lumix: { label: "LUMIX", sample: "DC-S9", cameraFrame: true },
  leica: { label: "Leica", sample: "Leica Q3", cameraFrame: true },
  ricoh: { label: "RICOH", sample: "GR III", cameraFrame: true },
  om: { label: "OM SYSTEM", sample: "OM-1", cameraFrame: true },
  pentax: { label: "PENTAX", sample: "PENTAX K-1", cameraFrame: true },
  hasselblad: { label: "Hasselblad", sample: "X2D 100C", cameraFrame: true },
  dji: { label: "DJI", sample: "FC3582", cameraFrame: true },
  apple: { label: "Apple", sample: "iPhone 15 Pro", cameraFrame: false },
  samsung: { label: "Samsung", sample: "Galaxy S24 Ultra", cameraFrame: false },
  xiaomi: { label: "Xiaomi", sample: "Xiaomi 13", cameraFrame: false },
  vivo: { label: "vivo", sample: "vivo X90s", cameraFrame: false },
  huawei: { label: "HUAWEI", sample: "HUAWEI Pura80 Ultra", cameraFrame: false },
  oppo: { label: "OPPO", sample: "OPPO Find X6", cameraFrame: false },
  oneplus: { label: "OnePlus", sample: "OnePlus 11", cameraFrame: false },
  honor: { label: "HONOR", sample: "HONOR Magic5", cameraFrame: false },
  pixel: { label: "Google", sample: "Pixel 9 Pro", cameraFrame: false },
  xperia: { label: "Sony Xperia", sample: "Xperia 1 VI", cameraFrame: false },
  neutral: { label: "通用", sample: "", cameraFrame: false },
} as const;
export type FrameId = keyof typeof frameStyles;

// Each example belongs only to the built-in preview. Imported images never inherit these values.
const examples:Partial<Record<FrameId,Partial<WatermarkMetadata>>>={
  sony:{lens:'E 28-200mm F2.8-5.6 A071',focal:'80',aperture:'11',shutter:'1/500'},
  nikon:{lens:'NIKKOR Z 24-200mm f/4-6.3 VR',focal:'200',aperture:'9',shutter:'1/1250',iso:'125',captured:'2024.08.16  14:11'},
  fuji:{focal:'23',aperture:'8',shutter:'1/1900',iso:'200',captured:'2022.02.11  12:37'},
  canon:{lens:'RF24-70mm F2.8 L IS USM',focal:'35',aperture:'2.8'},
  lumix:{lens:'LUMIX S 50/F1.4',aperture:'1.6',shutter:'1/6400',iso:'125',photoStyle:'Standard'},
  leica:{lens:'Summilux 28 f/1.7 ASPH.',focal:'28',aperture:'1.7'},
  ricoh:{lens:'GR LENS 18.3mm F2.8',focal:'18.3',aperture:'2.8'},
  om:{lens:'M.Zuiko Digital ED 12-40mm F2.8 PRO',focal:'25',iso:'200'},
  pentax:{lens:'HD PENTAX-D FA 24-70mm F2.8ED SDM WR',focal:'70'},
  hasselblad:{lens:'XCD 2,5/55V',focal:'55',aperture:'2.5',iso:'64'},
  dji:{focal:'6.72',aperture:'1.7',shutter:'1/1600'},
  huawei:{focal:'24',aperture:'2.8',shutter:'1/100',iso:'200',captured:'2026/12/04  17:34'},
  xiaomi:{focal:'23',aperture:'1.8',shutter:'1/100',iso:'64'},
  vivo:{focal:'23',aperture:'1.75',shutter:'1/100',iso:'122'},
  oppo:{focal:'24',aperture:'1.8',shutter:'1/111',iso:'50'},
  oneplus:{focal:'24',aperture:'1.8',shutter:'1/134',iso:'50'},
  honor:{focal:'27',aperture:'1.9',shutter:'1/100'}
};
export function frameExample(id:FrameId):WatermarkMetadata{
  const {label,sample}=frameStyles[id];
  return {brand:id==='neutral'?'':label,camera:sample,lens:'',focal:'50',aperture:'4',
    shutter:'1/250',iso:'100',captured:'',...examples[id]};
}

// Use product names only for known codes. Keep the original EXIF string in the editor.
const productNames:Partial<Record<FrameId,Record<string,string>>>={
  nikon:{'Z 6_2':'Nikon Z 6II','Z 7_2':'Nikon Z 7II','Z 6_3':'Nikon Z 6III'},
  sony:{'ILCE-7CM2':'α7C II','ILCE-7C':'α7C','ILCE-7CR':'α7CR','ILCE-7M3':'α7 III','ILCE-7M4':'α7 IV',
    'ILCE-7RM4':'α7R IV','ILCE-7RM5':'α7R V','ILCE-7SM3':'α7S III','ILCE-9M3':'α9 III','ILCE-1':'α1','ILCE-1M2':'α1 II'},
  lumix:{'DC-S9':'LUMIX S9','DC-S5':'LUMIX S5','DC-S5M2':'LUMIX S5II','DC-S5M2X':'LUMIX S5IIX','DC-GH7':'LUMIX GH7'}
};
export function cameraTitle(id:FrameId,model:string){
  const key=model.trim().toUpperCase().replace(/^(?:SONY|PANASONIC|NIKON)\s+/,'');
  const title=productNames[id]?.[key];
  if(title)return title;
  if(id==='nikon')return model.replace(/^NIKON\s+/i,'Nikon ');
  if(id==='canon')return model.replace(/^Canon\s+(?=EOS\b)/i,'');
  if(id==='fuji')return model.replace(/^FUJIFILM\s+(?=X[-1]|GFX)/i,'');
  if(id==='sony'&&/^SONY\s+α\s*\d/i.test(model))return model.replace(/^SONY\s+/i,'');
  if(id==='sony'&&/^ILCE-6\d{3}$/.test(key))return 'α'+key.slice(5);
  if(id==='hasselblad')return ('HASSELBLAD '+model.replace(/^hasselblad\s*/i,'')).trim();
  return model;
}

// Published model codes are matched exactly, including the regional suffix.
const modelCodes=new Map<string,[FrameId,string]>([
  ['lmu-lx9',['huawei','HUAWEI Pura80 Ultra']],
  ['lna-al00',['huawei','HUAWEI P60']],['hbp-al00',['huawei','HUAWEI Pura 70 Ultra']],
  ['hbp-lx9',['huawei','HUAWEI Pura 70 Ultra']],['bra-al00',['huawei','HUAWEI Mate 60']],
  ['v2241ha',['vivo','vivo X90s']],['pgfm10',['oppo','OPPO Find X6']],
  ['2211133g',['xiaomi','Xiaomi 13']],['cph2449',['oneplus','OnePlus 11']],['pgt-an00',['honor','HONOR Magic5']],
  ['sm-s928b',['samsung','Galaxy S24 Ultra']],['sm-s928b/ds',['samsung','Galaxy S24 Ultra']],
  ['24030pn60g',['xiaomi','Xiaomi 14 Ultra']],['v2324a',['vivo','vivo X100 Pro']],
  ['cph2659',['oppo','OPPO Find X8 Pro']]
]);
export function displayModel(id:FrameId,model:string):string{
  const match=modelCodes.get(clean(model));
  if(match?.[0]===id)return match[1];
  const aliases:Partial<Record<FrameId,[RegExp,string]>>={
    huawei:[/^华为\s*/, 'HUAWEI '], honor:[/^荣耀\s*/, 'HONOR '], xiaomi:[/^小米\s*/, 'Xiaomi '],
    oneplus:[/^一加\s*/, 'OnePlus '], nikon:[/^尼康\s*/, 'NIKON '], fuji:[/^富士\s*/, ''],
    canon:[/^佳能\s*/, 'Canon '], sony:[/^索尼\s*/, '']
  };
  const alias=aliases[id];
  return alias?model.replace(alias[0],alias[1]).trim():model;
}
const manufacturers:[RegExp,FrameId][]=[
  [/^(?:sony\b|索尼)/,'sony'],[/^(?:canon\b|佳能)/,'canon'],[/^(?:nikon\b|尼康)/,'nikon'],
  [/^(?:fuji(?:\s*(?:film|photo))?\b|富士)/,'fuji'],[/^(?:panasonic\b|lumix\b|matsushita\b|松下)/,'lumix'],
  [/^(?:leica\b|徕卡)/,'leica'],[/^(?:ricoh\b|理光)/,'ricoh'],[/^(?:pentax\b|宾得)/,'pentax'],
  [/^(?:olympus\b|om (?:digital|system)|奥林巴斯)/,'om'],[/^(?:hasselblad\b|victor hasselblad\b|哈苏)/,'hasselblad'],
  [/^(?:dji\b|sz dji\b|大疆)/,'dji'],[/^(?:apple\b|苹果)/,'apple'],[/^(?:samsung\b|三星)/,'samsung'],
  [/^(?:xiaomi\b|redmi\b|poco\b|小米|红米)/,'xiaomi'],[/^(?:vivo\b|iqoo\b)/,'vivo'],
  [/^(?:huawei\b|华为)/,'huawei'],[/^oppo\b/,'oppo'],[/^(?:oneplus\b|one plus\b|一加)/,'oneplus'],
  [/^(?:honor\b|magic\s*\d|荣耀)/,'honor'],[/^(?:google\b|谷歌)/,'pixel'],[/^xperia\b/,'xperia']
];
const modelFamilies:[RegExp,FrameId][]=[
  [/^(?:sony )?(?:xperia\b|xq-[a-z]{2}\d{2})/,'xperia'],
  [/^(?:(?:sony )?(?:α\s*\d|ilce-|ilme-|dsc-|slt-|nex-|zv-))/,'sony'],[/^(?:canon )?(?:eos\b|powershot\b)/,'canon'],
  [/^(?:nikon\b|coolpix\b|z\s?(?:[5-9]|30|50|fc|f)(?:[\s_-]*(?:[123]|ii{0,2}))?\b)/,'nikon'],
  [/^(?:x90s|x100\s+pro)\b/,'vivo'],
  [/^(?:fujifilm\b|x-?(?:t|h|pro|e|s|m|a)\d|x100(?:vi|v|f|t|s)?\b|gfx\s?\d)/,'fuji'],
  [/^(?:lumix\b|dmc-|dc-(?:s|g|f|t|l)\w*\d)/,'lumix'],[/^leica\b/,'leica'],
  [/^(?:ricoh\b|gr (?:i{1,3}|iv)x?\b)/,'ricoh'],[/^pentax\b/,'pentax'],
  [/^(?:olympus\b|om system\b|om-[15]\b|e-m(?:1|5|10)\b)/,'om'],
  [/^(?:hasselblad\b|x[12]d\b|907x\b)/,'hasselblad'],[/^(?:dji\b|fc\d{4}\b)/,'dji'],
  [/^(?:apple )?(?:iphone|ipad)(?:\b|\d)/,'apple'],[/^(?:samsung\b|galaxy\b|sm-[a-z]\d)/,'samsung'],
  [/^(?:xiaomi\b|redmi\b|poco\b|mi \d)/,'xiaomi'],[/^(?:vivo\b|iqoo\b)/,'vivo'],
  [/^(?:huawei\b|pura\s?\d|mate\s?\d|p(?:40|50|60)(?:\s|$))/,'huawei'],[/^(?:oppo\b|find x\d)/,'oppo'],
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
  if(id==='xiaomi'&&/^(?:xiaomi )?(?:13|14 ultra)$/.test(name))return 'LEICA';
  if(id==='vivo'&&/^(?:vivo )?(?:x90s|x100 pro)$/.test(name))return 'ZEISS';
  if(id==='oppo'&&/^(?:oppo )?find (?:x6|x8 pro)$/.test(name))return 'HASSELBLAD';
  if(id==='oneplus'&&/^(?:oneplus )?11$/.test(name))return 'HASSELBLAD';
  return '';
}

/** A manually supplied make or model is independent of the imported EXIF make. */
export function typedFrame(value:string):FrameId {
  const text=value.normalize('NFKC').trim();
  const model=identifyFrame('',text);
  return model==='neutral'?identifyFrame(text,text):model;
}
