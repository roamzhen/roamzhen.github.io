// A walk-in counterpart of the miniature. +Z is indoors, the river is below the sill.
import { Matrix4 } from './assets/vendor/three/build/three.core.js';
import { mesh, makeAtlas, random } from './river-mesh.js';
import { shop } from './quay.js';
import { junk, sampan } from './boats.js';
import { dial } from './dial.js';
import { globeStand } from './globe-stand.js';
import { mailbox } from './postbox.js';
import { ledger } from './ledger.js';

const gold='#cf994e', bright='#f1cb7b', black='#271e1c', brass='#936333';
const walnut='#73412a', edge='#4d291d', oak='#965c35', teal='#235452';
const pi=Math.PI, tau=pi*2;
const at = (x,y,z,angle=0,scale=1)=>new Matrix4().makeTranslation(x,y,z)
  .multiply(new Matrix4().makeRotationY(angle)).multiply(new Matrix4().makeScale(scale,scale,scale));

function frame(g,x,y,z,w,h,b,d,color) {
  for(const i of [-1,1]){
    g.box(x+w*.5*i,y,z,b,h+b,d,color);
    g.box(x,y+h*.5*i,z,w-b,b,d,color);
  }
}

// Concentric arches, radial leadwork and individual cast brass palmettes.
function windowFrame(g) {
  const spring=1.85;
  const arc=(t,r,z)=>[r*Math.cos(t),spring+r*Math.sin(t),z];
  for(const [r,c,b,d,z] of [[2.08,edge,.28,.26,0],[2.03,walnut,.2,.19,.09],
    [1.935,brass,.045,.14,.15],[1.9,teal,.06,.08,.11],[1.865,gold,.018,.03,.15],
    [1.76,teal,.04,.04,.09],[1.73,gold,.014,.02,.105],[.89,teal,.067,.065,.06],[.93,gold,.015,.02,.10]]) {
    for(let j=0;j<64;j++) g.beam(arc(j*pi/64,r,z),arc((j+1)*pi/64,r,z),b,d,c);
    if(r>1) for(const sign of [-1,1]) g.box(sign*r,1.3,z,b,1.1,d,c);
  }
  // Cap the metal tracery where it meets the inner arch.
  for(const side of [-1,1]){
    g.box(1.083*side,spring,.066,.43,.046,.06,teal);
    g.box(1.083*side,spring+.066,.066,.43,.018,.028,brass);
  }
  for(let j=0;j<=24;j++) {
    const a=j*pi/24;
    if (j>0 && j<24) {
      g.beam(arc(a,1.74,.07),arc(a,1.88,.07),.025,.035,teal);
      g.ball(...arc(a,1.795,.12),.019,.019,.013,bright,6);
    }
    if(j%2===0 && j>0 && j<24) {
      g.beam(arc(a,.91,.04),arc(a,1.75,.04),.036,.05,teal);
      for (const dir of [-1,1]){
        for(let k=0;k<10;k++){
          const p=i=>arc(a+dir*.096*Math.sin(pi*i/10),.96+.076*i,.066);
          g.beam(p(k),p(k+1),.016,.016,brass);
        }
      }
      g.ball(...arc(a,1.32,.07),.029,.029,.029,gold,6);
    }
  }
  for (const side of [-1,1]){
    const x=side*2.08;
    for (const [dx,w,c] of [[0,.22,walnut],[.145,.07,teal],[-.117,.042,brass],[.188,.028,gold]]) g.box(x+side*dx,2.15,0,w,4.35,.28,c);
    for(const y of [.78,.96,1.8,1.88,3.87]) {
      g.box(x,y,.02,.49,.062,.42,edge);
      g.box(x,y+.037,.02,.51,.018,.43,gold);
    }
    for(let j=0;j<18;j++) g.box(x,1.08+j*.145,.156,.095,.095,.025,brass,0,0,.785);
    g.rod([side*1.29,.82,0],[side*1.29,3.15,0],.037,teal);
    g.rod([side*1.29,.82,.036],[side*1.29,3.15,.036],.009,gold);
    for (const h of [1.84,1.92]) g.box(side*1.52,h,0,.72,.035,.07,teal);
    // Arch springing blocks.
    const end=side*.89;
    g.rod([end,.905,.05],[end,1.895,.05],.024,teal);
    for(const y of [.914,.955,1.81,1.851]) g.box(end,y,.05,.115,.033,.105,brass);
    g.box(side*3.3,2,0,2.32,5,.16,'#355651');
    g.box(side*3.8,2,2.6,.16,5,5.5,teal);
    for(let k=0;k<10;k++){
      const z=k*.56;
      g.box(side*3.69,2,z,.08,4.2,.059,edge);
      g.box(side*3.64,2,z,.018,4.2,.01,brass);
      for(const y of [.65,1.41,3.23]){
        g.box(side*3.69,y,z,.08,.05,.58,walnut);
        g.box(side*3.665,y+.04,z,.012,.014,.56,gold);
      }
    }
  }
  for (let i=0;i<60;i++) {
    const a=(i+.5)*pi/60,r=2.05, h=2.34-r*Math.sin(a);
    g.box(r*Math.cos(a),4.19-h/2,-.08,.12,h,.13,walnut);
  }
  g.box(0,4.36,1.65,8.4,.2,5.7,edge);
  g.box(0,.39,0,8,.86,.23,edge);
  g.box(0,.84,0,4.25,.13,.58,oak);
  g.box(0,.82,.3,4.2,.018,.014,gold);
  g.box(0,-.055,2.35,8,.1,5.3,walnut);
}

