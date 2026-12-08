import {kits,priceBands,type KitId} from '../data/camera-kits.ts';

export const questions = [
  {label:'主要拍摄需求', options:['日常生活与旅行','人像与写真','风光与建筑','街头与人文','Vlog 与视频创作','动物与远距离拍摄','户外运动','系统学习摄影']},
  {label:'整套器材预算', options:priceBands.map(b=>b.label)},
  {label:'摄影基础', options:['完全没有基础','愿意学习基础摄影知识','已有一定摄影经验']},
  {label:'便携性需求', options:['希望能够随身携带','可以接受一定重量','画质与创作能力优先']},
] as const;

type Option<I extends 0|1|2|3> = (typeof questions)[I]['options'][number];
export type Answers = [Option<0>, Option<1>, Option<2>, Option<3>];

// Lists describe suitability and editorial order only. Price comes from the kit.
const telephoto:KitId[]=[
  'sx','fz','s4500','em5long','d5300','c800','em1','z50long','g9',
  'om5long','r10long','a6400long','r7long','om1long','z50iilong','xh2s','a6700long','r7pro',
];
const pools:Record<Option<0>,KitId[]>={
  '日常生活与旅行':[
    'fz','d3100','c550','d3300','p4used','em5','xt20','m50','a6000',
    'p4','xt30','r100','a6400','z30','xm5','r50','xt30iii','z50ii','s5',
    'xt50','xs20','a6700','s5ii','a7c2','xt50pro','xt5','a7iv','z6iii',
  ],
  '人像与写真':[
    'c550','d3100','d3300','xt20','m50','em5','xt10','a6000',
    'xs10','xt30','a6400','r100','xt30iii','r50','xm5','z50ii','s5',
    'r8','xt50','xs20','a6700','s5ii','r6ii','a7iv','xt5','xt50pro','z6iii',
  ],
  '风光与建筑':[
    'd3300','d3100','c550','em5','xt20','a6000','xt10','m50',
    'z30','xt30','a6400','r100','s5','z50ii','xm5','r50',
    's5ii','xt50','a6700','xs20','xt5','z6iii','a7c2','xt50pro',
  ],
  '街头与人文':[
    'fz','d3300','c550','d3100','em5','xt10','xt20','a6000','m50',
    'xt30','xs10','a6400','z30','xt30iii','xm5','r50','z50ii',
    'xt50','a6700','xs20','r8','a7iv','xt50pro','a7c2','xt5',
  ],
  'Vlog 与视频创作':[
    'h9','h8','h7','p4used','p3','ace','m50','act5',
    'p4creator','z30','zv','a6400','xm5','zve2','s5','r50','z50ii',
    'xs20','a6700','s5ii','a7c2','z6iii','a7iv',
  ],
  '动物与远距离拍摄':telephoto,
  '户外运动':['h9','h8','h7','act5','hero','ace','act6','os360','x5',...telephoto.filter(id=>kits[id].price>5000)],
  '系统学习摄影':[
    'd3100','c550','d3300','em5','xt10','a6000','m50','xt20',
    'r100','xt30','a6400','xs10','z50ii','r50','s5','xt30iii',
    'a6700','xt50','s5ii','xs20','r8','xt5','z6iii','a7iv','a7c2',
  ],
};

type Advice=[direction:string,reason:string,caution:string];
const advice:Record<Option<0>,Advice>={
  '日常生活与旅行':['轻便的旅行相机','想把街景和同行的人都拍下来，先试一支轻巧的变焦镜头。','带上镜头再掂重量，看看能不能放进常用的包。'],
  '人像与写真':['自然光人像与日常写真','试拍一张半身像，看看肤色、背景和眼睛的清晰度。','小房间里要留够后退的距离，长焦拍全身尤其吃空间。'],
  '风光与建筑':['广角取景与风光细节','先试镜头最广的一端，看看能否收下街角整座建筑。','拍一张逆光照片，放大检查边角和暗部细节。'],
  '街头与人文':['轻便低调的街拍组合','沿熟悉的街道走一圈，试试从开机到按下快门要多久。','试试单手握持和快速对焦，留意快门声会不会打扰旁人。'],
  'Vlog 与视频创作':['适合自拍和跟拍的微单','手持自拍录一段，看看画面能否同时容下人和周围的环境。','开启电子增稳后视角可能变窄，外接收音也要单独核算。'],
  '动物与远距离拍摄':['远摄与野生动物','在常拍的距离上试试最长焦段，观察主体能占多大画面。','长焦端更需要光线，试拍时也要检查连续对焦的稳定性。'],
  '户外运动':['随身固定的运动相机','骑行、徒步时，先看固定方式、增稳效果和续航。','二手机的密封圈可能老化，下水前先检查防水状况。'],
  '系统学习摄影':['练习曝光与构图的相机','从光圈优先开始，固定机位拍几张照片，观察背景怎样变化。','试试能否顺手调整快门、光圈和感光度。'],
};
function describe(need:Option<0>,selected:KitId[],level:number):Advice{
  if(need==='日常生活与旅行'&&selected.includes('p4used')&&selected.includes('xt20')&&selected.includes('em5'))
    return ['口袋云台与轻便微单','走拍视频选 Pocket 4，喜欢胶片色彩直出可以试试 X-T20。傍晚手持拍照，E-M5 II 的五轴防抖很实用。','三套均为二手，试机时分别检查云台、镜头和机身防抖。'];
  if(need==='日常生活与旅行'&&selected.some(id=>kits[id].model==='dji-pocket-4'))
    return ['口袋云台与轻便微单','走着拍视频，Pocket 4 能稳住画面。更常拍照片，可以试试带变焦镜头的微单。','云台是固定广角，想拉近远景可选变焦套机。'];
  if(need==='Vlog 与视频创作'){
    if(level===0)return ['二手运动相机','用广角记录白天的行程，HERO9 的前屏也方便自拍。','先试录一段，检查电池、机身发热和风噪。'];
    if(selected.some(id=>kits[id].model==='dji-pocket-4'))return ['轻装走拍与口播','边走边讲可以优先试 Pocket 4，三轴云台能减轻脚步带来的晃动。','标准套装和全能套装的收音配件不同，购买前核对清单。'];
  }
  if(need==='户外运动'&&level>=3)
    return ['场边追拍与户外长焦','这三套适合站在场边追拍运动员，长焦能把远处的动作拉近。','如果要固定在头盔或车把上，选择较低预算档的运动相机更合适。'];
  if(need==='动物与远距离拍摄'&&level===0)
    return ['自带长焦的二手相机','内置大倍率变焦，适合白天拍远处静止或慢慢移动的动物。','这类老机追焦较慢，试机时检查镜头伸缩和长焦端成像。'];
  return advice[need];
}

export function recommendCamera([need,budget,skill,carry]:Answers){
  const level=questions[1].options.indexOf(budget);
  const tier=priceBands[level].id;
  const experience=questions[2].options.indexOf(skill);
  const size=questions[3].options.indexOf(carry);
  const ranked=pools[need].filter(id=>kits[id].tier===tier).map((id,index)=>{
    const kit=kits[id];
    return {id,score:index+Math.abs(kit.size-size)*1.7+Math.abs(kit.skill-experience)*1.2};
  }).sort((a,b)=>a.score-b.score);
  const selected:KitId[]=[];
  const models=new Set<string>();
  for(const {id} of ranked){
    if(models.has(kits[id].model))continue;
    selected.push(id);
    models.add(kits[id].model);
    if(selected.length===3)break;
  }
  const [type,reason,caution]=describe(need,selected,level);
  return {type,reason,caution,tier,kits:selected,models:[...models]};
}
