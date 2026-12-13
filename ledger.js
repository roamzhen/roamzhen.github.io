// Desk in local metres. All the objects share the same geometry buffer.
const {cos,sin,PI} = Math;
const gold="#d6a04f", glint="#f4d580", bronze="#88562d", patina="#5a3928";
const ink="#41322a", leather="#663722", vermilion="#ae3521", jade="#145444";

// Lathe profile, [height, radius, colour of the face above this ring].
// Shared ring vertices leave no end caps inside the turned brass parts.
function turn(g,x,z,profile,n=18) {
  let prev;
  for(const [y,r,c] of profile){
    const ring = [];
    for(let i=0;i<n;i++){
      const t=i*2*PI/n;
      ring.push([x+r*cos(t),y,z+r*sin(t)]);
    }
    if(prev) for(let i=0;i<n;i++){
      const j=(i+1)%n;
      if(!prev.r) g.tri(prev.ring[i],ring[i],ring[j],prev.c);
      else if(!r) g.tri(prev.ring[i],ring[i],prev.ring[j],prev.c);
      else g.quad(prev.ring[i],ring[i],ring[j],prev.ring[j],prev.c);
    }
    prev={c,ring,r};
  }
}

function lamp(g,x,z) {
  // Heavy stepped base, fluted stem and a swivel joint.
  turn(g,x,z,[
    [0,.15,patina],[.007,.154,bronze],[.018,.154,gold],[.023,.15,glint],
    [.027,.146,bronze],[.03,.132,patina],[.035,.13,gold],[.04,.127,gold],
    [.044,.098,bronze],[.061,.076,gold],[.066,.066,glint],[.07,.062,patina],
    [.077,.064,bronze],[.084,.049,gold],[.103,.036,patina],[.11,.031,gold],
    [.115,.039,bronze],[.122,.039,glint],[.125,.031,bronze],[.138,.022,gold],
    [.308,.022,bronze],[.32,.031,glint],[.325,.039,bronze],[.334,.036,gold],
    [.344,.027,bronze],[.366,.037,gold],[.381,.03,glint],[.39,.014,gold],[.391,0]
  ],24);
  for(let i=0;i<10;i++){
    const a=i*PI/5, px=x+.021*cos(a), pz=z+.021*sin(a);
    g.rod([px,.133,pz],[px,.311,pz],.0032, i%2?gold:bronze,5);
  }
  // The polished harp curves around both sides of the shade.
  for(const s of [-1,1]){
    const at=(u,v)=>[x+s*u,v,z];
    let prev=at(.016,.359);
    for(let i=1;i<=15;i++) {
      const a=i*PI/30;
      const p=at(.016+.219*sin(a),.359+.186*(1-cos(a)));
      g.rod(prev,p,.011,i<13?gold:bronze,8);
      prev=p;
    }
    g.rod(at(.201,.545),at(.252,.545),.023,bronze,12);
    g.rod(at(.231,.545),at(.241,.545),.036,gold,12);
    g.rod(at(.241,.545),at(.255,.545),.028,glint,12,.015);
    g.ball(x+s*.255,.545,z,.012,.017,.017,bronze);
  }
  // Curved emerald glass, enamel lining and rolled brass lip. The front edge
  // is slightly raised so the diffuser is visible from the writing position.
  const rings=[[-.214,.31],[-.209,.62],[-.199,.87],[-.182,.965],[-.15,1],
    [.15,1],[.182,.965],[.199,.87],[.209,.62],[.214,.31]];
  const tones=["#09614b","#087854","#109162","#148657","#197650","#1a7551",
    "#23825d","#358e69","#2f956d","#50a780","#78b492","#25855e","#116c48",
    "#0c563d","#0b4e39","#0a4432","#0c4c39","#0a5c40","#0a492f","#113728"];
  const point=(i,j)=>{
    const [u,r]=rings[i], a=j*PI/tones.length;
    return [x+u,.49+.18*r*sin(a)+.012*cos(a),z+.122*r*cos(a)];
  };
  const last = rings.length-1;
  for(let i=0;i<last;i++){
    for(let j=0;j<tones.length;j++){
      g.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),
        i===0||i===last-1?jade:tones[j]);
    }
    g.quad(point(i,0),point(i+1,0),point(i+1,20),point(i,20),"!#ffe9aa");
    for(const j of [0,20]) g.rod(point(i,j),point(i+1,j),.004,gold,6);
  }
  for(const i of [0,last]){
    const center=[x+rings[i][0],.49,z];
    for(let j=0;j<20;j++) g.tri(center,point(i,j),point(i,j+1),jade);
  }
  g.rod([x-.159,.49,z+.091],[x+.159,.49,z+.091],.016,"!#ffce74",10);
  // Pull chain with a turned pear-shaped weight.
  const px=x+.136, pz=z+.065;
  g.rod([px,.49,pz],[px,.254,pz],.002,gold,5);
  for(let i=0;i<17;i++) g.ball(px,.48-i*.013,pz,.0039,.004,.0039,glint,5);
  turn(g,px,pz,[[.221,0,bronze],[.224,.012,gold],[.235,.014,gold],[.25,.005,glint],[.26,.005,gold],[.26,0]],10);
  g.glow(x,.485,z+.05,.38,"#ffbc60");
}

