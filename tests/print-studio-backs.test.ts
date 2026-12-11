import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {cameraBacks} from './fixtures/print-studio/camera-backs.ts';
import {currentMaterial,matchBack,matchesSearch,newSheet,restoreSheet,type Catalog,type Material} from './fixtures/print-studio/model.ts';

const guide=JSON.parse(await readFile(new URL('../apps/web/src/data/guide-data.json',import.meta.url),'utf8'));
const bodies:Material[]=guide.cameras.filter((c:{image:string;depictedModel?:string})=>c.image&&!c.depictedModel)
 .map((c:Material)=>({...c,rear:cameraBacks[c.id]}));
for(const id of ['gh5-closed','gh5-open'])bodies.push({id,name:'LUMIX GH5',brand:'Panasonic',image:cameraBacks[id].image,rear:cameraBacks[id]});
const sample={src:'example',thumb:'example',title:'样张',alt:'',exposure:{camera:'Sony α7C II'}};
const catalog:Catalog={materials:bodies,samples:Array(4).fill(sample)};

test('Every offered finder style has its own rear photograph and an LCD inside its bounds',async()=>{
 assert.deepEqual(new Set(Object.keys(cameraBacks)),new Set(bodies.map(m=>m.id)));
 assert.equal(new Set(bodies.map(m=>m.rear!.image)).size,bodies.length);
 for(const body of bodies){
  const rear=body.rear!,box=rear.screen;
  assert.ok(rear.image.startsWith('/images/print-studio/'),body.id);
  assert.ok(box.every(n=>n>0&&n<1)&&box[0]+box[2]<=1&&box[1]+box[3]<=1,body.id);
  const file=await readFile(new URL('./fixtures/'+rear.image.slice('/images/'.length),import.meta.url));
  assert.equal((await sharp(file).metadata()).format,'webp',body.id);
  if(rear.corners){assert.equal(rear.corners.length,4);assert.ok(rear.corners.flat().every(n=>n>=0&&n<=1));}
  if(body.id!=='gh5-open')assert.equal(matchBack(body.name,bodies)?.id,body.id,body.name);
 }
});
test('EXIF model codes and common names preserve model generation',()=>{
 const expected={'A7C2':'sony-a7c-ii','索尼 a7c2':'sony-a7c-ii','Sony α7C II':'sony-a7c-ii','SONY ILCE-7CM2':'sony-a7c-ii','ILCE-7C':'sony-a7c','ILCE-7M3':'sony-a7-iii','NIKON Z 6_2':'nikon-z6-ii','Canon EOS R6m2':'canon-r6-ii','DC-S5M2X':'panasonic-s5-iix','DC-GH5':'gh5-closed','DC-G100D':'panasonic-g100d'};
 for(const [name,id] of Object.entries(expected)){assert.equal(matchBack(name,bodies)?.id,id,name);assert.ok(matchesSearch(bodies.find(m=>m.id===id)!,name));}
 for(const absent of ['ILCE-7CR','ILCE-7M2','A7C III','X-T30','DC-G100','DC-GH5M2','GR DIGITAL 2',''])assert.equal(matchBack(absent,bodies),undefined,absent);
});
test('Finder follows the first photograph, preserves a manual choice, and restores old drafts',()=>{
 const sheet=newSheet('finder',catalog);
 assert.equal(currentMaterial(sheet,catalog)?.id,'sony-a7c-ii');
 const unknown={...sheet,photos:sheet.photos.map(p=>({...p,exposure:{...p.exposure,camera:'Unknown model'}}))};
 assert.equal(currentMaterial(unknown,catalog),undefined);
 assert.equal(currentMaterial({...unknown,finderBody:'sony-a7c'},catalog)?.id,'sony-a7c');
 assert.equal(currentMaterial({...sheet,finderBody:'obsolete'},catalog),undefined);
 const legacy={...sheet,finderBody:undefined,camera:'gh5-closed'};
 assert.equal(currentMaterial(restoreSheet(legacy,catalog),catalog)?.id,'sony-a7c-ii');
 assert.equal(currentMaterial(restoreSheet({...legacy,camera:'gh5-open'},catalog),catalog)?.id,'gh5-open');
});