function bookcase(g) {
  const rand=random(62);
  const colors=['#973f2b','#385954','#976337','#803f2b','#2f484b','#af8c5e','#7e3825','#4d3226','#38534a'];
  const box=(...v)=>g.box(...v);
  box(0,1.92,-.21,1.45,3.86,.08,black);
  for(const side of [-1,1]){
    box(.72*side,1.91,0,.09,3.8,.46,edge);
    box(.72*side,1.91,.24,.125,3.8,.056,walnut);
    box(.72*side,1.91,.27,.012,3.8,.01,gold);
  }
  for(let i=0;i<6;i++){
    const base=i*.495+.78;
    box(0,base-.027,0,1.49,.055,.49,walnut);
    box(0,base-.02,.251,1.5,.009,.018,brass);
    for(let x=-.66;x<.58;){
      const w=.045+rand()*.068,h=.26+rand()*.178,z=.149+rand()*.07;
      const c=colors[Math.floor(rand()*colors.length)];
      box(x+w/2,base+h/2,z-.145,w-.002,h,.29,c);
      box(x+w/2,base+h*.69,z+.002,w*.81,.076,.006,edge);
      if(rand()<.68){
        for(let j=0;j<7;j++){
          const y=base+.089+j*.009;
          box(x+w/2,y,z+.002,w*(.23+rand()*.3),.003,.005,brass);
        }
        box(x+w/2,base+h-.086,z+.006,.016,.016,.006,gold,0,0,.785);
      }
      for(const q of [.059,h-.023,h-.052,h*.69]) box(x+w/2,base+q,z+.008,w*.88,.006,.004,rand()<.27?brass:gold);
      x+=w+.004;
    }
  }
  for(let k=0;k<3;k++){
    box(0,.14+.226*k,0,1.37,.214,.43,oak);
    frame(g,0,.14+.226*k,.22,1.29,.15,.02,.025,edge);
    g.ball(0,.14+.226*k,.26,.045,.028,.03,gold);
  }
  for(let j=0;j<4;j++) box(0,3.39+j*.055,0,1.5+j*.04,.055,.47+.04*j,j==1?gold:walnut);
}