function book(g){
  const front=.416, back=-.148;
  g.box(0,.009,.134,.842,.018,.603,"#4d251d");
  g.box(0,.02,.134,.826,.008,.587,"#955739");
  const rise=t=>.052+.036*sin(t*PI*.9)+.013*(1-Math.exp(-14*t));
  const n=24;
  for (const side of [-1,1]) {
    const p=(u,z,lift=0)=>[side*(.003+u*.397),rise(u)+lift,z];
    for(let i=0;i<n;i++){
      const u=i/n,v=(i+1)/n;
      g.quad(p(u,back),p(u,front),p(v,front),p(v,back),i===0?"#ba9666":i===1?"#dfc798":"#fff0cd");
      for(const z of [front,back]) {
        const edge=(u,t)=>[p(u,z)[0],.024+(rise(u)-.024)*t,z];
        for(let b=0;b<7;b++){
          g.quad(edge(u,b/7),edge(v,b/7),edge(v,(b+1)/7),edge(u,(b+1)/7),
            b%2?"#e2c496":"#d1ac7a");
        }
      }
    }
    g.box(side*.397,.047,.134,.009,.048,.563,"#d6ae76");
    // Ruled sheets. Follow the curve of the paper rather than floating a
    // rectangular decal above the arch.
    const line=(u,v,z,width,color)=>{
      const k=Math.ceil((v-u)*n);
      for(let i=0;i<k;i++){
        const a=u+(v-u)*i/k,b=u+(v-u)*(i+1)/k;
        g.quad(p(a,z,.0012),p(b,z,.0012),p(b,z+width,.0012),p(a,z+width,.0012),color);
      }
    };
    for(let k=0;k<11;k++){
      const u=.076+.087*k;
      g.quad(p(u,-.09,.0011),p(u+.0037,-.09,.0011),p(u+.0037,.382,.0011),p(u,.382,.0011),"#bd7961");
    }
    for(const z of [-.091,-.047,.269,.373,.382]) line(.074,.951,z,.0025,"#b5573e");
    line(.073,.95,-.102,.002,vermilion);
    for(let j=0;j<10;j++){
      const u=.088+j*.087;
      line(u,u+.047,-.073,.011,"#785143");
      const entries = 3+((j+side+1)*7)%8;
      for(let i=0;i<entries;i++){
        const z=-.023+.025*i;
        const width=.027+.028*Math.abs(sin((j*21+i*8+side)*3.17));
        line(u,u+width,z,.0046,ink);
        line(u+.015,u+.039,z+.009,.003,"#785943");
      }
      if(j%3) line(u,u+.049,.298,.006,ink);
    }
    if(side===1) {
      // Vermilion seal, open centre and reverse strokes.
      for(let i=0;i<10;i++) {
        const row=[255,129,189,165,181,137,165,189,129,255][i];
        for(let j=0;j<8;j++){
          if(row & (1<<j)) line(.731+j*.021,.752+j*.021,.292+i*.0068,.0068,vermilion);
        }
      }
    }
  }
  g.box(0,.042,.134,.007,.025,.562,"#9b643d");
  g.box(0,.054,.336,.012,.002,.164,"#933831");
  g.box(0,.035,.421,.012,.044,.004,"#9a3829");
  g.box(0,.021,.456,.012,.002,.073,vermilion);
}

function pen(g) {
  const p=t=>[-.31+.617*t,.112+.012*t,.276-.787*t];
  for(const [from,to,r1,r2,c] of [
    [0,.035,.001,.012,glint],[.035,.043,.012,.012,bronze],
    [.043,.094,.01,.013,"#202426"],[.094,.101,.014,.014,gold],
    [.101,.226,.014,.014,"#173735"],[.226,.234,.015,.015,gold],
    [.234,.307,.016,.015,"#172627"],[.307,.314,.015,.013,gold],
    [.314,.319,.013,.004,ink]
  ]) g.rod(p(from),p(to),r1,c,12,r2);
  g.rod([-.162,.135,.091],[-.119,.135,.035],.0026,gold,6);
  g.rod([-.119,.135,.035],[-.119,.123,.035],.0025,gold,6);
}

