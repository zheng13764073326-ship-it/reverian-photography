import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {essayCatalog,essayHref,validateEssay} from '../apps/web/src/lib/essay-catalog.ts';
const first=JSON.parse(await readFile(new URL('../apps/web/src/data/essays/01-a-generation-without-meaning.json',import.meta.url),'utf8'));
const secondIssue=JSON.parse(await readFile(new URL('../apps/web/src/data/essays/02-before-2027-opening-bell.json',import.meta.url),'utf8'));
test('new essay data gets its own stable route and sorts ahead without changing existing content',()=>{
 const second={...first,id:'second-essay',issueNumber:'NO. 02',date:'2026-12-01'};
 const input=[first,second],snapshot=JSON.stringify(input),catalog=essayCatalog(input);
 assert.equal(catalog[0].id,'second-essay');assert.equal(essayHref(catalog[0]),'/essays/second-essay/');
 assert.equal(essayHref(catalog[1]),'/essays/a-generation-without-meaning/');assert.equal(JSON.stringify(input),snapshot);
});
test('second issue validates as a text-only memo sorted ahead of NO. 01',()=>{
 const catalog=essayCatalog([first,secondIssue]);
 assert.equal(catalog[0].id,'before-2027-opening-bell');
 assert.equal(catalog[0].issueNumber,'NO. 02');
 assert.equal(catalog[0].coverImage,undefined);
 assert.equal(catalog[0].layout,'memo');
 assert.equal(catalog[0].content[0].type,'list');
 assert.equal('items' in catalog[0].content[0]?catalog[0].content[0].items.length:0,8);
 assert.equal(catalog[1].id,'a-generation-without-meaning');
 assert.equal(catalog[1].title,'人的剩余价值');
});
test('invalid or colliding essay URLs and dates fail the build instead of silently hiding an article',()=>{
 assert.throws(()=>essayCatalog([first,first]),/Duplicate/);
 for(const patch of [{id:'../about'},{id:'two',issueNumber:first.issueNumber}])assert.throws(()=>essayCatalog([first,{...first,...patch}]));
 assert.throws(()=>validateEssay({...first,date:'2026-02-30'}),/date/);
 assert.throws(()=>validateEssay({...first,readTime:0}),/readTime/);
 assert.throws(()=>validateEssay({...first,coverImage:{...first.coverImage,sideNote:{heading:'旁注',paragraphs:[]}}}),/coverImage/);
 assert.throws(()=>validateEssay({...first,coverImage:{...first.coverImage,src:'../../private.jpg'}}),/coverImage/);
 assert.throws(()=>validateEssay({...first,content:[{type:'html',text:'<script>alert(1)</script>'}]}),/Unknown/);
});
test('first issue preserves the requested image placements and prose boundaries',()=>{
 const essay=validateEssay(first),blocks=essay.content;
 assert.equal(essay.coverImage.src,'01/cover.png');assert.equal(essay.coverImage.caption,undefined);assert.equal(blocks.filter(b=>b.type==='heading').length,5);
 const firstImage=blocks.findIndex(b=>b.type==='image'&&b.src==='01/photo-1.jpg');
 const secondImage=blocks.findIndex(b=>b.type==='image'&&b.src==='01/photo-2.jpg');
 assert.deepEqual(blocks[firstImage+1],{type:'heading',text:'四、时代的断层'});
 assert.equal(secondImage,blocks.length-1);
 assert.equal(blocks[firstImage].type,'image');
 assert.equal('sideNote' in blocks[firstImage]?blocks[firstImage].sideNote?.heading:'','拍摄于澳门 / 发财树');
 const sunset='人工智能可以生成一场完美的日落，却无法替我度过那个黄昏。';
 assert.deepEqual(blocks.filter(b=>'text' in b&&b.text.includes(sunset)),[
  {type:'paragraph',text:'我仍然愿意在凌晨出发，等待一场不一定会出现的日出；愿意穿过陌生的街巷，在旅途中消耗那些看似毫无效率的时间。'+sunset}
 ]);
 assert.equal(blocks[0].type,'paragraph');assert.equal('text' in blocks[0]?blocks[0].text:'','2026 年 11 月 28 日，凌晨 1:35，上海。');
 assert.deepEqual(blocks.filter(block=>block.type!=='image').at(-1),{type:'paragraph',text:'而我还生活在那个熟悉的时代里。'});
});
