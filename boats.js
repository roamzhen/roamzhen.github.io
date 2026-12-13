// Boat coordinates are in metres. The two ferries travel along +X.
const pi = Math.PI;
const { sin, cos } = Math;
const tar = "#35241f", teak = "#804526", bamboo = "#c69355", ochre = "#b36e38";
const brass = "#c59751", cord = "#765336", lacquer = "#933927";

// A series of transverse sections. Separate strakes follow the changing
// freeboard so even the narrower ends keep their coloured rubbing strips.
function hull(g, large) {
  const length=large?5:2.5;
  const width=large?1.35:.79;
  const side=t=>width*(1-.47*t*t-.31*t**4-.115*t);
  const height=t=>large ? .87+.62*t*t-.19*t : .386+.222*t*t;
  const edge=(t,s,k=1)=>[length*t*(.828+.172*k), -.45+(height(t)+.45)*k, s*side(t)*(.56+.44*k)];
  const cuts=[0,.26,.46,.57,.73,.82,.928,1];
  const colors=[tar,"#553222","#693a25",teak,"#78432d",large?lacquer:"#71391f","#573628"];
  for(let i=0;i<16;i++){
    const a=i/8-1,b=(i+1)/8-1;
    g.quad(edge(a,-1),edge(b,-1),edge(b,1),edge(a,1),teak);
    for(const s of [-1,1]){
      for(let j=0;j<colors.length;j++)
        g.quad(edge(a,s,cuts[j]),edge(b,s,cuts[j]),edge(b,s,cuts[j+1]),edge(a,s,cuts[j+1]),colors[j]);
      g.rod(edge(a,s),edge(b,s),large ? .063 : .031,ochre,6);
      g.rod(edge(a,s,.74),edge(b,s,.74),large ? .045 : .02,tar,6);
      if(large) g.rod(edge(a,s,.92),edge(b,s,.92),.024,brass,5);
    }
  }
  for(const s of [-1,1]){
    g.quad(edge(s,-1,0),edge(s,1,0),edge(s,1),edge(s,-1),tar);
    g.beam(edge(s,-1),edge(s,1),.094,.067,ochre);
  }
  return {side,height};
}

// Lug sail of split bamboo and cloth panels. A shared parametric surface
// keeps the batten, seam and sheet positions locked to the filled sail.
function sail(g, x, y, scale, russet) {
  const rows=8, cols=8;
  const at=(u,t)=>{
    const foot=-3.26+.21*t*t-.39*sin(pi*t);
    const head=1.07-.72*t*t;
    return [x+scale*(foot+(head-foot)*u),y+scale*(6.27*t+(.81+1.0*t*t)*(1-u)-.021*sin(pi*u)+.25*(1-t)),
      scale*(.13+.51*(1-u)+sin(pi*u)*(.578+.092*Math.abs(sin(t*rows*pi))))];
  };
  const colors = russet ? ["#cb7240","#b95834","#b15a38","#c56539"] : ["#e1bd86","#d3ac73","#d9ba89","#d3ac78"];
  const end=x-.25*scale;
  const top=y+8.42*scale;
  g.rod([x,.81,0],[end,top,0],.103*scale,teak,10,.057*scale);
  for(let j=0;j<=rows;j++){
    const h=j/rows;
    const r=(j===0||j===rows ? .052 : .026)*scale;
    for(let i=0;i<cols;i++) {
      const u=i/cols, v=(i+1)/cols;
      if(j<rows){
        const k=(j+.5)/rows, m=(j+1)/rows;
        const paper=colors[(j*7+Math.floor(i/3))%4];
        g.quad(at(u,h),at(v,h),at(v,k),at(u,k),paper);
        g.quad(at(u,k),at(v,k),at(v,m),at(u,m),paper);
        if(i%3===0||i===cols-1) g.rod(at(u,h),at(u,m),r*.31,cord,4);
      }
      g.rod(at(u,h),at(v,h),r,j===rows?teak:cord,5);
    }
    // The sheet bridle fans out into the trailing edge.
    if(j%2===0) g.rod(at(0,h),[x-3.3*scale,1.62,.8*scale],.014,cord,4);
    if(j<rows) {
      for(const u of [0,1]) g.rod(at(u,h),at(u,(j+1)/rows),.024*scale,teak,5);
    }
  }
  for(const u of [0,.57,1]) g.rod([end,top,0],at(u,1),.018,tar,5);
  for(const s of [-1,1]) {
    g.rod([end,top-.05,0],[x-.8,.84,s*.17],.02,cord,5);
    g.rod([end,top-.32,0],[x+1.33,.84,s*.11],.019,cord,5);
  }
  const pennant=(u,v)=>[end-u*1.95*scale,top+(.13+.117*sin(6*u)-.28*u-.45*v*(1-u))*scale,.25*sin(u*6.6)*scale];
  for(let i=0;i<7;i++){
    const u=i/8, v=(i+1)/8;
    g.quad(pennant(u,0),pennant(u,1),pennant(v,1),pennant(v,0),lacquer);
  }
  g.tri(pennant(7/8,0),pennant(7/8,1),pennant(1,0),lacquer);
  g.ball(end,top+.14*scale,0,.09,.125,.09,brass,7);
}

