import {huaweiText} from '../apps/web/src/lib/watermark-huawei.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {templateFor,referenceHeight,cameraSettings} from '../apps/web/src/lib/watermark-frame.ts';
import {identifyFrame,typedFrame,displayModel,makerLabel,opticalPartner,frameExample,cameraTitle} from '../apps/web/src/lib/watermark-brands.ts';

test('equipment labels retain EXIF in the editor and use product names in the print',()=>{
  const alpha=frameExample('sony');
  assert.equal(cameraTitle('sony',alpha.camera),'α7C II');
  assert.equal(alpha.camera,'ILCE-7CM2');
  assert.equal(cameraTitle('sony','ILCE-UNKNOWN'),'ILCE-UNKNOWN');
  assert.equal(cameraTitle('lumix','DC-S5M2X'),'LUMIX S5IIX');
  assert.equal(cameraTitle('hasselblad','Hasselblad X2D 100C'),'HASSELBLAD X2D 100C');
  assert.equal(typedFrame('α7C II'),'sony');
  assert.equal(displayModel('xiaomi','小米  13'),'Xiaomi 13');
  assert.equal(displayModel('nikon','尼康  Z 8'),'NIKON Z 8');
});

test('the intended example, mark and band dimensions are selected per frame',()=>{
  for(const [id,mark,width,height,band] of [
    ['sony','sony',700,526,84],['lumix','lumix',400,599,65],['hasselblad','hasselblad-h',1000,750,186],
    ['nikon','nikon',960,639,86],['fuji','fuji',960,640,86],['canon','canon',1000,1500,100],
    ['xiaomi','leica',700,526,66],['oneplus','hasselblad-mobile',700,526,74]
  ] as const){
    const meta=frameExample(id);
    const template=templateFor(id,meta);
    assert.equal(template.mark,mark);
    assert.equal(referenceHeight(template,width,height),band);
    assert.equal(identifyFrame(meta.brand,meta.camera),id);
    assert.notEqual(meta,frameExample(id));
  }
  assert.equal(templateFor('om',{...frameExample('om'),brand:'OLYMPUS'}).mark,'olympus');
});

test('device family and manufacturer aliases select the intended frame',()=>{
  for(const [make,model,expected] of [
    ['SONY','ILCE-7CM2','sony'],['Sony Corporation','XQ-DQ72','xperia'],
    ['NIKON CORPORATION','NIKON Z 8','nikon'],['FUJIFILM','X-T5','fuji'],
    ['Panasonic Corporation','DC-S5M2','lumix'],['RICOH IMAGING COMPANY, LTD.','PENTAX K-1','pentax'],
    ['OM Digital Solutions','OM-1','om'],['OLYMPUS IMAGING CORP.','E-M5','om'],
    ['Apple','iPhone 15 Pro','apple'],['samsung','SM-S928B','samsung'],
    ['HUAWEI','HONOR Magic6 Pro','honor'],['OPPO','OnePlus 12','oneplus'],
    [' Google ','Pixel 9','pixel'],['Redmi','Note 13','xiaomi'],['iQOO','I2201','vivo'],
    ['','Canon EOS R6','canon'],['','iPhone 13','apple'],['','DC-S5M2','lumix'],
    ['','CPH2659','oppo'],['','24030PN60G','xiaomi'],['','SM-S928B','samsung'],
    ['','X-T5','fuji'],['','Generic 50mm','neutral'],['Unknown Camera','EOS R5','neutral'],['','','neutral']
  ])assert.equal(identifyFrame(make,model),expected,make+' / '+model);
});
test('brand names preserve sub-brands and unknown manufacturers',()=>{
  assert.equal(displayModel('samsung','SM-S928B'),'Galaxy S24 Ultra');
  assert.equal(displayModel('vivo','V2324A'),'vivo X100 Pro');
  assert.equal(displayModel('oppo','SM-S928B'),'SM-S928B');
  assert.equal(displayModel('apple','iPhone 15 Pro'),'iPhone 15 Pro');
  assert.equal(makerLabel('OLYMPUS IMAGING CORP.','E-M1','om'),'OLYMPUS');
  assert.equal(makerLabel('Xiaomi','Redmi Note 13','xiaomi'),'Redmi');
  assert.equal(makerLabel(' Northstar ','A1','neutral'),'Northstar');
  assert.equal(makerLabel('','','neutral'),'');
});
test('only documented brand and model combinations get a lens partner',()=>{
  assert.equal(opticalPartner('oppo','CPH2659'),'HASSELBLAD');
  assert.equal(opticalPartner('xiaomi','24030PN60G'),'LEICA');
  assert.equal(opticalPartner('vivo','vivo X100 Pro'),'ZEISS');
  assert.equal(opticalPartner('xiaomi','Redmi Note 13'),'');
  assert.equal(opticalPartner('vivo','vivo X100 Pro+'),'');
  assert.equal(opticalPartner('oppo','Reno 10'),'');
  assert.equal(opticalPartner('neutral','Xiaomi 14 Ultra'),'');
});

