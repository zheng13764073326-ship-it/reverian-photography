import data from './guide-data.json';
export type BrandName = 'Sony'|'Canon'|'Nikon'|'Fujifilm'|'Panasonic'|'OM SYSTEM'|'Ricoh'|'Leica'|'Hasselblad'|'DJI'|'GoPro'|'Insta360';
export type SensorFormat='1/1.3-inch'|'1/1.9-inch'|'1-inch'|'M43'|'APS-C'|'FullFrame'|'MediumFormat';
export type BudgetTier='1k-3k'|'3k-5k'|'5k-8k'|'8k-12k'|'12k+';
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
