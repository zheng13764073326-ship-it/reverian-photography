import assert from 'node:assert/strict';
import {test} from 'node:test';
import {identifyFrame,displayModel,makerLabel,opticalPartner} from '../apps/web/src/lib/watermark-brands.ts';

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
