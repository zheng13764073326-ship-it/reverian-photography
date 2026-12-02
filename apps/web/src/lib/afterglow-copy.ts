import type {Atmosphere} from './sunset.ts';

export type SkyMode = 'sunrise' | 'sunset';

export interface AfterglowCopy {
  title: string;
  desc: string;
}

export type ScoreTier = 'poor' | 'weak' | 'fair' | 'good' | 'epic';

export const SCORE_COPIES: Record<ScoreTier, Record<SkyMode, AfterglowCopy[]>> = {
  poor: {
    sunrise: [
      { title: '多睡一会', desc: '云层把天际遮严了，清晨大概率只有寻常灰调。不用定闹钟。' },
      { title: '天色未开', desc: '低云与水汽偏重，光线很难透出云底。今天适合睡到自然醒。' },
      { title: '清晨平静', desc: '天空没什么波澜，不必早起赶场，把精力留给接下来的白昼。' },
    ],
    sunset: [
      { title: '今日休整', desc: '云况沉闷，烧起来的机会微乎其微。把快门和兴致留给下一次。' },
      { title: '天色安静', desc: '地平线附近缺少透光口，入夜前大概只是平淡的冷灰。' },
      { title: '不必赴约', desc: '今天的天空没什么起伏，安心忙完手头的事，早点回家就好。' },
    ],
  },
  weak: {
    sunrise: [
      { title: '只有微光', desc: '东方天边或许会泛起一点淡橘，转瞬即逝。若刚好醒着，顺眼看看就好。' },
      { title: '随缘一瞥', desc: '云层分布不算理想，不必专程赶机位，路过窗边时抬头看一眼便够了。' },
      { title: '浅淡天光', desc: '成片染色的机会不高，但天色初亮时，地平线偶尔会透出一点清浅暖意。' },
    ],
    sunset: [
      { title: '天边余暖', desc: '成片染色的条件不足，但太阳落下去的几分钟，远方可能漏出一点浅暖。' },
      { title: '不必远行', desc: '云况有些犹豫，未必能撑起整片天。如果在户外，顺路抬头看看就行。' },
      { title: '克制的黄昏', desc: '没有浓烈的晚霞，只剩一层很薄的暖色压在楼宇后面，淡淡收尾。' },
    ],
  },
  fair: {
    sunrise: [
      { title: '局部透光', desc: '算不上满天朝霞，但天色刚亮的那一刻，低空或许能等到干净的冷暖过渡。' },
      { title: '就近看一眼', desc: '站在出片与平淡的临界点。如果起得来，去附近开阔处碰碰运气。' },
      { title: '清晨微暖', desc: '不会大面积染红，但在东方的天际线附近，有机会等到一段柔和的晨色。' },
    ],
    sunset: [
      { title: '就近等光', desc: '未必会烧遍整片天，但地平线附近有机会出现柔和的粉橘与冷蓝交界。' },
      { title: '留半小时给窗外', desc: '不必特意跑远，找一处西向少遮挡的地方，或许能等到一段清爽的余光。' },
      { title: '轻描淡写', desc: '不是大开大合的红霞，更偏清淡的暮色层次。路过开阔处，值得停步几分钟。' },
    ],
  },
  good: {
    sunrise: [
      { title: '值得早起一次', desc: '高空云层与通透度都站在你这边。趁城市还没醒，提前去挑个开阔视角。' },
      { title: '天光正在酝酿', desc: '云底大概率会被第一束光染透。提前二十分钟就位，别错过变色最快的几分钟。' },
      { title: '趁城市还没醒', desc: '中高云层与通透度配合得不错，提前出门，去开阔处接住第一缕光。' },
    ],
    sunset: [
      { title: '带上相机出门', desc: '云层高度和透度配合得不错，太阳贴近地平线前后，天空很可能会泛出漂亮层次。' },
      { title: '提前去占位', desc: '出现明显染色的机会很大。找一处有水面或远景的开阔地，等光从云底漫上来。' },
      { title: '把归途走慢一点', desc: '今晚的天色有戏。太阳落下后别急着收摊，余光烧进云层往往在最后十分钟。' },
    ],
  },
  epic: {
    sunrise: [
      { title: '把清晨留给天空', desc: '难得一见的朝霞窗口，云层像铺开的画布。如果今天能早起，大概不会后悔。' },
      { title: '赴一场晨光', desc: '光路通透，中高云铺展极佳，很可能是从天际一路燃到头顶的清晨。' },
      { title: '难得的满天朝霞', desc: '云层铺展得恰到好处，光路也足够通透，很可能是这周最值得早起的清晨。' },
    ],
    sunset: [
      { title: '今晚适合抬头', desc: '少见的理想云况，光线有机会铺满半片天空。清好存储卡，往开阔处走吧。' },
      { title: '难得的满天红霞', desc: '通透度与云层结构都恰到好处。太阳落山后的十五分钟，可能是这周最动人的天色。' },
      { title: '别错过这场落日', desc: '天边留出了干净的透光口，头顶也铺好了接光的云。放下手头的事，出门看天吧。' },
    ],
  },
};