function noticeboard(g) {
  g.box(0,0,0,1.23,1.06,.096,edge);
  g.box(0,0,.052,1.18,.985,.02,'#45534b');
  frame(g,0,0,.078,1.15,.96,.071,.08,oak);
  frame(g,0,0,.108,1.085,.892,.012,.023,gold);
  const rand=random(44);
  for (let i=0;i<4;i++){
    const x=i%2?.262:-.252, y=i<2?.202:-.19;
    const z=.082+i*.007;
    g.box(x,y,z,.461,.334,.005,'#f4e4bb',0,0,(rand()-.5)*.13);
    g.quad([x-.21,y-.128,z+.008],[x+.21,y-.128,z+.008],
      [x+.21,y+.128,z+.008],[x-.21,y+.128,z+.008],'#fffefe',Array(4).fill([i+2,-2]));
    g.ball(x,y+.136,z+.013,.019,.019,.017,i%2?gold:'#af3630');
  }
  for(const d of [-1,1]) {
    g.rod([.42*d,.45,.03],[.42*d,2.42,.03],.008,brass);
    g.ball(d*.528,.448,.125,.014,.014,.009,gold);
  }
}

function light(g) {
  const a=[0,0,0];
  g.rod(a,[0,1.57,0],.015,black);
  for(const [y,r,h,col] of [[-.08,.083,.09,brass],[-.136,.16,.046,teal],[-.164,.169,.017,gold],
    [-.506,.115,.036,brass],[-.528,.075,.056,teal],[-.574,.042,.038,gold]]) {
    g.rod([0,y-h/2,0],[0,y+h/2,0],r,col,24,r*.92);
  }
  g.ball(0,-.31,0,.181,.217,.181,'!#ffcf82',24);
  for(let j=0;j<12;j++) {
    const t=tau*j/12;
    const p=k=>[Math.sin(t)*Math.cos(k)*.183,-.31+.218*Math.sin(k),Math.cos(t)*Math.cos(k)*.183];
    for(let i=-6;i<5;i++) g.beam(p(i*.187),p((i+1)*.187),.007,.007,edge);
    g.rod([.074*Math.sin(t),-.551,.074*Math.cos(t)],[.072*Math.sin(t),-.644-(j%3)*.018,.072*Math.cos(t)],.006,'#b34322',5);
  }
  g.glow(0,-.31,.2,.78,'#ffae5d');
}

function fern(g) {
  const rand=random(644);
  g.rod([0,0,0],[0,.31,0],.125,'#98afa5',16,.174);
  for (const y of [.03,.24,.265,.31])g.rod([0,y,0],[0,y+.017,0],.14+y*.14,'#285562',16);
  g.rod([0,.31,0],[0,.33,0],.15,edge,16);
  for(let j=0;j<60;j++){
    const t=rand()*tau,r=.18+rand()*.46,h=.34+rand()*.48;
    const p=(i,k)=>[Math.cos(t)*r*i+Math.sin(t)*k,.3+h*i*(1.83-i*(.77+r))-.41*Math.abs(k),Math.sin(t)*r*i-Math.cos(t)*k];
    const color=['#476126','#729435','#2f602a','#658237'][j%4];
    for(let i=0;i<7;i++) {
      const a=i/7,b=(i+1)/7;
      for(const dir of [-.055,.055]) g.quad(p(a,0),p(b,0),p(b,dir*Math.sin(pi*b)),p(a,dir*Math.sin(pi*a)),color);
    }
  }
}

