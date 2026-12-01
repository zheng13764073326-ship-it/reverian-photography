import {newSheet,openPage,pageDesign,samplePhoto,type Catalog,type Sheet,type TemplateId} from './model';

interface Spread {template:TemplateId; title:string; samples:number[]}
interface Album {id:string; name:string; series:string; color:string; spreads:Spread[]}
export const albums:Album[]=[
 {id:'tideline',name:'沿海散页',series:'厦门 · 海岸手记',color:'#faf8f1',spreads:[
  {template:'cover',title:'沿海散页',samples:[0]},{template:'pair',title:'潮线与港湾',samples:[7,4]},{template:'finder',title:'海岸弧线',samples:[0]}]},
 {id:'lake',name:'洱海的光',series:'大理 · 风景摄影书',color:'#f4f3ee',spreads:[
  {template:'cover',title:'洱海的光',samples:[5]},{template:'pair',title:'水岸之间',samples:[3,6]},{template:'note',title:'水中的秋色',samples:[3]}]},
 {id:'index',name:'漫游影像目录',series:'四城 · 旅行索引',color:'#ffffff',spreads:[
  {template:'contents',title:'漫游影像目录',samples:[2,6,1,0]},{template:'contact',title:'路过四座城',samples:[0,1,2,3]},{template:'pair',title:'山与海',samples:[5,7]}]},
 {id:'colors',name:'水岸色谱',series:'从原片取色',color:'#f7f4ec',spreads:[
  {template:'palette',title:'水岸色谱',samples:[3]},{template:'palette',title:'晚霞色样',samples:[4]},{template:'palette',title:'浅海色样',samples:[0]}]},
 {id:'diary',name:'字与街角',series:'城市 · 摄影随笔',color:'#f8f6f2',spreads:[
  {template:'essay',title:'仰望双塔',samples:[2]},{template:'pair',title:'在路上',samples:[2,6]},{template:'essay',title:'树下的相遇',samples:[6]}]},
 {id:'field',name:'取景器旁',series:'机背与拍摄注脚',color:'#f9f7f1',spreads:[
  {template:'finder',title:'海岸弧线',samples:[0]},{template:'note',title:'驶过白灯塔',samples:[1]},{template:'contact',title:'海面上的光',samples:[4,7,1,0]}]}
];
export const albumProof=(album:Album,index:number)=>'/images/print-studio/albums/'+album.id+'-'+(index+1)+'.webp';
export function newAlbum(album:Album,catalog:Catalog,index=0):Sheet{
 const pages=album.spreads.map(spread=>{
  const page=pageDesign(newSheet(spread.template,catalog));
  page.title=spread.title;page.signature=album.series;page.color=album.color;
  page.showCamera=spread.template==='finder'||spread.template==='note';
  page.photos=page.photos.map((photo,i)=>spread.samples[i]===undefined?photo:samplePhoto(catalog.samples[spread.samples[i]]));
  return page;
 });
 for(const page of pages){page.width=pages[0].width;page.height=pages[0].height;}
 const project=newSheet(pages[0].template,catalog);project.name=album.name;
 return openPage(project,pages,Math.min(pages.length-1,Math.max(0,index)));
}
