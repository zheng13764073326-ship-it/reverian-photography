import {budgetCards, deviceLabel, type BudgetTier} from './guide01CameraData';
import type {KitId} from './camera-kits';

export interface GuideCard {
  model: string;
  name: string;
  kit?: KitId;
  condition: 'used' | 'new';
  evf: boolean;
  bodyOnly?: boolean;
  image?: string;
  depicted?: string;
  bundle: string;
  benefit: string;
  caution?: string;
}

const additionalPhotos = new Set([
  'nikon-d3100', 'nikon-d3300', 'canon-550d', 'canon-sx30', 'panasonic-fz35',
  'gopro-hero7', 'gopro-hero8', 'gopro-hero9', 'dji-action-6', 'dji-osmo-360', 'insta360-x5',
]);

const featured: Record<BudgetTier, KitId[]> = {
  'under-1k': ['d3100','fz','h9'],
  '1k-3k': ['p4used','xt20','em5'],
  '3k-5k': ['z30','p4','xt30'],
  '5k-8k': ['xm5','r50','s5'],
  '8k-12k': ['xt50','a6700','r8'],
  '12k+': ['a7c2','xt5','z6iii'],
};

export function guideCards(tier: BudgetTier): GuideCard[] {
  const {offers,others} = budgetCards(tier);
  const rank = (id: KitId) => featured[tier].includes(id) ? featured[tier].indexOf(id) : featured[tier].length;
  const sets = offers.sort((a,b) => rank(a.id)-rank(b.id)).map(({id,kit,name,camera,hasEVF}) => ({
    model: kit.model, name, kit: id, condition: kit.condition, evf: hasEVF,
    image: camera?.image ?? (additionalPhotos.has(kit.model) ? '/images/cameras/'+kit.model+'.webp' : undefined),
    depicted: camera?.depictedModel ?? (kit.model==='panasonic-fz35' ? 'LUMIX FZ38' : undefined),
    bundle: kit.bundle, benefit: kit.benefit,
  }));
  return [...sets, ...others.map(({camera,placement}) => ({
    model: camera.id, name: camera.name, condition: placement.condition, evf: camera.hasEVF,
    image: camera.image, depicted: camera.depictedModel, bodyOnly: camera.lensType==='interchangeable',
    bundle: placement.edition || deviceLabel(camera),
    benefit: placement.summary, caution: placement.caution,
  }))];
}

export const brandNotes: Record<string, [string,string,string]> = {
  Sony: ['拍走动的人时追焦省心，镜头也好配。','连续追焦','副厂镜头'],
  Canon: ['拍人像容易上手，老 EF 镜头也有转接的余地。','人像肤色','握持手感'],
  Nikon: ['从第一支套头到风光广角，Z 系统的选择很宽。','风光细节','Z 卡口'],
  Fujifilm: ['带一支小定焦出门，用胶片模拟选下今天的色调。','胶片模拟','轻便定焦'],
  Panasonic: ['想兼顾照片和视频，可以从防抖和录制功能看起。','机身防抖','视频录制'],
  'OM SYSTEM': ['徒步拍鸟时，轻巧的长焦组合尤其值得一试。','轻量长焦','户外防护'],
  Ricoh: ['GR 能放进口袋，单手就能抓住街头的一瞬。','随身街拍','快拍对焦'],
  DJI: ['把相机握在手里、装上车把，或拍下四周，各有对应的系列。','云台走拍','运动增稳'],
  Leica: ['喜欢旁轴取景的人可以先试 M，偏爱固定镜头则看 Q。','旁轴取景','固定镜头'],
  Hasselblad: ['拍静物或慢慢等一束风景光时，中画幅留得下细节。','中画幅','自然色彩'],
};