function inkpot(g,x,z) {
  turn(g,x,z,[[0,.076,"#122329"],[.021,.084,"#1f373a"],[.091,.084,"#31484c"],
    [.118,.049,"#152827"],[.136,.046,bronze],[.138,.056,gold],[.142,.056,bronze],
    [.16,.056,gold],[.163,.055,glint],[.164,.046,patina],[.167,.041,bronze],[.17,0]],8);
  g.box(x,.06,z+.082,.06,.039,.004,"#d7bb82");
  g.box(x,.061,z+.085,.027,.019,.002,vermilion);
}

function boundVolume(g,x,y,z,w,h,d,c,a) {
  const local=(u,v)=>[x+u*cos(a)+v*sin(a),z-u*sin(a)+v*cos(a)];
  const block=(u,t,v,b,height,l,color)=>{
    const [X,Z]=local(u,v);
    g.box(X,y+t,Z,b,height,l,color,0,a);
  };
  block(0,h/2,0,w-.013,h-.014,d-.018,"#d9bd8a");
  for(const t of [.006,h-.006]) block(0,t,0,w,.012,d,c);
  block(0,h/2,d/2-.013,w-.001,h-.002,.028,c);
  for(const u of [-.41,-.35,.35,.41]) block(u*w,h/2,d/2,.007,h,.007,gold);
  block(0,h/2,d/2+.002,w*.405,h*.602,.003,bronze);
  block(0,h/2,d/2+.004,w*.38,h*.493,.002,patina);
  block(0,h/2,d/2+.006,w*.26,.005,.002,glint);
  for(const t of [.016,.023]){
    for(const s of [-1,1]){
      block(s*(w/2-t),h+.0009,0,.002,.0016,d-2*t,gold);
      block(0,h+.0009,s*(d/2-t),w-2*t,.0016,.002,gold);
    }
  }
  // Thin gold diamond and spine tooling.
  const stamp=(u,v)=>{
    const [X,Z]=local(u,v);
    return [X,y+h+.001,Z];
  };
  for(const s of [-1,1]){
    for(const t of [-1,1]) g.beam(stamp(s*.065,0),stamp(0,t*.084),.003,.0016,gold);
  }
  block(0,h+.001,0,.061,.002,.016,gold);
}

function seal(g) {
  const x=-.914,z=.214;
  // Cinnabar paste in a shallow brass pan beside a lacquer stamp.
  turn(g,x,z,[[0,.077,bronze],[.032,.086,gold],[.037,.086,glint],[.037,.077,bronze],
    [.032,.077,"#bc2916"],[.033,0]],20);
  g.box(-.743,.024,.218,.084,.048,.084,bronze,0,-.26);
  g.box(-.743,.046,.218,.087,.009,.087,gold,0,-.26);
  turn(g,-.743,.218,[[.05,.036,bronze],[.071,.026,gold],[.073,.029,vermilion],
    [.093,.02,"#72241b"],[.13,.03,"#8a3023"],[.16,.041,vermilion],[.184,.036,leather],
    [.196,.019,bronze],[.198,.013,gold],[.199,0]],12);
}

function loupe(g) {
  const x=.668, z=.238;
  // A short specular streak leaves the wood visible through the glass.
  const lens=(a,r)=>[x+r*cos(a),.022,z+r*sin(a)];
  for(let i=0;i<9;i++) {
    const a=3.35+i*.112, b=a+.112, r=t=>.097-.006*sin(t*PI/9);
    g.quad(lens(a,.097),lens(a,r(i)),lens(b,r(i+1)),lens(b,.097),"#efdbab");
  }
  turn(g,x,z,[[.003,.115,bronze],[.011,.119,gold],[.031,.119,glint],[.036,.115,gold],
    [.036,.106,patina],[.008,.106,bronze],[.003,.115]],32);
  const p=t=>[x+t*.88,.0245,z+t*.475];
  g.rod(p(.114),p(.151),.014,bronze,10);
  g.rod(p(.151),p(.172),.022,gold,12);
  g.rod(p(.172),p(.388),.018,leather,12,.024);
  g.rod(p(.388),p(.403),.024,gold,12,.022);
  for(const u of [.188,.197,.358,.367]){
    const r=.02+.028*(u-.172);
    g.rod(p(u),p(u+.004),r,bronze,10);
  }
}

export function ledger(g) {
  lamp(g,-.73,-.26);
  book(g);
  pen(g);
  inkpot(g,-.517,.051);
  boundVolume(g,.764,0,-.193,.439,.088,.478,"#492724",.062);
  boundVolume(g,.769,.088,-.192,.402,.072,.457,"#32514c",-.081);
  boundVolume(g,.752,.16,-.18,.373,.081,.43,"#753523",.143);
  seal(g);
  loupe(g);
}
