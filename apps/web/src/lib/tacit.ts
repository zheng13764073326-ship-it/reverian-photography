export const QUIZ_VERSION = 'reverian-2026-12-v5';
export type TacitQuestion = {
  question: string;
  options: string[];
  answers: number[];
  explanation: string;
};

// Personal answers approved by Reverian. Indices refer to the displayed options.
export const tacitQuestions: TacitQuestion[] = [
  {
    "question": "如果用一种颜色代表我的日常偏好，你觉得会是？",
    "options": [
      "落日般的橙色",
      "海雾般的蓝色",
      "旧书页的暖白",
      "雨后苔藓的森绿"
    ],
    "answers": [
      1
    ],
    "explanation": "我喜欢海雾般的蓝色。"
  },
  {
    "question": "翻看我拍下的照片，我更偏爱哪一种画面影调？",
    "options": [
      "温暖柔和的复古胶片感",
      "浓郁高反差的电影暗调",
      "明亮通透的日系清淡风",
      "极简冷峻的黑白灰"
    ],
    "answers": [
      2
    ],
    "explanation": "我更偏爱明亮通透的日系清淡风。"
  },
  {
    "question": "在陌生城市醒来，我通常会怎么开启旅途的一天？",
    "options": [
      "趁清晨人少先背相机出门逛逛",
      "睡到自然醒再去找当地早午餐",
      "严格按计划表打卡第一个景点",
      "坐在民宿窗边发呆听歌"
    ],
    "answers": [
      0
    ],
    "explanation": "我会趁清晨人少，先背相机出门逛逛。"
  },
  {
    "question": "旅行途中正准备去吃晚饭，突然遇上绝佳的日落蓝调时刻，我会？",
    "options": [
      "站在原地快速抓拍几张，绝不耽误去餐厅干饭",
      "用眼睛静静看完，不掏相机了",
      "边走边随手录一段视频",
      "立刻找机位拍完这阵光，晚饭推迟一小时也值了"
    ],
    "answers": [
      3
    ],
    "explanation": "我会先拍完这阵光，晚饭推迟一小时也值了。"
  },
  {
    "question": "如果深夜看球赛，哪组“主队与球星”最能让我瞬间精神？",
    "options": [
      "五星巴西桑巴军团 · 内马尔 & 维尼修斯",
      "潘帕斯雄鹰阿根廷 · 梅西 & 姆巴佩",
      "法兰西高卢雄鸡 · C罗 & 姆巴佩",
      "英格兰三狮军团 · 贝林厄姆 & 凯恩"
    ],
    "answers": [
      1
    ],
    "explanation": "我支持阿根廷，也喜欢梅西和姆巴佩。"
  },
  {
    "question": "闲暇重温动画电影时，最能击中我的那组世界是？",
    "options": [
      "《哈尔的移动城堡》 & 《心灵奇旅》",
      "《起风了》 & 《寻梦环游记》",
      "《千与千寻》&《疯狂动物城》",
      "《龙猫》 & 《飞屋环游记》"
    ],
    "answers": [
      2
    ],
    "explanation": "最能打动我的，是《千与千寻》和《疯狂动物城》。"
  },
  {
    "question": "戴上耳机走在街上，我的歌单里占据最高席位的歌手是？",
    "options": [
      "陈奕迅",
      "周杰伦",
      "林宥嘉",
      "张国荣"
    ],
    "answers": [
      3
    ],
    "explanation": "我的歌单里，张国荣占据最高席位。"
  },
  {
    "question": "假如手里有一台 36 张的一次性胶片机，现在只剩最后第 36 张快门，你觉得我会留给什么画面？",
    "options": [
      "路边偶遇的、再也不会见第二次的荒诞小景",
      "旅途中最好看的那座地标建筑",
      "和同行朋友一起搞怪的合影",
      "留到回家那天拍自己房间的一角"
    ],
    "answers": [
      0
    ],
    "explanation": "我会把最后一格留给路边偶遇的、再也不会见第二次的荒诞小景。"
  },
  {
    "question": "如果凌晨两点我还醒着，多半是在做什么？",
    "options": [
      "打游戏，总觉得再赢一把就睡",
      "戴着耳机，慢慢修刚拍完的照片",
      "漫无目的地刷手机，或者随便写点东西",
      "打开电脑，还在认真学习"
    ],
    "answers": [
      0
    ],
    "explanation": "其实多半是在打游戏，而且每次都说再赢一把就睡。"
  },
  {
    "question": "如果现在就能收拾背包出发，我的下一站会是哪里？",
    "options": [
      "冰岛",
      "川西",
      "北海道",
      "新疆阿勒泰"
    ],
    "answers": [
      2
    ],
    "explanation": "如果现在就能出发，我想去北海道。"
  }
];

export function tacitResult(score: number): {title: string; message: string} {
  if (score === 100) return {title:'默契 / 合焦',message:'竟然十道题全对了。这些藏在日常里的小偏爱，谢谢你这么认真地看过我。'};
  if (score >= 80) return {title:'默契 / 合焦',message:'很难得，这些藏在日常里的小偏爱，你几乎都答对了。谢谢你这么认真地看过我。'};
  if (score >= 40) return {title:'同频 / 测光',message:'有些地方我们一拍即合，剩下的部分，正好留给以后慢慢聊。'};
  return {title:'初识 / 搜焦',message:'看来我们还在互相认识的阶段，不过答完这十道题，你大概也算对我略知一二了。'};
}

export function isInFocus(question: TacitQuestion, picks: number[]): boolean {
  return picks.length === question.answers.length && new Set(picks).size === picks.length && question.answers.every(answer => picks.includes(answer));
}

export function tacitScore(questions: TacitQuestion[], picks: number[][]): number {
  if (!questions.length) return 0;
  return Math.round(questions.reduce((count, question, i) => count + Number(isInFocus(question,picks[i] ?? [])),0) / questions.length * 100);
}
