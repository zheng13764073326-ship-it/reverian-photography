import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {questions, recommendCamera, type Answers} from '../apps/web/src/lib/camera-finder.ts';
import type {CameraItem} from '../apps/web/src/data/guide01CameraData.ts';

const data=JSON.parse(readFileSync(new URL('../apps/web/src/data/guide-data.json',import.meta.url),'utf8'));
const cameras:CameraItem[]=[...data.recorders,...data.cameras];
const [needs,budgets,skills,weights]=questions.map(q=>q.options);
const select=(a:number,b:number,c:number,d:number)=>recommendCamera([needs[a],budgets[b],skills[c],weights[d]] as Answers);

test('all finder combinations point to available model cards without exceeding the selected tier',()=>{
  let count=0;
  for(const need of needs) for(const budget of budgets) for(const skill of skills) for(const carry of weights){
    const result=recommendCamera([need,budget,skill,carry] as Answers);
    const tier=data.budgets.findIndex((b:{id:string})=>b.id===result.tier);
    assert.ok(tier>=0 && tier<4);
    assert.ok(result.type && result.reason && result.caution);
    assert.ok(result.models.length<=3 && (result.models.length || result.type.includes('手机')));
    assert.ok(result.rental || !result.models.length || tier<questions[1].options.indexOf(budget as Answers[1]));
    for(const id of result.models) {
      assert.ok(cameras.find(c=>c.id===id)?.placements.some(p=>p.budgetTier===result.tier),id);
    }
    count++;
  }
  assert.equal(count,432);
});

test('the finder distinguishes everyday portraits, learning, video, telephoto and sport',()=>{
  assert.deepEqual(select(2,0,0,0).models,[]);
  assert.ok(select(1,3,0,0).models.includes('dji-pocket-4'));
  assert.match(select(1,3,2,2).type,/微单/);
  assert.match(select(7,2,0,0).type,/微单/);
  assert.match(select(3,3,1,0).type,/固定镜头/);
  assert.match(select(4,4,0,0).type,/云台/);
  assert.match(select(4,4,2,2).type,/微单/);
  assert.equal(select(5,1,0,0).rental,true);
  assert.equal(select(6,5,1,1).tier,'1k-3k');
  assert.match(select(6,5,1,1).type,/运动相机/);
});

test('guide assets, model ids and checklist ids are valid across all device types',()=>{
  assert.equal(new Set(cameras.map(c=>c.id)).size,cameras.length);
  assert.equal(data.deviceTypes.length,4);
  assert.ok(data.recorders.every((c:CameraItem)=>c.bodyType==='gimbal'||c.bodyType==='action'));
  assert.ok(data.cameras.every((c:CameraItem)=>c.bodyType!=='gimbal'&&c.bodyType!=='action'));
  assert.equal(new Set(data.checklist.map((item:{id:string})=>item.id)).size,data.checklist.length);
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
