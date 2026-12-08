import data from './guide-data.json';
import {kits,kitIds,type BudgetTier} from './camera-kits';
export type BrandName = 'Sony'|'Canon'|'Nikon'|'Fujifilm'|'Panasonic'|'OM SYSTEM'|'Ricoh'|'Leica'|'Hasselblad'|'DJI'|'GoPro'|'Insta360';
export type SensorFormat='1/1.3-inch'|'1/1.9-inch'|'1-inch'|'M43'|'APS-C'|'FullFrame'|'MediumFormat';
export type {BudgetTier};
export interface CameraPlacement {budgetTier:BudgetTier;condition:'new'|'used';edition?:string;summary:string;caution:string}
export interface CameraItem {id:string;brand:BrandName;name:string;alias?:string;sensor:SensorFormat;lensType:'fixed'|'interchangeable';bodyType:'mirrorless'|'dslr'|'compact'|'gimbal'|'action';hasEVF:boolean;hasMechanicalShutter?:boolean;image:string;depictedModel?:string;placements:CameraPlacement[]}
export const guide=data;
// The print studio consumes only the original bodies with matching rear photographs.
export const cameras=data.cameras as CameraItem[];
export const guideCameras=[...data.recorders,...cameras] as CameraItem[];
export const sensorNames:Record<SensorFormat,string>={'1/1.3-inch':'1/1.3 英寸','1/1.9-inch':'1/1.9 英寸','1-inch':'1 英寸',M43:'M4/3','APS-C':'APS-C',FullFrame:'全画幅',MediumFormat:'中画幅'};
export function deviceLabel(camera: CameraItem) {
  switch (camera.bodyType) {
    case 'gimbal': return '口袋云台相机';
    case 'action': return '运动相机';
    case 'compact': return '便携固定镜头相机';
    default: return sensorNames[camera.sensor] + (camera.bodyType==='dslr'?' 单反':' 微单');
  }
}

// These models have no matching product photograph in the site archive.
const extraModels:Record<string,[string,string,boolean]>={
  'nikon-d3100':['Nikon D3100','APS-C 单反',false],
  'canon-550d':['Canon EOS 550D','APS-C 单反',false],
  'nikon-d3300':['Nikon D3300','APS-C 单反',false],
  'panasonic-fz35':['Panasonic LUMIX FZ35','长焦一体机',true],
  'canon-sx30':['Canon PowerShot SX30 IS','长焦一体机',true],
  'fuji-s4500':['Fujifilm FinePix S4500','长焦一体机',true],
  'gopro-hero7':['GoPro HERO7 Black','运动相机',false],
  'gopro-hero8':['GoPro HERO8 Black','运动相机',false],
  'gopro-hero9':['GoPro HERO9 Black','运动相机',false],
  'dji-action-6':['DJI Osmo Action 6','运动相机',false],
  'dji-osmo-360':['DJI Osmo 360','全景相机',false],
  'insta360-x5':['Insta360 X5','全景相机',false],
};
export function budgetCards(tier:string){
  const offers=kitIds.filter(id=>kits[id].tier===tier).map(id=>{
    const kit=kits[id];
    const camera=guideCameras.find(c=>c.id===kit.model);
    const [name,type,hasEVF]=camera?[camera.name,deviceLabel(camera),camera.hasEVF] as const:extraModels[kit.model];
    return {id,kit,camera,name,type,hasEVF};
  });
  const models=new Set(offers.map(o=>o.kit.model));
  // Keep the older body-only gallery distinct from complete-kit prices.
  const others=guideCameras.flatMap(camera=>models.has(camera.id)?[]:camera.placements
    .filter(p=>p.budgetTier===tier).map(placement=>({camera,placement})));
  return {offers,others,count:new Set([...models,...others.map(o=>o.camera.id)]).size};
}

export const chapters=[
  ['finder','01','选机助手','Find Your First Camera'],
  ['types','02','相机类型','CAMERA TYPES'],
  ['sensor','03','认识画幅','SENSOR FORMAT'],
  ['brands','04','品牌生态','CAMERA ECOSYSTEMS'],
  ['genres','05','按题材选','GENRE-BASED CHOICE'],
  ['budget','06','预算选机','BUDGET GUIDE'],
  ['checklist','07','二手验机','SECOND-HAND CHECKLIST'],
  ['decision','08','最终决策','DECISION FRAMEWORK'],
] as const;
export const headings=Object.fromEntries(chapters.map(([id,n,,en])=>[id,n+' / '+en]));
