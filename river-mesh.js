// River geometry, metre units, Y up. Opaque surfaces share one atlas and vertex buffer.
import { Euler, Matrix4, Vector3 } from './assets/vendor/three/build/three.core.js';

export function random(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const colors = new Map();
function ink(hex) {
  if (!colors.has(hex)) {
    const luminous = hex.startsWith('!');
    const v = parseInt(hex.replace(/^!?#/,''),16);
    colors.set(hex, [(v>>16)/255, ((v>>8)&255)/255, (v&255)/255, luminous ? 1 : 0]);
  }
  return colors.get(hex);
}
const axis = new Vector3(), across = new Vector3(), up = new Vector3();
const rot = new Matrix4(), euler = new Euler(), origin = new Vector3(), v = new Vector3();
const blank = [-1,-1];
const faces = [[3,2,1,0],[4,5,6,7],[0,1,5,4],[7,6,2,3],[0,4,7,3],[1,2,6,5]];
const cube = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
export function makeAtlas() {
  const sheet = typeof document==='undefined' ? new OffscreenCanvas(1024,1024) : document.createElement('canvas');
  sheet.width = sheet.height = 1024;
  const pen = sheet.getContext('2d');
  let x=0,y=0,row=0;
  return { sheet, paint(w,h,text,fg,bg,vertical) {
    const scale = Math.min(150,650/Math.max(w,h));
    const W=Math.ceil(w*scale), H=Math.ceil(h*scale);
    if (x+W+6>1024) {x=0;y+=row+6;row=0;}
    row=Math.max(row,H);
    if (y+H>1024) throw Error('Sign atlas full');
    pen.fillStyle = bg;
    pen.fillRect(x,y,W,H);
    pen.strokeStyle = fg;
    pen.lineWidth = 2;
    pen.strokeRect(x+5,y+5,W-10,H-10);
    pen.fillStyle=fg;
    pen.textAlign='center';
    pen.textBaseline='middle';
    const size = Math.min((vertical?W:H)*.77,(vertical?H:W)*.87/text.length);
    pen.font='bold '+size+'px "Songti SC","Noto Serif CJK SC",serif';
    [...text].forEach((ch,i)=>{
      const t=(i-(text.length-1)/2)*size*1.04;
      pen.fillText(ch,x+W/2+(vertical?0:t),y+H/2+(vertical?t:0)+size*.04);
    });
    const uv = [[1,H-1],[W-1,H-1],[W-1,1],[1,1]].map(([i,j])=>[(x+i)/1024,(y+j)/1024]);
    x+=W+6;
    return uv;
  }};
}

export function mesh(atlas, draw) {
  const lights = [];
  let data=new Float32Array(9*4096),at=0;
  let ox=0, oz=0, oy=0;
  function emit(p,c,t) {
    if(at===data.length) {
      const larger=new Float32Array(at*2);
      larger.set(data);
      data=larger;
    }
    data[at++]=p[0]+ox;data[at++]=p[1]+oy;data[at++]=p[2]+oz;
    data[at++]=c[0];data[at++]=c[1];data[at++]=c[2];data[at++]=c[3];
    data[at++]=t[0];data[at++]=t[1];
  }
  function tri(a,b,c,col) {
    const k=ink(col);
    emit(a,k,blank);emit(b,k,blank);emit(c,k,blank);
  }
  function quad(a,b,c,d,col,uv) {
    const k=ink(col);
    emit(a,k,uv?.[0]||blank);emit(b,k,uv?.[1]||blank);emit(c,k,uv?.[2]||blank);
    emit(a,k,uv?.[0]||blank);emit(c,k,uv?.[2]||blank);emit(d,k,uv?.[3]||blank);
  }
  function block(points,col) {
    for (const [a,b,c,d] of faces) quad(points[a],points[b],points[c],points[d],col);
  }
  function box(x,y,z,w,h,d,col,rx=0,ry=0,rz=0) {
    rot.makeRotationFromEuler(euler.set(rx,ry,rz));
    origin.set(x,y,z);
    block(cube.map(([i,j,k])=>v.set(i*w/2,j*h/2,k*d/2).applyMatrix4(rot).add(origin).toArray()),col);
  }
  function basis(a,b) {
    origin.fromArray(a);
    axis.fromArray(b).sub(origin).normalize();
    across.set(axis.z,0,-axis.x);
    if (across.lengthSq()<.00001) across.set(1,0,0);
    across.normalize();
    up.crossVectors(across,axis);
  }
  function offset(p,dx,dz) {
    return v.fromArray(p).addScaledVector(across,dx).addScaledVector(up,dz).toArray();
  }
  function beam(a,b,w,d,col) {
    basis(a,b);
    block(cube.map(([i,j,k])=>offset(j<0?a:b,i*w/2,k*d/2)),col);
  }
  function rod(a,b,r,col,n=8,end=r) {
    basis(a,b);
    let p=offset(a,r,0),q=offset(b,end,0);
    for(let i=1;i<=n;i++) {
      const t=2*Math.PI*i/n, x=Math.cos(t), z=Math.sin(t);
      const s=offset(a,x*r,z*r),u=offset(b,x*end,z*end);
      quad(p,q,u,s,col);tri(p,s,a,col);tri(q,b,u,col);
      p=s;q=u;
    }
  }
  function ball(x,y,z,rx,ry,rz,col,n=8) {
    const m=Math.ceil(n/2), ring=[];
    for(let j=0;j<=m;j++) {
      const f=Math.PI*(j/m-.5), r=Math.cos(f);
      let left, prev;
      for(let i=0;i<=n;i++) {
        const t=i*2*Math.PI/n, p=[x+rx*r*Math.cos(t),y+ry*Math.sin(f),z+rz*r*Math.sin(t)];
        if (i && j) quad(left,prev,ring[i],p,col);
        left=p;prev=ring[i];ring[i]=p;
      }
    }
  }
  function sign(x,y,z,w,h,text,fg,bg,vertical=false) {
    const uv=atlas.paint(w,h,text,fg,bg,vertical);
    quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],'#ffffff',uv);
  }
  function glow(x,y,z,r,col) {lights.push([x+ox,y+oy,z+oz,r,...ink(col).slice(0,3)]);}
  draw({tri,quad,box,beam,rod,ball,glow,sign,shift(x,z,y=0){ox=x;oz=z;oy=y;}});
  return {data: data.subarray(0,at),lights};
}