export function junk(g) {
  const {side,height} = hull(g,true);
  sail(g,-.252,1.7,1,false);
  sail(g,3.08,1.56,.681,true);
  g.rod([-.502,9.97,0],[2.91,7.235,0],.021,cord,5);
  g.rod([-.502,9.97,0],[-4.81,1.84,0],.02,cord,5);
  g.rod([2.91,7.235,0],[5,1.34,0],.018,cord,5);

  // Stern gallery and raised canopy.
  g.box(-3.255,1.225,0,2.6,.731,1.69,tar);
  g.box(-3.255,1.693,0,2.76,.26,1.96,teak);
  g.box(-3.255,2.077,0,2.46,.56,1.78,"#553328");
  g.box(-3.255,2.372,0,2.84,.087,2.142,tar);
  for(const s of [-1,1]){
    g.box(-3.255,2.039,s*.898,2.18,.291,.022,"!#ef9946");
    for(let i=0;i<12;i++) g.box(-4.352+i*.2,2.063,s*.926,.047,.425,.043,teak);
    g.box(-3.255,2.057,s*.924,2.241,.025,.04,ochre);
    g.box(-3.255,1.847,s*.938,2.422,.062,.096,brass);
    for(let i=0;i<9;i++) {
      const t=i*.143-.57;
      g.rod([5*t,height(t),s*side(t)],[5*t,height(t)+.303,s*side(t)],.039,teak,5);
      if(i){
        const p=t-.143;
        g.rod([5*p,height(p)+.303,s*side(p)],[5*t,height(t)+.303,s*side(t)],.034,ochre,5);
      }
    }
    // Painted eyes sit flush against the last broad strake.
    const a=[4.283,.892,s*.252], b=[4.445,.892,s*.529];
    g.rod(a,b,.169,brass,12);
    g.rod(b,[4.456,.892,s*.548],.103,tar,10);
  }
  g.rod([-4.62,2.023,0],[-5.24,-.21,0],.092,teak,6);
  g.beam([-4.938,1.063,0],[-5.33,-.25,0],.115,.45,tar);
  for(const x of [.66,1.527,2.366]) {
    g.box(x,1.137,0,.676,.501,1.48,ochre);
    for(const dx of [-.203,.203]) g.box(x+dx,1.137,0,.047,.517,1.5,tar);
  }
}

export function sampan(g) {
  hull(g,false);
  // Reed mat stretched over bamboo hoops. The dark inner partitions
  // make the ends of the arched tunnel read from the quay.
  const point = (x,i) => [x,.403+.956*sin(i*pi/12),.702*cos(i*pi/12)];
  const ribs=[-1.87,-1.305,-.74,-.175,.39,.955];
  for(let j=0;j<ribs.length;j++){
    const x=ribs[j];
    for(let i=0;i<12;i++){
      if(j) g.quad(point(ribs[j-1],i),point(x,i),point(x,i+1),point(ribs[j-1],i+1),
        ["#99663a","#835834","#a37446","#93643d"][(j*2+i)%4]);
      g.rod(point(x,i),point(x,i+1),.024,tar,4);
      if(j===2)g.tri(point(x,i),point(x,i+1),[x,.405,0],tar);
    }
  }
  for (const i of [0,2,10,12]) g.rod(point(-1.882,i),point(.972,i),.031,teak,5);

  // Standing ferryman with a bamboo pole.
  for(const s of [-1,1]) {
    g.rod([1.681+.172*s,.460,.108*s],[1.682,.98,.088*s],.076,"#3c3934",6,.098);
    g.ball(1.758+.126*s,1.171-.197*s,.411,.065,.069,.055,"#a86a44",6);
    g.rod([1.66,1.355,.188*s],[1.789,1.211+.099*s,.241*s],.084,"#425861",6,.061);
    g.rod([1.789,1.211+.099*s,.241*s],[1.758+.126*s,1.171-.197*s,.411],.049,"#925737",6,.041);
  }
  g.rod([1.674,.932,0],[1.66,1.394,0],.229,"#425861",8,.161);
  g.rod([1.672,1.044,0],[1.672,1.129,0],.218,"#263237",8);
  g.ball(1.672,1.548,0,.139,.179,.124,"#9d5d39");
  g.rod([1.676,1.633,0],[1.676,1.818,0],.375,bamboo,12,.046);
  g.rod([1.676,1.617,0],[1.676,1.633,0],.376,cord,12);
  g.rod([.83,2.618,.411],[2.664,-.239,.411],.021,bamboo,6);
}