test("typed device names resolve without the original EXIF make",()=>{
  for(const [name,brand] of [["尼康","nikon"],["Z6III","nikon"],["Fuji","fuji"],["XT5","fuji"],["富士 X100F","fuji"],["华为 P60","huawei"],["Pura70 Ultra","huawei"],["HUAWEI P60","huawei"],["Sony Xperia 1 VI","xperia"],["iPhone16 Pro","apple"],["Northstar","neutral"]])assert.equal(typedFrame(name),brand,name);
  assert.equal(opticalPartner("oneplus","OnePlus 11"),"HASSELBLAD");
  assert.equal(opticalPartner("oneplus","OnePlus 12R"),"");
});

test('EXIF model codes identify the reference handset',()=>{
  for(const [input,id,model] of [['LNA-AL00','huawei','HUAWEI P60'],['HBP-LX9','huawei','HUAWEI Pura 70 Ultra'],['V2241HA','vivo','vivo X90s'],['PGFM10','oppo','OPPO Find X6'],['CPH2449','oneplus','OnePlus 11'],['2211133G','xiaomi','Xiaomi 13'],['PGT-AN00','honor','HONOR Magic5']] as const){
    assert.equal(typedFrame(input),id);assert.equal(displayModel(id,input),model);
  }
});

test('short model names and Chinese make prefixes select the right device',()=>{
  assert.equal(typedFrame('X100 Pro'),'vivo');assert.equal(typedFrame('X100F'),'fuji');assert.equal(typedFrame('Magic5'),'honor');
  assert.equal(displayModel('xiaomi','小米13'),'Xiaomi 13');assert.equal(displayModel('fuji','富士 X100F'),'X100F');
});

test('white camera strips keep the photo intact and typeset model names without editing EXIF',()=>{
  const nikon=frameExample('nikon');
  assert.equal(cameraTitle('nikon',nikon.camera),'Nikon Z 6II');
  assert.equal(nikon.camera,'NIKON Z 6_2');
  assert.equal(cameraTitle('nikon','Z 7_2'),'Nikon Z 7II');
  assert.equal(cameraTitle('nikon','NIKON Z 6_3'),'Nikon Z 6III');
  assert.equal(cameraTitle('nikon','Z 8_4'),'Z 8_4');
  assert.equal(cameraTitle('canon','Canon EOS R5'),'EOS R5');
  assert.equal(cameraTitle('fuji','FUJIFILM X-T5'),'X-T5');
  for(const id of ['canon','nikon','fuji','ricoh','leica','pentax','om','dji'] as const){
    const strip=templateFor(id,frameExample(id));
    assert.equal(strip.style,'camera');
    assert.equal(strip.showLens&&strip.showDate,true);
    assert.equal(referenceHeight(strip,1800,1200),162);
    assert.equal(referenceHeight(strip,900,1350),90);
  }
});

test('exposure values use the selected camera typography and never duplicate units',()=>{
  assert.deepEqual(cameraSettings('canon',frameExample('canon')),['35mm','F2.8','1/250s','ISO 100']);
  assert.deepEqual(cameraSettings('nikon',frameExample('nikon')),['200mm','f/9','1/1250s','ISO 125']);
  assert.deepEqual(cameraSettings('fuji',frameExample('fuji')),['23mm','F8.0','1/1900s','ISO 200']);
  const m={...frameExample('nikon'),focal:'50 mm',aperture:'ƒ/2.8',shutter:'1/60 s',iso:'ISO 640'};
  assert.deepEqual(cameraSettings('nikon',m),['50mm','f/2.8','1/60s','ISO 640']);
  assert.deepEqual(cameraSettings('canon',{...m,shutter:'',aperture:'',iso:''}),['50mm']);
});

test('Huawei keeps the XMAGE footer beneath the image and uses only the current photo values',()=>{
  const demo=frameExample('huawei');
  const strip=templateFor('huawei',demo);
  assert.equal(strip.style,'xmage');
  assert.equal(strip.showDate,true);
  assert.equal(strip.showLens,false);
  assert.equal(referenceHeight(strip,4096,3072),344);
  assert.equal(referenceHeight(strip,3072,4096),258);
  assert.equal(identifyFrame('','LMU-LX9'),'huawei');
  assert.equal(displayModel('huawei','LMU-LX9'),demo.camera);
  assert.deepEqual(huaweiText(demo),{model:'Pura80 Ultra',exposure:['24mm','F2.8','1/100s','ISO200'],date:'2026/12/04  17:34'});
  assert.deepEqual(huaweiText({...demo,camera:'华为 Pura 70 Ultra',focal:'35 mm',aperture:'f/4',shutter:'1/60 s',iso:'ISO 640',captured:'2025.02.03 14:15:02'}),
    {model:'Pura70 Ultra',exposure:['35mm','F4','1/60s','ISO640'],date:'2025/02/03  14:15'});
  assert.deepEqual(huaweiText({...demo,camera:'HUAWEI Mate 60 Pro',focal:'',aperture:'',shutter:'',iso:'',captured:''}),
    {model:'Mate 60 Pro',exposure:[],date:''});
});
