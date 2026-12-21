import { t } from "./i18n.js";
import { PerspectiveCamera, Vector3, MathUtils, Raycaster, Matrix4 } from './assets/vendor/three/build/three.core.js';
import { createStudio } from './studio-gl.js';

// The overview and six inserts all use the same lens space and live scene.
// Each insert has a camera position, a look target, and a point for the paper tag.
const views = [
  [null,[0,1.84,4.18],[0,1.796,0],null,54],
  ['study',[-1.55,1.98,2.74],[-2.83,2.14,.61],[-2.62,2.06,.94],43],
  ['works',[-.81,1.77,2.93],[-1.63,1.89,.73],[-1.66,1.65,.8],39],
  ['milestones',[.32,2.03,2.04],[0,2.96,.15],[0,2.46,.24],44],
  ['trips',[.72,1.702,2.985],[1.37,1.34,1.47],[1.35,1.04,1.67],46],
  ['books',[-.04,1.94,2.96],[-.157,.882,1.722],[-.19,.986,1.651],44],
  ['mail',[.485,1.235,2.52],[.518,1.055,1.494],[.528,1.12,1.63],40]
];
// Same window and daylight, with a close lens seated at each desk.
const inserts={
  mail:[[.18,1.64,3.38],[.04,1.326,1.60],41],
  works:[[0,1.64,3.48],[0,1.50,1.60],44],
  books:[[.02,2.465,2.73],[.028,.898,1.614],42.5],
  milestones:[[.055,1.735,3.54],[0,1.498,1.60],42],
  study:[[0,1.61,3.49],[0,1.29,1.60],42]
};
const clamp=MathUtils.clamp;
export async function mountDesk(room, fail) {
  const canvas=room.querySelector('#desk-canvas');
  const controls=document.querySelector('#desk-controls');
  const windowView=document.querySelector('.window-view');
  const section=document.querySelector('#archive');
  const switchView=room.querySelector('#switch-view');
  let container=room,detail='',sequence=0,press,lookX=0,lookY=0;
  const reset=controls.querySelector('[data-desk="0"]');
  const hint=document.querySelector('#room-instructions');
  const labels=views.slice(1).map(([id,,,point])=>({
    node:room.querySelector('.spot-'+id), point:new Vector3(...point)
  }));
  const camera=new PerspectiveCamera(54,1,.06,160);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false,frame=0,last=0,time=0,night=Number(room.dataset.light==='night'),index=0;
  let pan=0,tilt=0,spin=-.204,drag,visible=false,dirty=true;
  const pos=new Vector3(...views[0][1]),target=new Vector3(...views[0][2]);
  const world=await createStudio(canvas,request);
  const pointer=new Vector3(),aim=new Vector3(),dest=new Vector3(),probe=new Vector3();
  let width,height,ratio,scale=1;
  // Preserve a quiet background under the reader and gallery.
  const dialogs=new MutationObserver(request);
  dialogs.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  function request(){
    dirty=true;
    if(active && visible && !frame && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function resize(){
    if(!active || !container.clientWidth || !container.clientHeight)return;
    width=container.clientWidth;height=container.clientHeight;
    ratio=width/height;
    // Keep the detail of the metalwork at normal zoom; bound the cost of fullscreen.
    const dpr=Math.min(Math.max(detail?1.8:1.3,devicePixelRatio),detail?2.2:1.9,Math.sqrt(1790000/(width*height)))*scale;
    world.resize(Math.round(width*dpr),Math.round(height*dpr));
    camera.aspect=ratio;
    request();
  }
  function focus(i) {
    index=(i+views.length)%views.length;
    drag=null;pan=tilt=0;
    room.toggleAttribute('data-inspecting',!!index);
    for(const [i,item] of labels.entries()) item.node.toggleAttribute('data-selected',index===i+1);
    if(index) room.removeAttribute('data-no-labels');
    const paper=document.querySelector('#paper-switch');
    if(index){paper.setAttribute('aria-pressed','false');paper.textContent=t('收起纸签');}
    describe();
    request();
  }
  function describe() {
    reset.title=t(index?'回到全景':'视角复位');
    reset.setAttribute('aria-label',reset.title);
    hint.textContent=t(index===2?'点配图读项目 · 点空处返回':index===4?'拖动地球仪 · 点纸签看地图':index?'点纸签打开档案':'拖动环顾 · 点物件走近');
  }
  let slow=0, moving=false, lastPose=false;
  function composeInsert(ease) {
    const [from,to,fov]=inserts[detail];
    dest.fromArray(from);
    aim.fromArray(to);
    if(!reduced.matches) {
      dest.x+=lookX*.085;
      dest.y+=lookY*.045;
    }
    pos.lerp(dest,ease);
    target.copy(aim);
    camera.fov=fov+Math.max(0,1.59-ratio)*19;
    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    world.render(camera,time,night,spin);
    section.toggleAttribute('data-live',true);
    moving=pos.distanceToSquared(dest)+Math.abs(night-Number(room.dataset.light==='night'))>.00005;
  }
  windowView.addEventListener('pointermove',e=>{
    if(!detail || e.pointerType!=='mouse' || reduced.matches)return;
    const box=windowView.getBoundingClientRect();
    lookX=(e.clientX-box.left)/box.width*2-1;
    lookY=1-(e.clientY-box.top)/box.height*2;
    request();
  });
  windowView.addEventListener('pointerleave',()=>{lookX=lookY=0;if(detail)request();});
  function draw(now) {
    frame=0;
    if(!active||!visible||document.hidden||!width||!canvas.clientWidth||document.querySelector("dialog[open]")) return;
    const elapsed=now-last;
    if(!dirty && !moving && !drag && elapsed<31.6){ frame=requestAnimationFrame(draw);return; }
    dirty=false;
    const dt=Math.min(.065,elapsed*.001);
    last=now;
    if(!reduced.matches) time+=dt;
    const ease=reduced.matches || !lastPose ? 1:1-Math.exp(-dt*6.8);
    lastPose=true;
    const nightGoal=Number(room.dataset.light==='night');
    night+=(nightGoal-night)*ease;
    if(detail) composeInsert(ease);
    else composeHome(ease,dt,nightGoal);
    if(!reduced.matches && elapsed<300 && elapsed>67)slow++;
    else slow=Math.max(0,slow-1);
    if(slow>12 && scale>.72){scale*=.83;slow=0;resize();}
    if((!reduced.matches || moving) && !frame) frame=requestAnimationFrame(draw);
  }
  function composeHome(ease,dt,nightGoal) {
    const [,from,to,,fov]=views[index];
    const narrow=Math.max(0,1.48-ratio);
    dest.fromArray(from);
    aim.fromArray(to);
    if(!index) {
      dest.z+=Math.min(1.25,narrow*1.25);
      dest.x+=pan*.7;
      aim.x+=pan*2.34;
      aim.y+=tilt;
      dest.y+=tilt*.36;
    } else {
      dest.x+=pan*.4;
      aim.y+=tilt*.6;
      aim.x+=pan*.38;
      if(narrow) dest.lerp(aim,-narrow*.45);
    }
    pos.lerp(dest,ease);
    target.lerp(aim,ease);
    camera.position.copy(pos);
    camera.lookAt(target);
    camera.fov+=(fov+(index?12:8)*narrow-camera.fov)*ease;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if(!reduced.matches && !drag) spin+=dt*.025;
    world.render(camera,time,night,spin);
    const pad=width<620?39:52;
    const placed=[];
    for(const [i,{node,point}] of labels.entries()) {
      if(index && index!==i+1) continue;
      probe.copy(point).project(camera);
      const x=clamp(width*(probe.x+1)/2,pad,width-pad);
      let y=clamp(height*(1-probe.y)/2-(i===0?Math.max(0,63-width*.065):0),56,height-28);
      for(const other of placed){
        if(Math.abs(other.x-x)<pad*1.85 && Math.abs(other.y-y)<37) {
          y=other.y+37<=height-25?other.y+37:other.y-37;
        }
      }
      placed.push({x,y});
      node.style.setProperty('--desk-x',x+'px');
      node.style.setProperty('--desk-y',y+'px');
    }
    moving=pos.distanceToSquared(dest)+target.distanceToSquared(aim)+Math.abs(night-nightGoal)>.00005;
  }
  let archive;
  const ray=new Raycaster();
  const boardInverse=new Matrix4().makeRotationY(.21).setPosition(-1.668,1.924,.69).invert();
  function boardCard(event){
    if(index!==2 || !archive)return;
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(event.clientX-box.left)/box.width-1,y:1-2*(event.clientY-box.top)/box.height},camera);
    const localRay=ray.ray.applyMatrix4(boardInverse);
    const p=localRay.at((.103-localRay.origin.z)/localRay.direction.z,probe);
    if(Math.abs(Math.abs(p.x)-.257)>.232 || Math.abs(Math.abs(p.y)-.196)>.166)return;
    return archive.projects[(p.x>0?1:0)+(p.y<0?2:0)];
  }
  function hit(event) {
    const bounds=canvas.getBoundingClientRect();
    const x=(event.clientX-bounds.left)/bounds.width, y=(event.clientY-bounds.top)/bounds.height;
    if(index)return 0;
    // Hit projected objects, including areas that are deliberately free of labels.
    let nearest=1,id=0;
    const objects=[[-2.76,1.87,.84,.79],[-1.668,1.92,.77,.69],[0,2.94,.2,.5],
      [1.32,1.372,1.463,.49],[-.18,.91,1.73,.52],[.53,1.047,1.5,.28],[-.91,1.31,1.35,.325]];
    objects.forEach(([px,py,pz,r],i)=>{
      pointer.set(px,py,pz).project(camera);
      const size=r*camera.projectionMatrix.elements[5]/camera.position.distanceTo(probe.set(px,py,pz));
      const distance=Math.hypot((x*2-1-pointer.x)*ratio,1-2*y-pointer.y)/size;
      if(distance<nearest){nearest=distance;id=i+1;}
    });
    return id;
  }
  canvas.onpointerdown=e=>{
    if(e.button || !e.isPrimary)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan,tilt,spin,moved:false};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag){
      if(boardCard(e)){canvas.style.cursor='pointer';return;}
      const obj=hit(e);
      canvas.style.cursor=obj===7?'pointer':obj?'zoom-in':index===4?'grab':index?'zoom-out':'grab';
      return;
    }
    if(e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(!drag.moved)return;
    if(index===4)spin=drag.spin+dx/width*6.28;
    else pan=clamp(drag.pan-dx/width*2.6,-1,1);
    if(e.pointerType==='mouse')tilt=clamp(drag.tilt+dy/height*2,-.75,.75);
    request();
  };
  canvas.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved) {
      const card=boardCard(e);
      if(card){drag=null;card.open();return;}
      const i=hit(e);
      if(i===7) document.querySelector('#lighting').click();
      else if(i || index) focus(i);
    }
    drag=null;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  for(const button of controls.querySelectorAll('button'))button.onclick=()=>{
    const step=Number(button.dataset.desk);
    focus(step?index+step:0);
  };
  const onKey=e=>{
    if(!active||detail||!index||!visible||document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){e.stopImmediatePropagation();focus(0);reset.focus({preventScroll:true});}
  };
  const intersection=new IntersectionObserver(([e])=>{visible=e.isIntersecting;request();});
  const dimensions=new ResizeObserver(resize);
  const light=new MutationObserver(request);
  let minute;
  function activate(on,id='') {
    if(active===on && detail===id)return;
    if(active && on)activate(false);
    active=on;
    detail=id;
    container=id?windowView:room;
    if(id)windowView.append(canvas);
    else if(canvas.parentNode!==room)room.insertBefore(canvas,switchView);
    section.removeAttribute('data-live');
    room.toggleAttribute('data-interior',on && !id);
    controls.hidden=!on || !!id;
    drag=null;
    if(on) {
      world.setRoom(id);
      lastPose=false;
      lookX=lookY=0;
      if(!id)focus(0);
      visible=container.clientWidth>0;
      resize();
      intersection.observe(canvas);
      dimensions.observe(container);
      minute=setInterval(()=>{if(reduced.matches) request();},60000);
      light.observe(room,{attributes:true,attributeFilter:['data-light']});
      document.addEventListener('keydown',onKey,true);
      document.addEventListener('visibilitychange',request);
      reduced.addEventListener('change',request);
    } else {
      clearInterval(minute);
      intersection.disconnect();dimensions.disconnect();light.disconnect();
      document.removeEventListener('keydown',onKey,true);
      document.removeEventListener('visibilitychange',request);
      reduced.removeEventListener('change',request);
      cancelAnimationFrame(frame); frame=0;
      room.removeAttribute('data-inspecting');
    }
  }
  function show(on) {
    sequence++;
    activate(on);
  }
  // Changes of route can overtake a worker, image decode or dynamic import.
  let displayed;
  async function exhibit(id,value) {
    const ticket=++sequence;
    try {
      if(!press) {
        const [module]=await Promise.all([import('./exhibit.js'),world.prepareDesk()]);
        if(ticket!==sequence)return;
        press=module.printingPress();
      }
      const flip=detail===id && !reduced.matches && (displayed?.entry!==value.entry || displayed?.index!==value.index);
      const month=detail==='books' && id==='books' && !reduced.matches && displayed?.period!==value.period;
      let step=0;
      if(flip)step=value.step || 1;
      if(month)step=value.period>displayed.period?1:-1;
      displayed=value;
      function print(direction){
        if(ticket!==sequence)return;
        world.imprint(press(id,value),direction);
        request();
      }
      if (value.image && !value.image.naturalWidth) {
        value.image.addEventListener('load',()=>print(undefined),{once:true});
      }
      print(step);
      activate(true,id);
    } catch(error) {
      if(ticket!==sequence)return;
      show(false);
      console.warn('Desk preview unavailable',error);
    }
  }
  canvas.addEventListener('webglcontextlost',()=>{show(false);fail();},{once:true});
  function filmButton(event) {
    const bounds=canvas.getBoundingClientRect();
    const x=2*(event.clientX-bounds.left)/bounds.width-1;
    const y=1-2*(event.clientY-bounds.top)/bounds.height;
    ray.setFromCamera({x,y},camera);
    const r=ray.ray;
    const p=r.at((1.515-r.origin.z)/r.direction.z,probe);
    if(Math.abs(p.y-.919)<.057 && Math.abs(p.x-.095)<.165 && Math.abs(p.x-.095)>.053)
      return p.x>.095?1:-1;
    return 0;
  }
  return {show,describe,exhibit,filmButton,update(value){archive=value;world.update(value);}};
}
