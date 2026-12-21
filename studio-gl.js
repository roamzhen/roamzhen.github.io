import { t } from "./i18n.js";
import { Matrix4, Vector3, OrthographicCamera } from './assets/vendor/three/build/three.core.js';
// Build meshes in a short-lived worker. Module workers don't inherit the page import map.
async function buildWorld(details=false) {
  if (window.Worker && window.OffscreenCanvas) {
    let worker;
    try {
      worker=new Worker(new URL(details?'./studio-worker.js?details':'./studio-worker.js',import.meta.url),{type:'module'});
      const result=await new Promise((resolve,reject)=>{
        worker.onmessage=e=>resolve(e.data);
        worker.onerror=e=>{e.preventDefault();reject(e);};
        worker.onmessageerror=reject;
      });
      for(const model of result.models) model.matrix=new Matrix4().fromArray(model.matrix.elements);
      return result;
    } catch {
      // A browser may support canvas but block module workers.
    } finally { worker?.terminate(); }
  }
  if(details) return (await import('./archive-models.js')).buildDetails();
  return (await import('./riverside.js')).buildWorld();
}
import { random } from './river-mesh.js';
import * as shaders from './studio-light.js';

function program(gl,vert,frag) {
  const id=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(id,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(id);
  if(!gl.getProgramParameter(id,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
  const uniforms={};
  const loc=k=>uniforms[k]??=gl.getUniformLocation(id,k);
  return {
    use:()=>gl.useProgram(id),mat:(k,v)=>gl.uniformMatrix4fv(loc(k),false,v.elements),
    num:(k,v)=>gl.uniform1f(loc(k),v), int:(k,v)=>gl.uniform1i(loc(k),v),
    vec:(k,v)=>gl.uniform3f(loc(k),v.x,v.y,v.z), xy:(k,x,y)=>gl.uniform2f(loc(k),x,y),
  };
}

function array(gl, data, fields) {
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  const stride=fields.reduce((s,x)=>s+x,0);
  let start=0;
  fields.forEach((size,index)=>{
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,size,gl.FLOAT,false,stride*4,start*4);
    start+=size;
  });
  gl.bindVertexArray(null);
  return ()=>{gl.bindVertexArray(vao);gl.drawArrays(fields.length===3?gl.TRIANGLES:gl.POINTS,0,data.length/stride);};
}
function buildMaps(onChange) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1536;
  const ctx=canvas.getContext('2d');
  const map=new Image();
  let places=[];
  function terrain() {
    ctx.fillStyle='#346775';ctx.fillRect(0,0,1536,768);
    if (map.naturalWidth) ctx.drawImage(map,0,0,1536,768);
    ctx.strokeStyle='#ffe2ae87';
    for(let k=0;k<24;k++){
      ctx.beginPath();ctx.moveTo(k*64,0);ctx.lineTo(k*64,768);ctx.stroke();
      if (k<12) {ctx.beginPath();ctx.moveTo(0,k*64);ctx.lineTo(1536,k*64);ctx.stroke();}
    }
    for (const {latitude,longitude} of places) {
      const x=768+longitude*1536/360,y=384-latitude*768/180;
      ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.fillStyle='#b3391b';ctx.fill();
      ctx.lineWidth=2;ctx.strokeStyle='#ffedaa';ctx.stroke();
    }
    ctx.lineWidth=1;
  }
  map.onload=()=>{ terrain();onChange(canvas); };
  map.src='./assets/travel-atlas.svg';
  terrain();
  function update({period,projects,places:visits}) {
    places=visits;terrain();
    function card(i) {
      const project=projects[i];
      const x=i%2*768,y=768+Math.floor(i/2)*384;
      ctx.fillStyle='#fff3d2';ctx.fillRect(x,y,768,384);
      ctx.fillStyle='#5d4535';
      if (project) {
        const img=project.cover;
        if (img.complete && img.naturalWidth) {
          const scale=Math.max(768/img.naturalWidth,306/img.naturalHeight);
          ctx.drawImage(img,(img.naturalWidth-768/scale)/2,(img.naturalHeight-306/scale)/2,
            768/scale,306/scale,x,y,768,306);
        }
        ctx.font='bold 44px "Songti SC",serif';
        ctx.fillText(project.title,x+18,y+366,476);
        ctx.font='bold 36px serif';
        ctx.fillStyle='#99381c';
        ctx.fillText(project.stage,x+572,y+362,190);
      } else {
        ctx.strokeStyle='#a96f47';ctx.lineWidth=3;
        ctx.strokeRect(x+20,y+20,728,344);
        ctx.font='bold 74px "Songti SC",serif';
        ctx.fillText(t("叶 记 经 营 所"),x+80,y+174,605);
        ctx.font='42px Georgia,serif';
        ctx.fillText(period.replace('-', '  /  '),x+84,y+279);
        ctx.fillStyle='#9e492e';ctx.fillRect(x+562,y+197,96,96);
        ctx.fillStyle='#fff2cc';ctx.font='bold 61px serif';ctx.fillText("叶",x+578,y+268);
      }
    }
    for(let i=0;i<4;i++){
      card(i);
      const img=projects[i]?.cover;
      if (img && !img.naturalWidth) img.addEventListener('load',()=>{card(i);onChange(canvas);},{once:true});
    }
    onChange(canvas);
  }
  update({period:"",projects:[],places:[]});
  return update;
}

export async function createStudio(canvas,refresh) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if (!gl) throw Error('WebGL 2 unavailable');
  const target=gl.TEXTURE_2D, fb=gl.FRAMEBUFFER;
  const paint=program(gl,shaders.surface,shaders.paint);
  const shadow=program(gl,shaders.surface,'void main(){}');
  const sky=program(gl,shaders.screen,shaders.backdrop);
  const finish=program(gl,shaders.screen,shaders.finish);
  const halos=program(gl,shaders.glowVert,shaders.glowFrag);
  function texture(unit,smooth=true,repeat=false) {
    gl.activeTexture(gl.TEXTURE0+unit);
    const t=gl.createTexture();
    gl.bindTexture(target,t);
    for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(target,side,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);
    for(const f of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(target,f,smooth?gl.LINEAR:gl.NEAREST);
    return t;
  }
  function upload(unit,source){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.generateMipmap(target);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
  function renderTarget(unitZ,unitColor) {
    const buffer=gl.createFramebuffer();
    const depth=texture(unitZ,!unitColor);
    if(!unitColor) gl.texParameteri(target,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    const color=unitColor && texture(unitColor);
    return {bind(){gl.bindFramebuffer(fb,buffer);},resize(w,h){
      this.bind();
      gl.activeTexture(gl.TEXTURE0+unitZ);
      gl.texImage2D(target,0,gl.DEPTH_COMPONENT24,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      gl.framebufferTexture2D(fb,gl.DEPTH_ATTACHMENT,target,depth,0);
      if(color){
        gl.activeTexture(gl.TEXTURE0+unitColor);
        gl.texImage2D(target,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.framebufferTexture2D(fb,gl.COLOR_ATTACHMENT0,target,color,0);
      }else{gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);}
      if(gl.checkFramebufferStatus(fb)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No render target');
    }};
  }
  const z=renderTarget(1),reflection=renderTarget(2,3),view=renderTarget(4,5);
  const {atlas,models}=await buildWorld();
  const store={};
  function prepare(obj) {
    obj.draw=array(gl,obj.data,[3,4,2]);
    if(obj.room==='study' || obj.room==='books') {
      // Copy only the two UV-mapped page surfaces for the moving leaf.
      const leaves=[[],[]];
      for(let i=0;i<obj.data.length;i+=27) {
        const u=obj.data[i+7];
        if(u<10)continue;
        const center=(u+obj.data[i+16]+obj.data[i+25])/3;
        leaves[Number(center>10.5)].push(...obj.data.subarray(i,i+27));
      }
      obj.leaves=leaves.map(page=>array(gl,new Float32Array(page),[3,4,2]));
    }
    obj.data=null;
    if(obj.name) store[obj.name]=obj;
    if(obj.lights.length) {
      const lights=[];
      for(const [x,y,z,r,...color] of obj.lights) {
        const p=new Vector3(x,y,z).applyMatrix4(obj.matrix);
        lights.push(p.x,p.y,p.z,r,...color);
      }
      obj.glow=array(gl,new Float32Array(lights),[4,3]);
    }
  }
  models.forEach(prepare);
  let details;
  function prepareDesk(){
    return details??=buildWorld(true).then(result=>{
      result.models.forEach(prepare);
      models.push(...result.models);
    });
  }
  let activeModels=[],room;
  const dust=[];
  const seed=random(422);
  for(let i=0;i<196;i++)dust.push(seed()*4.5-2.25,seed()*2.8+.76,seed()*2.7,.003+seed()*.009,.86,.643,.314);
  const motes=array(gl,new Float32Array(dust),[4,3]);
  const wisps=[];
  for(let i=0;i<32;i++)wisps.push(i/32,i%2*2,0,0,.093,.088,.082);
  const steam=array(gl,new Float32Array(wisps),[4,3]);
  texture(0);upload(0,atlas);atlas.close?.();
  texture(6,true,true);
  const rand=random(103);
  gl.texImage2D(target,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,Uint8Array.from({length:65536},()=>rand()*256));
  let current=8,turnStart=0,direction=0,progress=1;
  for(const unit of [8,9]) {
    texture(unit);
    gl.texImage2D(target,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  function imprint(source,step) {
    if(step!==undefined) {
      direction=step;
      turnStart=performance.now();
      if(step)current=17-current;
    }
    upload(current,source);
  }
  texture(7);
  const update=buildMaps(img=>{upload(7,img);refresh();});

  // Shadow casters in the office are static, so only calculate once.
  const light=new OrthographicCamera(-3.86,3.86,3.86,-3.86,.1,21);
  light.position.set(-4,4.92,-7.4);
  light.lookAt(0,1.69,1.16);
  light.updateMatrixWorld();
  const lightVP=new Matrix4().multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
  gl.enable(gl.DEPTH_TEST);
  z.resize(2048,2048);
  // Reuse the clock and window, exchanging only the items on the worktop.
  const tabletop=new Set(['ledger','earth','base','board','mailbox']);
  const clockOrigin=new Vector3(),handScale=new Vector3();
  function setRoom(id) {
    if(id===room)return;
    room=id;
    activeModels=models.filter(obj=>obj.room ? obj.room===id : !id || !tabletop.has(obj.name));
    if(id==='milestones') clockOrigin.set(-.541,1.662,1.64);
    else clockOrigin.set(0,2.944,.2);
    handScale.setScalar(id==='milestones'?.442:.416);
    store.clock.matrix.identity().scale(handScale).setPosition(clockOrigin);
    z.bind();
    gl.enable(gl.DEPTH_TEST);
    gl.viewport(0,0,2048,2048);
    shadow.use();
    shadow.mat('vp',lightVP);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(const obj of activeModels) if(obj.layer==='inside' && !obj.rate && !['hour','minute'].includes(obj.name)){
      shadow.mat('model',obj.matrix);obj.draw();
    }
    paint.use();
    paint.int('desk',['','works','books','milestones','study','mail'].indexOf(id));
  }
  setRoom('');
  paint.use();paint.mat('lightVP',lightVP);
  paint.int('atlas',0);paint.int('depthMap',1);paint.int('rough',6);paint.int('maps',7);
  sky.use();sky.int('rough',6);
  finish.use();finish.int('renderMap',5);finish.int('depth',4);
  let rw,rh;
  function resize(width,height){
    if(rw && canvas.width===width && canvas.height===height)return;
    canvas.width=width;canvas.height=height;
    view.resize(width,height);
    rw=Math.ceil(width*.45);rh=Math.ceil(height*.45);
    reflection.resize(rw,rh);
    gl.bindFramebuffer(fb,null);
  }
  const vp=new Matrix4(), inverse=new Matrix4(), reflected=new Matrix4(), mirroredEye=new Vector3(),sun=new Vector3();
  const mirror=new Matrix4().makeScale(1,-1,1).setPosition(0,-3.5,0);
  function pass(transform,eye,t,night,flip) {
    const w=flip?rw:canvas.width,h=flip?rh:canvas.height;
    (flip?reflection:view).bind();
    gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    sky.use();sky.mat('inverseVP',inverse.copy(transform).invert());
    sky.num('night',night);sky.num('clock',t);sky.num('mirrored',flip);sky.vec('eye',eye);
    sky.int('reflection',flip?0:3);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
    paint.use();paint.vec('eye',eye);paint.mat('vp',transform);
    paint.num('night',night);paint.num('mirrored',flip);
    paint.int('page',current);paint.int('previous',17-current);
    paint.xy('turn',progress,direction);
    for(const obj of activeModels) {
      if (flip && obj.layer==='inside') continue;
      paint.mat('model',obj.matrix);paint.int('earth',obj.name==='earth'?1:0);
      obj.draw();
      if(progress<1 && obj.leaves) {
        paint.int('movingLeaf',1);
        obj.leaves[Number(direction>0)]();
        paint.int('movingLeaf',0);
      }
    }
    if (!flip) {
      halos.use();halos.mat('vp',transform);halos.num('height',h);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
      halos.num('time',t);halos.num('dust',0);
      for(const obj of activeModels) obj.glow?.();
      halos.num('dust',1);motes();
      if(room==='study'){halos.num('dust',2);steam();}
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
  }
  function render(camera,t,night,spin) {
    const duration=room==='works'?170:room==='milestones'?360:490;
    const u=room && direction ? Math.min(1,(performance.now()-turnStart)/duration) : 1;
    progress=u*u*(3-2*u);
    // The brass clock shows Guangzhou time even when the reader is abroad.
    const minutes=(Date.now()/60000+480)%720;
    const hand=(model,angle)=>model.matrix.makeRotationZ(-2*Math.PI*angle)
      .scale(handScale).setPosition(clockOrigin);
    for(const part of activeModels) if(part.rate) {
      part.matrix.makeRotationZ(t*part.rate+part.phase).setPosition(...part.pivot);
    }
    hand(store.minute,minutes/60);
    hand(store.hour,minutes/720);
    for (const side of [-1,1]) {
      const a=.023*Math.sin(t*(side>0?1.53:1.39)+side);
      store[side>0?'lampR':'lampL'].matrix.makeRotationZ(a)
        .setPosition(1.63*side+Math.sin(a)*1.57,4.57-Math.cos(a)*1.57,1.04);
    }
    store.sail.matrix.makeRotationZ(.016*Math.sin(t*1.2)).setPosition(-6+Math.sin(t*.048)*4,-1.75+.048*Math.sin(t*1.2),-17);
    store.ferry.matrix.makeRotationZ(.031*Math.sin(t*1.65)).setPosition(3.6+Math.sin(t*.094)*7,-1.734+.05*Math.sin(t*1.65),-13);
    store.earth.matrix.makeRotationZ(-.31416).multiply(new Matrix4().makeRotationY(spin-1.76)).setPosition(1.32,1.372,1.463);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    pass(reflected.multiplyMatrices(vp,mirror),mirroredEye.copy(camera.position).applyMatrix4(mirror),t,night,1);
    pass(vp,camera.position,t,night,0);
    gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
    gl.bindFramebuffer(fb,null);
    finish.use();
    sun.set(-.467,.377,-1).multiplyScalar(80).add(camera.position).project(camera);
    finish.xy('sunUV',sun.x*.5+.5,sun.y*.5+.5);
    finish.xy('pixel',1/canvas.width,1/canvas.height);
    finish.num('night',night);finish.num('closeup',room?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {resize,render,update,prepareDesk,setRoom,imprint};
}
