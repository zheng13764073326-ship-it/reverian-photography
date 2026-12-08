// Classify the complete kit (including basic storage and power) by broad
// budget band. New and used bundles of the same body may belong to different bands.
export const priceBands=[
  {id:'under-1k',label:'1000 元以内'},
  {id:'1k-3k',label:'1000–3000 元'},
  {id:'3k-5k',label:'3000–5000 元'},
  {id:'5k-8k',label:'5000–8000 元'},
  {id:'8k-12k',label:'8000–12000 元'},
  {id:'12k+',label:'12000 元以上'},
] as const;
export type BudgetTier=typeof priceBands[number]['id'];

// Size: pocket / small shoulder bag / larger kit. Skill: automatic / learner / experienced.
type Fit=0|1|2;
function kit(model:string,tier:BudgetTier,condition:'used'|'new',bundle:string,benefit:string,size:Fit,skill:Fit) {
  return {model,tier,condition,bundle,benefit,size,skill};
}
export const kits={
  // Used starter kits. Separate optical zoom from action cameras.
  d3100:kit('nikon-d3100','under-1k','used','AF-S 18–55mm VR','光学取景器配引导模式，适合第一次学取景。',1,0),
  c550:kit('canon-550d','under-1k','used','EF-S 18–55mm IS','套头能从街景拍到半身人像，先练光圈和快门。',1,1),
  d3300:kit('nikon-d3300','under-1k','used','AF-S 18–55mm VR II','日光下细节充足，适合练习 RAW 调整和裁切。',1,2),
  fz:kit('panasonic-fz35','under-1k','used','内置 18 倍变焦','一台就能兼顾广角和远处的细节，适合白天出游。',0,0),
  sx:kit('canon-sx30','under-1k','used','内置 35 倍变焦','适合日光下观察停栖的鸟，长焦端最好找个支撑点。',1,1),
  s4500:kit('fuji-s4500','under-1k','used','内置 30 倍变焦 · 含充电电池','适合拍静止的远景，买前检查变焦和电池仓。',1,0),
  h7:kit('gopro-hero7','under-1k','used','含存储卡与固定座','体积小，适合把镜头固定在车把或胸前。',0,1),
  h8:kit('gopro-hero8','under-1k','used','含存储卡与固定座','适合边走边拍，试机时检查增稳和收音。',0,1),
  h9:kit('gopro-hero9','under-1k','used','含存储卡与固定座','前屏方便自拍取景，适合步行记录和第一人称视频。',0,0),

  // Used Pocket 4 units and new retail bundles are distinct offers.
  p4used:kit('dji-pocket-4','1k-3k','used','标准套装 · 内置存储','走拍时画面平稳，转动屏幕就能取景。面交检查云台回中和激活记录。',0,0),
  em5:kit('olympus-em5-ii','1k-3k','used','M.Zuiko 14–42mm','小巧的复古机身带五轴防抖，翻转屏方便低角度取景。',0,1),
  xt20:kit('fuji-xt20','1k-3k','used','XC 15–45mm','胶片模拟可以直接出片，广角端也能拍下旅行环境。',0,0),
  xt10:kit('fuji-xt10','1k-3k','used','XC 16–50mm','有独立拨轮和取景器，适合一边散步一边练习曝光。',1,1),
  a6000:kit('sony-a6000','1k-3k','used','E PZ 16–50mm','变焦镜头收起后很薄，光线好时抓拍轻便。',1,2),
  m50:kit('canon-m50-ii','1k-3k','used','EF-M 15–45mm','侧翻触控屏方便构图和自拍，适合日常人像与短片。',1,0),
  p3:kit('dji-pocket-3','1k-3k','new','标准套装 · 含存储卡','一英寸传感器配三轴云台，适合用自动模式边走边拍。',0,0),
  act5:kit('dji-action-5-pro','1k-3k','new','标准套装 · 含固定座','适合骑行和徒步，内置存储方便临时开拍。',0,0),
  hero:kit('gopro-hero13','1k-3k','used','含存储卡与固定座','超广角方便记录第一视角，检查镜片和电池状态。',0,2),
  ace:kit('insta360-ace-pro-2','1k-3k','used','含存储卡与固定座','翻转屏方便对镜讲解，也能固定在车上。',0,1),
  em5long:kit('olympus-em5-ii','1k-3k','used','M.Zuiko 40–150mm R','小体积长焦适合公园里的动物和距离不太远的水鸟。',0,1),
  d5300:kit('nikon-d5300','1k-3k','used','AF-S DX 55–200mm VR','适合白天拍动物和场边运动，购买时试一下长焦端对焦。',1,0),
  c800:kit('canon-800d','1k-3k','used','EF-S 55–250mm IS STM','光学取景器便于跟随移动主体，长端适合拍远处细节。',2,2),

  p4:kit('dji-pocket-4','3k-5k','new','标准套装 · 内置存储','旅行时开机就能拍，日间照片和行走视频都能照顾。',0,0),
  p4creator:kit('dji-pocket-4','3k-5k','new','全能套装 · 含无线麦克风','适合独自拍口播和旅途短片，收音和补光随套装配齐。',0,0),
  xt30:kit('fuji-xt30-ii','3k-5k','used','XC 15–45mm','胶片模拟配轻量变焦，适合旅行、街头和环境人像。',0,0),
  xs10:kit('fuji-xs10','3k-5k','used','XC 35mm F2','机身防抖配明亮定焦，适合自然光人像和街头记录。',1,1),
  r100:kit('canon-r100','3k-5k','new','RF-S 18–45mm','轻量的入门变焦套机，适合从自动模式慢慢过渡到手动。',1,0),
  z30:kit('nikon-z30','3k-5k','new','Z DX 16–50mm','翻转屏方便录视频，广角端也适合建筑和街景。',1,0),
  a6400:kit('sony-a6400','3k-5k','used','E PZ 16–50mm','连续对焦适合抓拍和跟拍，套头收起后很便携。',1,2),
  zv:kit('sony-zv-e10','3k-5k','new','E PZ 16–50mm','能换镜头和外接麦克风，更适合固定机位讲解。',1,1),
  g9:kit('panasonic-g9','3k-5k','used','LUMIX G 100–300mm II','远摄覆盖宽，适合有支撑的定点观察。',2,2),
  z50long:kit('nikon-z50','3k-5k','used','Z DX 50–250mm VR','镜头带减震，适合边走边拍和场边记录。',1,0),
  em1:kit('olympus-em1-ii','3k-5k','used','M.Zuiko 75–300mm II','在较轻的背包里装下远摄组合，适合徒步观鸟。',1,1),
  act6:kit('dji-action-6','3k-5k','new','摩托车与山地车骑行套装','第一人称骑行优先，随套装配好固定配件。',0,0),
  os360:kit('dji-osmo-360','3k-5k','new','畅拍套装 · 含隐形自拍杆','先记录四周环境，剪辑时再挑角度。',0,1),
  x5:kit('insta360-x5','3k-5k','new','含存储卡与隐形自拍杆','全景画面适合跟拍与滑雪，后期能重新选择取景方向。',0,2),

  xm5:kit('fuji-xm5','5k-8k','new','XC 15–45mm','小机身搭配胶片模拟拨盘，旅行直出和翻屏自拍都方便。',0,0),
  xt30iii:kit('fuji-xt30-iii','5k-8k','new','XC 35mm F2','适合半身人像和街拍，固定焦距鼓励你主动调整距离。',0,1),
  r50:kit('canon-r50','5k-8k','new','RF-S 18–45mm','自动识别人物，适合从日常人像拍到家庭短片。',1,0),
  z50ii:kit('nikon-z50-ii','5k-8k','new','Z DX 16–50mm','广角端能拍下完整街景，握持稳定，适合练习手动曝光。',1,1),
  s5:kit('panasonic-s5','5k-8k','used','LUMIX S 20–60mm','20mm 广角适合室内、建筑和风光，也便于固定机位录像。',2,2),
  zve2:kit('sony-zv-e10-ii','5k-8k','new','E PZ 16–50mm II','视频自动对焦操作简单，适合产品记录和口播。',1,1),
  r10long:kit('canon-r10','5k-8k','used','RF 100–400mm','追焦灵活，适合拍球场和飞鸟，长端更依赖好光线。',2,2),
  a6400long:kit('sony-a6400','5k-8k','used','E 55–210mm OSS','轻便的自动对焦组合，适合近距离比赛和城市公园。',1,0),
  om5long:kit('om-system-om5-ii','5k-8k','used','M.Zuiko 75–300mm II','小巧的长焦组合，适合步行时间长的户外拍摄。',0,1),

  xt50:kit('fuji-xt50','8k-12k','new','XC 15–45mm','胶片模拟拨盘方便现场选色，机身防抖适合傍晚的街道。',0,0),
  xs20:kit('fuji-xs20','8k-12k','new','XC 15–45mm','翻转屏配机身防抖，适合照片、旅行 Vlog 交替拍摄。',1,0),
  a6700:kit('sony-a6700','8k-12k','new','E PZ 16–50mm II','追焦和视频兼顾，变焦收起后适合轻装旅行。',1,1),
  r8:kit('canon-r8','8k-12k','new','RF 50mm F1.8 STM','轻巧全画幅配大光圈定焦，适合自然光人像。',1,1),
  s5ii:kit('panasonic-s5-ii','8k-12k','used','LUMIX S 20–60mm','广角覆盖和机身防抖适合建筑、风光与视频。',2,2),
  r7long:kit('canon-r7','8k-12k','used','RF 100–400mm','主体识别与长焦搭配适合飞鸟和户外赛事。',2,1),
  om1long:kit('om-system-om1','8k-12k','used','M.Zuiko 75–300mm II','轻量长焦组合便于追随移动主体，适合徒步观察动物。',1,2),
  z50iilong:kit('nikon-z50-ii','8k-12k','new','Z DX 50–250mm VR','镜头带减震，适合白天拍动物和中近距离球赛。',1,0),

  xt5:kit('fuji-xt5','12k+','new','XF 16–50mm','外置拨轮搭配胶片模拟，适合旅行、风光与日常直出。',1,1),
  xt50pro:kit('fuji-xt50','12k+','new','XF 16–50mm','轻量机身配广角到中焦的变焦镜头，适合日常随拍。',0,0),
  a7c2:kit('sony-a7c-ii','12k+','new','FE 28–60mm','收纳后体积小，全画幅配合自动对焦，适合出行和短片。',0,0),
  z6iii:kit('nikon-z6-iii','12k+','new','Z 24–70mm F4 S','常用焦段覆盖完整，适合学习复杂光线下的照片与视频。',2,2),
  r6ii:kit('canon-r6-ii','12k+','new','RF 85mm F2 微距 IS STM','从半身人像到局部特写都有自然的透视，留意室内退距。',2,1),
  a7iv:kit('sony-a7-iv','12k+','new','FE 35mm F1.8','适合环境人像、街头记录和室内口播。',1,1),
  xh2s:kit('fuji-xh2s','12k+','new','XF 70–300mm','高速连拍和长焦变焦适合场边追拍，兼顾徒步携带。',1,2),
  a6700long:kit('sony-a6700','12k+','new','E 70–350mm G OSS','紧凑的长焦组合，适合旅行途中拍鸟和户外活动。',1,0),
  r7pro:kit('canon-r7','12k+','new','RF 100–500mm L','在赛场和野外灵活调整焦距，长时间手持前先试整套重量。',2,2),
} as const;

export type KitId=keyof typeof kits;
export const kitIds=Object.keys(kits) as KitId[];
