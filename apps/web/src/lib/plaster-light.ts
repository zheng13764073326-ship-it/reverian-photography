// The two slope channels are estimates from raking light, not surveyed elevations.
// B stores the original signed light relief, including contact shade in the grooves.
const vertex = `
attribute vec2 corner;
uniform vec4 box;
varying vec2 uv;
void main(){
  uv=corner;
  vec2 p=box.xy + corner * box.zw;
  gl_Position=vec4(p.x*2.0-1.0,1.0-p.y*2.0,0.0,1.0);
}`;

const fragment = `
precision mediump float;
varying vec2 uv;
uniform sampler2D surface;
uniform vec3 light;
uniform float strength;
void main(){
  vec3 sampleData = (texture2D(surface,uv).rgb*255.0-128.0)/127.0;
  vec2 slope=sampleData.rg;
  vec3 normal=normalize(vec3(slope,sqrt(max(.08,1.0-dot(slope,slope)))));
  vec3 resting=normalize(vec3(-.64,-.77,1.03));
  // Only change the directional part. A flat wall must stay exactly the paper colour.
  vec3 change=light-resting;
  float response=dot(normal,change)-change.z;
  float relief=sampleData.b*64.0 + 63.0*response;
  float energy=abs(sampleData.b)+length(slope);
  relief*=smoothstep(.014,.075,energy);
  float mask=smoothstep(0.0,.012,uv.y)*smoothstep(0.0,.012,1.0-uv.y);
  float a=relief>0.0 ? 1.0-exp(-relief*.1) : clamp(-relief/150.0,0.0,1.0);
  vec3 tint=relief>0.0 ? vec3(1.0,.996,.976) : vec3(.373,.306,.231);
  gl_FragColor=vec4(tint,a*mask*strength);
}`;

export function createLight(canvas:HTMLCanvasElement) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)throw new Error('No WebGL context');
  const program=gl.createProgram()!;
  function attach(type:number,source:string){
    const shader=gl!.createShader(type)!;
    gl!.shaderSource(shader,source);
    gl!.compileShader(shader);
    gl!.attachShader(program,shader);
    gl!.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,vertex);
  attach(gl.FRAGMENT_SHADER,fragment);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    gl.deleteProgram(program);
    throw new Error('Relief shader unavailable');
  }
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
  const corner=gl.getAttribLocation(program,'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
  const box=gl.getUniformLocation(program,'box');
  const strength=gl.getUniformLocation(program,'strength');
  const light=gl.getUniformLocation(program,'light');
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const textures=new Map<string,WebGLTexture>();
  let width=1,height=1;
  return {
    upload(name:string,image:HTMLImageElement){
      if(textures.has(name))return;
      const texture=gl.createTexture();
      if(!texture)throw new Error('Relief texture unavailable');
      textures.set(name,texture);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
      if(gl.getError()!==gl.NO_ERROR)throw new Error('Relief texture upload failed');
    },
    begin(w:number,h:number,x:number,y:number){
      width=w;height=h;
      const scale=Math.min(window.devicePixelRatio||1,1.35,Math.sqrt(2150000/(w*h)));
      const px=Math.round(w*scale),py=Math.round(h*scale);
      if(canvas.width!==px||canvas.height!==py){
        canvas.width=px;canvas.height=py;
        gl.viewport(0,0,px,py);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      const lx=-.64+x,ly=-.77+y,lz=1.03,len=Math.hypot(lx,ly,lz);
      gl.uniform3f(light,lx/len,ly/len,lz/len);
    },
    draw(name:string,left:number,top:number,w:number,h:number,opacity:number){
      const texture=textures.get(name);
      if(!texture)return;
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform4f(box,left/width,top/height,w/width,h/height);
      gl.uniform1f(strength,opacity);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    },
    dispose(){
      for(const texture of textures.values())gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}
