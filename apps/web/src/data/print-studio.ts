import prompts from './lab/prompts.json';
import {cameras} from './guide01CameraData';
import type {Catalog,Material,Sample} from '../lib/print-studio/model';
const samples:Sample[]=['coastal-atlas','lighthouse-stamp','architecture-archive','autumn-journal','rainy-harbor','water-whale','hyrule-journey','travel-magnet'].map(id=>{
 const photo=prompts.find(p=>p.id===id)!.original;
 return {src:photo.src,thumb:photo.preview,title:photo.title,alt:photo.alt,...(id==='coastal-atlas'?{exposure:{camera:'Sony α7C II',focal:'80',aperture:'11',shutter:'1/500',iso:'100'}}:{})};
});
const rear='/images/print-studio/lumix-gh5-back.webp';
// Rear photograph by Bautsch, CC0: https://commons.wikimedia.org/wiki/File:Panasonic.Lumix.DC-GH5.back.jpg
const materials:Material[]=[
 {id:'gh5-closed',name:'LUMIX GH5 · 机背',brand:'Panasonic',image:rear,back:'closed'},
 {id:'gh5-open',name:'LUMIX GH5 · 翻转屏',brand:'Panasonic',image:rear,back:'open'},
 ...cameras.filter(c=>c.image&&!c.depictedModel).map(c=>({id:c.id,name:c.name,brand:c.brand,image:c.image}))
];
export const catalog:Catalog={samples,materials};
