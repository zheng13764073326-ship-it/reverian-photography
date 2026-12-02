import {identifyFrame,displayModel,makerLabel,type WatermarkMetadata} from './watermark-brands';

const exifKeys=['Make','Model','LensModel','FocalLength','FNumber','ExposureTime','ISO','DateTimeOriginal'];

// exifr handles TIFF-based EXIF but does not unpack the WebP RIFF container.
async function metadataInput(file:File) {
  const header=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const fourCC=(bytes:Uint8Array)=>String.fromCharCode(...bytes.subarray(0,4));
  if(header.length<12 || fourCC(header)!=='RIFF' || fourCC(header.subarray(8))!=='WEBP')return file;
  const end=Math.min(file.size,new DataView(header.buffer).getUint32(4,true)+8);
  let offset=12;
  while(offset+8<=end){
    const chunk=new Uint8Array(await file.slice(offset,offset+8).arrayBuffer());
    const length=new DataView(chunk.buffer).getUint32(4,true);
    const start=offset+8;
    if(start+length>end)return;
    if(fourCC(chunk)==='EXIF'){
      const prefix=new Uint8Array(await file.slice(start,start+6).arrayBuffer());
      const skip=fourCC(prefix)==='Exif'&&prefix[4]===0&&prefix[5]===0?6:0;
      return file.slice(start+skip,start+length);
    }
    offset=start+length+(length%2);
  }
}

export async function readMetadata(file:File){
  const exif=await Promise.all([import('exifr'),metadataInput(file)])
    .then(([reader,input])=>input?reader.parse(input,{pick:exifKeys,reviveValues:false}):undefined)
    .catch(()=>undefined);
  const text=(value:unknown)=>typeof value==='string'?value.trim():'';
  const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>0?String(Number(value.toFixed(3))):'';
  const make=text(exif?.Make), camera=text(exif?.Model), device=identifyFrame(make,camera);
  const seconds=Number(exif?.ExposureTime), reciprocal=1/seconds, denominator=Math.round(reciprocal);
  const shutter=seconds>0&&seconds<1&&Math.abs(reciprocal-denominator)<reciprocal*.015?'1/'+denominator:number(seconds);
  const stamp=text(exif?.DateTimeOriginal).match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}:\d{2})/);
  const metadata:WatermarkMetadata={
    brand:makerLabel(make,camera,device),camera:displayModel(device,camera),lens:text(exif?.LensModel),focal:number(exif?.FocalLength),
    aperture:number(exif?.FNumber),shutter,iso:number(exif?.ISO),
    captured:stamp?stamp[1]+'.'+stamp[2]+'.'+stamp[3]+'  '+stamp[4]:''
  };
  return {metadata,device};
}
