export const MAX_CRITIQUE_BYTES=200_000;
export const CRITIQUE_DIMENSIONS=['composition','lighting','color','mood'] as const;
export const CRITIQUE_LABELS={composition:'取景与重心',lighting:'明暗层次',color:'色彩冷暖',mood:'画面余味'};
export const CRITIQUE_TONES={gentle:'温和探讨',direct:'直言挑刺'} as const;
export type CritiqueTone=keyof typeof CRITIQUE_TONES;
type Dimension=typeof CRITIQUE_DIMENSIONS[number];
export interface CritiqueReport {
 score:number;verdict:string;
 dimensions:Record<Dimension,number>;
 analysis:Record<Dimension,string>;
 highlights:[string,string];suggestions:[string,string];
}
export function meanCritiqueScore(dimensions:Record<Dimension,number>){return Math.round(CRITIQUE_DIMENSIONS.reduce((sum,key)=>sum+dimensions[key],0)/CRITIQUE_DIMENSIONS.length*10)/10;}
export const STIFF_CRITIQUE_COPY=/增强层次感|增強層次感|突出主[体體]|提升氛[围圍]|提升氣氛|整体很好|光线很好|颜色很好|色彩很好|提高深度感|增加深度感|提高情绪感|图像|该照片|营造出一种|增添了色彩和深度感|社区感|自然与人文(?:和谐)?融合|和谐统一|令人印象深刻|岁月静好|光影交错|相映成趣|层次分明|传递出一种/;
export function validateCritique(value:unknown,requireChinese=true):CritiqueReport {
 const p=value as Record<string,unknown>;
 const score=(v:unknown)=>{const n=typeof v==='number'?v:typeof v==='string'&&/^\d+(\.\d+)?$/.test(v)?Number(v):NaN;if(!Number.isFinite(n)||n<0||n>10)throw Error('Invalid score');return Math.round(n*10)/10;};
 const text=(v:unknown,max:number)=>{if(typeof v!=='string'||!v.trim()||[...v.trim()].length>max||/根据当前照片写|25字以内的|一句话克制总评|具体画面亮点[12]|具体可执行建议[12]/.test(v))throw Error('Invalid report text');if(requireChinese&&(!/[\u3400-\u9fff]/.test(v)||STIFF_CRITIQUE_COPY.test(v)))throw Error('Natural Chinese report required');return v.trim();};
 if(!p||typeof p!=='object'||!p.dimensions||typeof p.dimensions!=='object'||!p.analysis||typeof p.analysis!=='object')throw Error('Invalid report');
 const dims=p.dimensions as Record<string,unknown>,notes=p.analysis as Record<string,unknown>;
 const dimensions={} as Record<Dimension,number>,analysis={} as Record<Dimension,string>;
 for(const key of CRITIQUE_DIMENSIONS){dimensions[key]=score(dims[key]);analysis[key]=text(notes[key],requireChinese?45:600);if(requireChinese&&/^(?:构图上|構圖上|光[线線]上|色彩上|[画畫]面整[体體])/.test(analysis[key]))throw Error('Start with a visible detail');if(requireChinese&&[...analysis[key]].length<10)throw Error('Dimension note is too short');}
 const list=(v:unknown,max:number):[string,string]=>{if(!Array.isArray(v)||v.length!==2)throw Error('Invalid report list');return [text(v[0],requireChinese?max:600),text(v[1],requireChinese?max:600)];};
 return {score:meanCritiqueScore(dimensions),verdict:text(p.verdict,requireChinese?45:300),dimensions,analysis,highlights:list(p.highlights,40),suggestions:list(p.suggestions,50)};
}
export function formatCritiqueText(report:CritiqueReport,tone:CritiqueTone,mock=false,t=(s:string)=>s,url='https://reverian.cc/lab/?tab=critique',example=false){
 const heading=[t('AI 评片'),t(CRITIQUE_TONES[tone])];
 if(example)heading.push(t('示例读片'));
 else if(mock)heading.push(t('本地示例 · 非 AI 分析'));
 return [
  heading.join(' · '),report.verdict,
  t('画面完成度')+' '+meanCritiqueScore(report.dimensions).toFixed(1)+' / 10','',
  ...CRITIQUE_DIMENSIONS.flatMap(key=>[t(CRITIQUE_LABELS[key])+' · '+report.dimensions[key].toFixed(1)+' / 10',report.analysis[key],'']),
  t('值得保留的地方'),...report.highlights.map(note=>'• '+note),'',
  t('后期与重拍建议'),...report.suggestions.map((note,i)=>(i+1)+'. '+note),'',url,
 ].join('\n');
}