// Pleats narrow at the brass tiebacks. Each fold is a strip of woven cloth.
function drapery(g,side) {
  const pos=(u,v)=>{
    const pinch=Math.exp(-((v-.648)**2)*21.);
    const w=.45+.48*(1-v)**3-.31*pinch;
    const r=.50+.50*Math.cos(tau*(u*7+.22*Math.sin(v*7+u*4)));
    const x=2.154-w*u+.093*Math.sin(pi*v);
    return [x*side,4.223-3.11*v+.043*r*v,.29+.135*r*(1-.7*pinch)+.09*Math.sin(v*6+u*.8)];
  };
  for(let i=0;i<70;i++){
    for(let j=0;j<32;j++){
      const a=i/70,b=(i+1)/70,c=j/32,d=(j+1)/32;
      const col=i===67||i===64||j===30?gold:i>67?'#5f291c':'#963823';
      g.quad(pos(a,c),pos(a,d),pos(b,d),pos(b,c),col);
    }
  }
  const x=2.132*side;
  g.box(x,2.225,.394,.278,.09,.086,brass);
  for(const h of [2.19,2.26])g.box(x,h,.442,.28,.009,.009,bright);
  g.ball(x,2.22,.45,.035,.035,.017,gold);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    g.rod([x,2.218,.474],[x+.022*Math.cos(a),1.948+.015*Math.cos(3*a),.47+.022*Math.sin(a)],.004,gold,5);
  }
}
function interior(g) {
  windowFrame(g);
  // Floating desktop, inset leather blotter and brass edge.
  for(let i=0;i<9;i++) g.box(0,.76,.99+i*.154,4.76,.101,.153,[oak,'#895035','#9b6037'][i%3]);
  g.box(0,.725,2.304,4.77,.046,.031,brass);
  g.box(0,.812,1.67,1.97,.007,1.137,'#284843');
  for(const d of [-1,1]) {
    g.box(0,.816,1.67+d*.536,1.898,.001,.005,gold);
    g.box(.948*d,.816,1.67,.005,.001,1.076,gold);
    g.box(1.84*d,.36,1.6,.88,.72,1.18,walnut);
  }
  g.box(0,.695,1.58,4.68,.05,1.32,edge);
  for(const side of [-1,1]){
    drapery(g,side);
  }
  g.shift(-2.16,1.69,.812);fern(g);
  g.shift(1.79,.35,.911);fern(g);
  g.shift(-1.135,-.014,.911);fern(g);
}

function shore(g) {
  const rand=random(132);
  g.box(0,.41,-10,145,1.46,22.5,'#57514c');
  for(let k=0;k<4;k++)for(let j=0;j<120;j++)
    g.box(-70+j*1.16+k%2*.58,k*.32+.025,1.25,1.145,.307,.15+rand()*.10,['#8a8473','#67625b','#81796b'][j%3]);
  for(let i=-2;i<=2;i++){
    const x=i*18+4.7;
    g.shift(x,-.15);
    shop(g,[1,3,0,2,4][i+2]);
    g.shift(x-9.1,.03);
    for(let j=0;j<38;j++) {
      const a=j*5,r=rand()*2.4;
      const v=[Math.cos(a)*r,4+rand()*2.4,Math.sin(a)*r-.74];
      g.rod([0,1.1,0],v,.115,edge,5,.031);
      g.ball(...v,1.02,.86,1.02,['#465831','#637238','#7b8839','#344b2b'][j%4],6);
      for(let k=0;k<27;k++){
        const b=k*2.4,rad=.4+rand()*.92;
        const [x,y,z]=[v[0]+rad*Math.cos(b),v[1]+rand()*1.8-.9,v[2]+rad*Math.sin(b)];
        g.tri([x,y,z],[x+.3,y+.09,z-.25],[x-.18,y+.322,z+.08],['#32452b','#7b8b43','#465e2d','#977e34'][k%4]);
      }
    }
    g.rod([0,1.1,0],[0,4.3,0],.21,edge);
  }
}
export function buildWorld() {
  const atlas=makeAtlas(), models=[];
  function add(name,draw,matrix,layer='inside'){
    const part=mesh(atlas,draw);
    models.push({name,...part,matrix,layer});
  }
  add('room',interior,at(0,0,0));
  add('lampL',light,at(-1.63,3,1.04));
  add('lampR',light,at(1.63,3,1.04));
  for(const part of ['clock','hour','minute']) add(part,g=>dial(g,part),at(0,2.944,.2,0,.416));
  add('left',bookcase,at(-2.76,0,.65,.48));
  add('right',bookcase,at(2.76,0,.65,-.48));
  add('board',noticeboard,at(-1.668,1.924,.69,.21));
  add('mailbox',g=>mailbox(g,false),at(.535,.818,1.475,-.16,.425));
  add('ledger',ledger,at(-.18,.819,1.598,-.055));
  add('base',globeStand,at(1.32,.812,1.463,-.2));
  add('earth',g=>g.ball(0,0,0,.345,.345,.345,'#ffffff',64),at(1.32,1.372,1.463));
  add('shore',shore,at(0,-1.75,-40),'outside');
  add('sail',junk,at(-5,-1.75,-17),'outside');
  add('ferry',sampan,at(5,-1.75,-11),'outside');
  return {models,atlas:atlas.sheet};
}
