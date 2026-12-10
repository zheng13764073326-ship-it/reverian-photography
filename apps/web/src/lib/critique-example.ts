import {meanCritiqueScore,type CritiqueReport,type CritiqueTone} from './critique-contract';

export function exampleCritique(tone:CritiqueTone,t:(source:string)=>string):CritiqueReport {
 const direct=tone==='direct';
 const dimensions={composition:7.8,lighting:7.5,color:8.3,mood:8.0};
 return {
  score:meanCritiqueScore(dimensions),dimensions,
  verdict:t(direct?"先看到的是港灯，小船得看第二眼。船和灯之间那道暗水值得留。":"码头的灯把目光带到前景的小船，船身的暗部还可以再留一点细节。"),
  analysis:{
   composition:t(direct?"下方的小船贴近底边，好在船头前还留有水面。":"下方的小船横在水上，和后方的码头拉开了距离。"),
   lighting:t(direct?"右边一排港灯抢眼，前景的船身暗了一截。":"右侧的码头灯很亮，水面还留着几道倒影。"),
   color:t(direct?"上方的红云已经够浓，再加饱和会盖过港灯。":"上方的橙红云带和下方蓝紫的海面互相呼应。"),
   mood:t(direct?"下方那艘暗船让人停一下，否则满眼都是灯。":"前景小船静静横着，身后的码头却还亮着灯。"),
  },
  highlights:[t("保留船身两侧的水面，小船才有余地。"),t("保留云底那道红，它接住了码头的暖光。")],
  suggestions:[t(direct?"顶边裁掉少许灰云，别从底边再挤小船。":"试着从顶部裁掉一小条灰云，再比较晚霞的分量。"),t(direct?"在码头灯一带轻压高光，留住灯下的倒影。":"只在前景船身略提阴影，水面仍留暗。")],
 };
}