export type WeatherConditionKey =
  | 'rain_or_overcast'
  | 'low_cloud_wall'
  | 'clear_sky'
  | 'hazy_humid'
  | 'post_rain_clear'
  | 'high_cloud_canvas';

export const CONDITION_OVERRIDES: Record<WeatherConditionKey, AfterglowCopy> = {
  rain_or_overcast: {
    title: '雨雾遮天',
    desc: '云层沉重且伴随水汽，光线几乎透不出来。今天适合听雨，把相机留在防潮箱里。',
  },
  low_cloud_wall: {
    title: '低云压境',
    desc: '低空云墙有些挡光。成败全看太阳贴近地平线时，能不能从云缝里撕开一道口子。',
  },
  clear_sky: {
    title: '晴空缺云',
    desc: '天太干净，少了能接住光线的云。满天红霞难求，但能等到极利落的剪影和深邃蓝调。',
  },
  hazy_humid: {
    title: '薄雾漫天',
    desc: '空气略显浑浊，远方轮廓化在雾气里，色彩很难透亮。不如随手拍点潮湿的近景。',
  },
  post_rain_clear: {
    title: '雨歇天开',
    desc: '刚洗过的空气最通透。只要远方云层裂开一道缝，光线很容易在最后几分钟突然炸开。',
  },
  high_cloud_canvas: {
    title: '云布铺开',
    desc: '高空铺满疏密得当的云层，是最容易吃色的天然画布。留足时间等光线从橙转红。',
  },
};

function scoreTier(score:number):ScoreTier {
  if(score<=20)return 'poor';
  if(score<=40)return 'weak';
  if(score<=60)return 'fair';
  if(score<=80)return 'good';
  return 'epic';
}

interface CopyInput {
  city:string;
  date:string;
  mode:SkyMode;
  score:number;
  metrics:Pick<Atmosphere,'high'|'mid'|'low'|'rain'>;
  visibility:number|null;
  overcastAllDay:boolean;
}

function weatherCondition({score,metrics,visibility,overcastAllDay}:CopyInput):WeatherConditionKey|null {
  const {high,mid,low,rain}=metrics;
  // rain is a forecast probability (%). It cannot establish that earlier rain actually stopped.
  if(rain>=75||overcastAllDay)return 'rain_or_overcast';
  if(low>60)return 'low_cloud_wall';
  if(visibility!==null&&visibility<5000)return 'hazy_humid';
  if(high<20&&mid<20&&low<20&&rain<30&&visibility!==null&&visibility>=15000)return 'clear_sky';
  if(score>=81&&high>=30&&high<=70&&mid>=30&&mid<=70&&low<30)return 'high_cloud_canvas';
  return null;
}

export function selectAfterglowCopy(input:CopyInput):AfterglowCopy {
  const condition=weatherCondition(input);
  if(condition==='rain_or_overcast')return CONDITION_OVERRIDES[condition];
  const choices=SCORE_COPIES[scoreTier(input.score)][input.mode];
  const seed=[input.city,input.date,input.mode].join('|');
  let hash=2166136261;
  for(let i=0;i<seed.length;i++)hash=Math.imul(hash^seed.charCodeAt(i),16777619);
  const selected=choices[(hash>>>0)%choices.length];
  return condition?{title:selected.title,desc:CONDITION_OVERRIDES[condition].desc}:selected;
}
