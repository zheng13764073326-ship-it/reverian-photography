import prompts from './lab/prompts.json';
import {cameras} from './guide01CameraData';
import {cameraBacks} from './camera-backs';
import type {Catalog,Material,Sample} from '../lib/print-studio/model';
const samples:Sample[]=['coastal-atlas','lighthouse-stamp','architecture-archive','autumn-journal','rainy-harbor','water-whale','hyrule-journey','travel-magnet'].map(id=>{
 const photo=prompts.find(p=>p.id===id)!.examples[0].original;
 return {src:photo.src,thumb:photo.preview,title:photo.title,alt:photo.alt,...(id==='coastal-atlas'?{exposure:{camera:'Sony α7C II',focal:'80',aperture:'11',shutter:'1/500',iso:'100'}}:{})};
});
const materials:Material[]=[
 ...cameras.filter(c=>c.image&&!c.depictedModel).map(c=>({id:c.id,name:c.name,brand:c.brand,image:c.image,rear:cameraBacks[c.id]})),
 ...(['gh5-closed','gh5-open'] as const).filter(id=>cameraBacks[id]).map(id=>({
  id,name:id==='gh5-open'?'LUMIX GH5 · 翻转屏':'LUMIX GH5',brand:'Panasonic',image:cameraBacks[id].image,rear:cameraBacks[id]
 }))
];
export const catalog:Catalog={samples,materials};
