import type {BudgetTier} from '../data/guide01CameraData';

export const questions = [
  {label:'主要拍摄需求', options:['日常生活与旅行','人像与写真','风光与建筑','街头与人文','Vlog 与视频创作','动物与远距离拍摄','户外运动','系统学习摄影']},
  {label:'整套器材预算', options:['1000 元以内','1000–3000 元','3000–5000 元','5000–8000 元','8000–12000 元','12000 元以上']},
  {label:'摄影基础', options:['完全没有基础','愿意学习基础摄影知识','已有一定摄影经验']},
  {label:'便携性需求', options:['希望能够随身携带','可以接受一定重量','画质与创作能力优先']},
] as const;

type Option<I extends 0|1|2|3> = (typeof questions)[I]['options'][number];
export type Answers = [Option<0>, Option<1>, Option<2>, Option<3>];

interface Choice {
  type:string;
  models:string[];
  reason:string;
  caution:string;
  tier:BudgetTier;
  rental?:boolean;
}

// The budget is a ceiling for the kit. Link to the models' actual band, even if lower.
export function recommendCamera([need,budget,skill,carry]:Answers):Choice {
  const level=questions[1].options.indexOf(budget);
  const novice=skill==='完全没有基础', experienced=skill==='已有一定摄影经验';
  const light=carry==='希望能够随身携带', quality=carry==='画质与创作能力优先';
  const pick=(tier:BudgetTier,type:string,models:string[],reason:string,caution:string):Choice=>({tier,type,models,reason,caution});
  const low:BudgetTier='1k-3k', mid:BudgetTier='3k-5k', upper:BudgetTier='5k-8k';
  const phone=pick(low,'先用手里的手机',[],
    '如果手机已经能拍出喜欢的照片，先带它拍一周。试试靠近窗边、改变距离，再看看最常错过什么。',
    '暗光、远摄与自然虚化是常见限制。等需求明确，再看下一档，记得给镜头留预算。');
  if (level===0) {
    if (need==='户外运动' || need==='动物与远距离拍摄' || need==='Vlog 与视频创作') {
      const sport=need==='户外运动', wildlife=need==='动物与远距离拍摄';
      return {...pick(low, sport?'先租一台运动相机':wildlife?'先租微单与长焦镜头':'先用手机试拍，或短租口袋云台',
        [sport?'dji-action-5-pro':wildlife?'nikon-z50':'dji-pocket-3'],
        sport?'一次骑行就能试出支架位置和增稳效果。':wildlife?'先租一套带长焦的器材，看看多长的焦距才能拍清远处的动物。':'用手机录一段边走边讲的视频，再试试云台能改善多少。',
        '这些机型只供试租比较，购买超出当前预算。租前核对配件、押金与损坏责任。'),rental:true};
    }
    return phone;
  }
  if (need==='户外运动') {
    return pick(low,'运动相机',light?['dji-action-5-pro','gopro-hero13']:['dji-action-5-pro','insta360-ace-pro-2','gopro-hero13'],
      '第一人称记录先看佩戴和固定方式。运动增稳适合骑行和滑雪，徒步时也能腾出双手。',
      '预留支架与存储预算。下水前核对密封、防水深度和使用条件，二手设备先检测。');
  }
  if (need==='动物与远距离拍摄') {
    if (level===1) return {...pick(low,'先试租微单与长焦镜头',['nikon-z50','sony-a6000'],
      '拍鸟和远处的动物，镜头能否够到主体比单买机身更重要。先借或租一套试拍。','清单中是二手机身，配齐长焦可能超出预算。'),rental:true};
    const fast=level>=4 && !light;
    return pick(fast?upper:level===2?low:mid,'APS-C 微单与远摄变焦',fast?['canon-r7','sony-a6700']:level===2?['nikon-z50','sony-a6100']:['canon-r10','sony-a6400'],
      light?'轻量机身配一支小型远摄变焦，徒步时更容易随身携带。':'把预算先留给长焦镜头，再试机身的连续对焦与连拍。',
      '核对卡口、镜头重量和整套报价。小动物离得很远时，入门变焦也可能不够长。');
  }
  if (need==='Vlog 与视频创作') {
    if (level>=2 && !light && (quality||experienced)) {
      return pick(level>=4?upper:mid,'视频微单',level>=4?['fuji-xs20','sony-zv-e10-ii']:['sony-zv-e10'],
        '固定机位讲解或拍产品，换镜头可以控制取景和景深，也方便外接收音。','算上镜头、支架和麦克风。长录先试散热，颠簸路段固定拍摄更适合运动相机。');
    }
    return pick(low,'口袋云台相机',level===1?['dji-pocket-3']:['dji-pocket-4','dji-pocket-3'],
      '边走边讲时，机械云台能减少晃动，智能跟拍让一个人也容易入镜。以录像为主，Pocket 3 就值得先试。',
      '固定广角不擅长远摄。户外口播要留收音预算，骑行固定机位可改选运动相机。');
  }
  if (need==='日常生活与旅行' && !quality && novice) {
    return pick(low,'口袋云台或便携固定镜头相机',
      level===1?['dji-pocket-3','sony-rx100-iii']:['dji-pocket-4','sony-rx100-iii'],
      '走着拍视频，云台能稳住画面。更爱拍照片，带变焦的便携机取景更灵活。轻巧顺手，才容易天天带出门。',
      '云台的广角很难拉近远景。偏爱照片且手机直出已经满意，也可以先不添器材。');
  }
  if (need==='人像与写真' && novice && !quality) {
    if (level===1) return phone;
    return pick(low,'手机或口袋云台相机',['dji-pocket-4'],
      '拍亲友日常，用熟悉的手机就很方便。还想记录人物和旅行环境、拍一段同行视频，可以试 Pocket 4。',
      '固定广角靠太近容易改变脸部比例。专业写真需要控制景深和透视时，优先试微单与人像定焦。');
  }
  if ((need==='街头与人文'||need==='日常生活与旅行'||need==='风光与建筑') && light) {
    const fixed=level>=2 && !novice;
    return pick(fixed?mid:low,'便携固定镜头相机',fixed?['ricoh-gr-iii']:['sony-rx100-iii'],
      fixed?'随身带一台广角定焦，拍街道、建筑和身边的生活，举起就能取景。':'小巧的内置变焦能兼顾街景与细节，出门不用挑镜头。',
      fixed?'固定视角无法光学拉近远景，先试是否习惯。二手要查进灰和防抖。':'老机型要检查电池、镜头伸缩和对焦，远摄能力有限。');
  }
  const portrait=need==='人像与写真', landscape=need==='风光与建筑', street=need==='街头与人文';
  const advanced=level>=4 && !light && (quality||experienced);
  const tier=advanced?upper:level>=3?mid:low;
  const models=advanced?(portrait?['canon-r50','fuji-xs20']:['nikon-z50-ii','fuji-xs20']):
    tier===mid?(light?['sony-a6400']:['canon-r10','sony-a6400']):
    level===1?['sony-a6000']:['sony-a6100','nikon-z50'];
  return pick(tier, light?'轻量 APS-C 微单':'APS-C 微单',models,
    portrait?'日常人物可以用手机。拍写真时，眼部对焦和一支合适的人像定焦更方便你控制背景与人物比例。':
    landscape?'用标准变焦的广角端练习构图和校正水平，之后再按空间需要添广角镜头。':
    street?'配一支小定焦，步行时能迅速取景，也能保留换镜头的余地。':
    need==='系统学习摄影'?'一支套头就能练习光圈、快门与焦距。熟悉自己的拍摄习惯后，再决定下一支镜头。':
    '一支轻便变焦就能从宽街拍到窗边的细节，照片和视频都可以尝试。',
    (level===1?'优先找含套头的二手组合，超预算就先借用。':'先核对含镜头的总价。')+
    (portrait?'大光圈定焦需要额外预算。':novice?'先从自动模式开始，逐项熟悉设置。':'带着常用镜头试握，确认整套重量能接受。'));
}
