import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {questions, recommendCamera, type Answers} from '../apps/web/src/lib/camera-finder.ts';
import {kits,kitIds,priceBands} from '../apps/web/src/data/camera-kits.ts';
import type {CameraItem} from '../apps/web/src/data/guide01CameraData.ts';

const data=JSON.parse(readFileSync(new URL('../apps/web/src/data/guide-data.json',import.meta.url),'utf8'));
const cameras:CameraItem[]=[...data.recorders,...data.cameras];
const [needs,budgets,skills,weights]=questions.map(q=>q.options);
const select=(a:number,b:number,c:number,d:number)=>recommendCamera([needs[a],budgets[b],skills[c],weights[d]] as Answers);

test('all 432 answers yield three distinct complete cameras strictly within the chosen band',()=>{
  assert.deepEqual(data.budgets.map((b:{id:string})=>b.id),priceBands.map(b=>b.id));
  let count=0;
  for(const need of needs) for(const [index,budget] of budgets.entries()) for(const skill of skills) for(const carry of weights){
    const result=recommendCamera([need,budget,skill,carry] as Answers);
    assert.equal(result.tier,data.budgets[index].id);
    assert.ok(result.type && result.reason && result.caution);
    assert.equal(result.kits.length,3);
    assert.equal(new Set(result.models).size,3);
    assert.deepEqual(result.models,result.kits.map(id=>kits[id].model));
    for(const id of result.kits){
      const kit=kits[id];
      assert.equal(kit.tier,result.tier);
      assert.ok(kit.bundle && kit.benefit && ['new','used'].includes(kit.condition));
    }
    if(result.reason.includes('Pocket 4'))assert.ok(result.models.includes('dji-pocket-4'));
    count++;
  }
  assert.equal(count,432);
});

test('kits use budget bands without publishing individual price estimates',()=>{
  for(const id of kitIds){
    const kit=kits[id];
    assert.ok(priceBands.some(b=>b.id===kit.tier),id);
    assert.equal('price' in kit,false,id);
    assert.doesNotMatch(kit.bundle+kit.benefit,/[¥￥]|[\d,]+\s*元/);
  }
  assert.equal(kits.p4used.tier,'1k-3k');
  assert.equal(kits.p4.tier,'3k-5k');
  assert.equal(kits.p4creator.tier,'3k-5k');
});

test('travel and video distinguish Pocket 4 editions, mirrorless kits and long lenses',()=>{
  assert.deepEqual(select(0,1,0,0).models,['dji-pocket-4','fuji-xt20','olympus-em5-ii']);
  assert.equal(kits.p4used.condition,'used');
  assert.ok(select(0,2,0,0).kits.includes('p4'));
  assert.ok(select(4,2,0,0).kits.includes('p4creator'));
  assert.equal(kits.p4.condition,'new');
  assert.ok(select(1,3,0,0).models.includes('fuji-xm5'));
  assert.ok(select(5,1,0,0).kits.includes('em5long'));
  assert.ok(select(6,0,0,0).models.every(id=>id.startsWith('gopro-')));
  assert.match(select(6,5,1,1).type,/场边/);
  assert.notDeepEqual(select(0,1,0,0).kits,select(0,1,2,0).kits);
  assert.notDeepEqual(select(0,1,0,0).kits,select(0,1,0,2).kits);
});

test('the decision chapter includes a personal account and the catalog reflects the revised guide',()=>{
  const guides=JSON.parse(readFileSync(new URL('../apps/web/src/data/lab/guides.json',import.meta.url),'utf8'));
  const camera=guides.find((item:{id:string})=>item.id==='camera');
  assert.doesNotMatch(JSON.stringify(camera),/验机清单|二手验机/);
  assert.equal('checklist' in data,false);
  assert.ok(data.decisionSteps.length && data.decisionTable.length && data.personalStory.title);
  const story=data.personalStory.paragraphs.join('\n');
  for(const model of ['Z30','Z50 II','A7C II','Pocket 4'])assert.ok(story.includes(model),model);
});

test('guide assets and model ids are valid across all device types',()=>{
  assert.equal(new Set(cameras.map(c=>c.id)).size,cameras.length);
  assert.equal(data.deviceTypes.length,4);
  assert.ok(data.recorders.every((c:CameraItem)=>c.bodyType==='gimbal'||c.bodyType==='action'));
  assert.ok(data.cameras.every((c:CameraItem)=>c.bodyType!=='gimbal'&&c.bodyType!=='action'));
  for(const c of cameras){
    const path=new URL('../apps/web/public'+c.image,import.meta.url);
    assert.ok(readFileSync(path).length>0,c.id);
    if(c.bodyType==='action'||c.bodyType==='gimbal'){
      assert.equal(c.lensType,'fixed');
      assert.equal(c.hasEVF,false);
      assert.match(readFileSync(path,'utf8'),/viewBox="0 0 800 600"/);
    }
  }
});
