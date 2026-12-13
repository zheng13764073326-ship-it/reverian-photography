import type {WatermarkMetadata} from './watermark-brands.ts';

// Positions are in the 4096 × 344 footer below the reference photo.
// The wordmarks are outlines. All device and exposure text stays editable.
const huawei=[
  'M0 0H13.6V27H44V0H57.5V67H44V40H13.6V67H0Z',
  'M77 0H90V38Q90 55 105 55Q120.5 55 120.5 38V0H134V38Q134 68 105 68Q77 68 77 38Z',
  'M140 67L169 0H181L210 67H195L189.5 53H160L154.5 67ZM165 41H184.5L175 17Z',
  'M205 0H219L234 46L249 0H260L275 46L290 0H304L281 67H270L254.5 24L239 67H228Z',
  'M315 0H364V12H328V26H353V38H328V55H365V67H315ZM382 0H395V67H382Z'
].join('');
const xmage=[
  'M0 0H13L30 25L13 50H0L18 25ZM31 0H48L36 17L30 8ZM30 42L36 33L48 50H31Z',
  'M61 50V0H73L88 40L103 0H115V50H107V8L91 50H84L69 8V50Z',
  'M121 50L140 0H149L168 50H159L154 37H134L129 50ZM137 30H152L144 9Z',
  'M212 3L209 10Q203 7 196 7C176 7 175 44 195 44Q201 44 205 42V32H193V25H213V47Q205 51 194 51C162 51 164 0 195 0Q204 0 212 3Z',
  'M224 0H253V7H232V21H251V28H232V43H254V50H224Z'
].join('');

export function huaweiText(m:WatermarkMetadata){
  const model=m.camera.trim().replace(/^(?:华为|HUAWEI)\s*/i,'').replace(/^pura\s*(\d+)/i,'Pura$1');
  const focal=m.focal.replace(/\s*mm$/i,'').trim();
  const f=m.aperture.replace(/^[fƒ]\s*\/?\s*/i,'').trim();
  const speed=m.shutter.replace(/\s*s$/i,'').trim();
  const iso=m.iso.replace(/^ISO\s*/i,'').trim();
  const exposure=[focal&&focal+'mm',f&&'F'+f,speed&&speed+'s',iso&&'ISO'+iso].filter(Boolean);
  const date=m.captured.trim().replace(/^(\d{4})[-.:/](\d\d)[-.:/](\d\d)/,'$1/$2/$3')
    .replace(/(\d\d:\d\d):\d\d$/,'$1').replace(/\s+/g,'  ');
  return {model,exposure,date};
}

export function paintHuawei(c:CanvasRenderingContext2D,m:WatermarkMetadata,height:number){
  const {model,exposure,date}=huaweiText(m);
  const scale=1000/4096,k=Math.min(1.25,height/(344*scale));
  c.save();
  c.translate(0,height/2);c.scale(scale,scale);
  c.textBaseline='alphabetic';
  c.save();
  c.translate(136,0);c.scale(k,k);
  c.fillStyle='#050505';
  c.save();c.translate(0,-31);c.fill(new Path2D(huawei),'evenodd');c.restore();
  c.font='400 93px WmOpenSans, sans-serif';c.textAlign='left';
  const width=c.measureText('Pura80 Ultra').width;
  c.translate(437,36);c.scale(504/width,1);
  c.fillText(model,0,0,(2350/k-437)*width/504);
  c.restore();

  c.translate(3958,0);c.scale(k,k);
  const rows=Number(!!exposure.length)+Number(!!date);
  c.save();c.translate(-254,rows===2?-100:rows===1?-66:-25);
  c.fillStyle='#a00020';c.fill(new Path2D(xmage),'evenodd');c.restore();
  c.fillStyle='#131313';c.textAlign='right';c.font='600 50px WmOpenSans, sans-serif';
  if(exposure.length){
    const measure=(v:string)=>c.measureText(v).width;
    const widths=exposure.map(measure);
    const gap=36;
    const length=(w:number[])=>w.reduce((a,b)=>a+b,0)+gap*(w.length-1);
    const fit=Math.min(675/length(['24mm','F2.8','1/100s','ISO200'].map(measure)),1460/k/length(widths));
    c.save();c.scale(fit,1);
    let x=0;
    for(let i=exposure.length-1;i>=0;i--){
      c.fillText(exposure[i],x,rows===2?23:54);
      x-=widths[i]+gap;
    }
    c.restore();
  }
  if(date){
    const stretch=433/c.measureText('2000/00/00  00:00').width;
    c.scale(stretch,1);c.fillText(date,0,rows===2?88:54,1460/k/stretch);
  }
  c.restore();
}
