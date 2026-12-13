// A separate ledger spread for the seated accounts viewpoint. Geometry is in
// metres. Only the two writing surfaces sample the current month's page atlas.
const {sin, cos, PI} = Math;
const gilt="#ca9551", light="#eac37d", brass="#92602e", dark="#543322";
const mahogany="#713d2d", edge="#a46037", ebony="#35231e", wine="#812d20";

// Lathed parts. The colour on a profile ring paints the band up to the next.
function turned(g,x,z,profile,n=18) {
  let previous, color;
  for (const [h,r,c] of profile) {
    const ring = Array.from({length:n},(_,i)=>{
      const a=2*PI*i/n;
      return [x+cos(a)*r,h,z+sin(a)*r];
    });
    if(previous) for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      if(r===0) g.tri(previous[i],previous[j],ring[i],color);
      else g.quad(previous[i],previous[j],ring[j],ring[i],color);
    }
    previous=ring;
    color=c;
  }
}

function spread(g) {
  const center=.1, back=-.395, front=.465, base=.028;
  // Blue cloth boards with reinforced corners and a recessed central binding.
  g.box(center,.006,.035,1.285,.012,.908,"#261b18");
  g.box(center,.016,.035,1.275,.022,.9,"#24423e");
  g.box(center,.026,.035,1.258,.004,.883,"#6d4634");
  g.box(center,.042,.035,.03,.034,.862,"#674530");
  for(const s of [-1,1]){
    const X=u=>center+s*(.009+.606*u);
    const Y=u=>.059+.026*(1-Math.exp(-14*u))+.024*sin(u*PI*.96);
    const U=u=>10.5+s*.5*u;
    const steps=28;
    for(let i=0;i<steps;i++){
      const a=i/steps,b=(i+1)/steps;
      // Walk left to right on both pages so the printed ink isn't mirrored.
      const l=s===1?a:b, r=s===1?b:a;
      g.quad([X(l),Y(l),back],[X(l),Y(l),front],[X(r),Y(r),front],[X(r),Y(r),back],
        "#fff8df",[[U(l),0],[U(l),1],[U(r),1],[U(r),0]]);
      for(const z of [front,back]){
        const p=(t,k)=>[X(t),base+(Y(t)-base)*k,z];
        for(let k=0;k<9;k++){
          const u=k/9,v=(k+1)/9;
          g.quad(p(a,u),p(b,u),p(b,v),p(a,v),["#d5b487","#bc986c","#dec19b"][k%3]);
        }
      }
    }
    for(let j=0;j<9;j++) {
      const h=k=>base+(Y(1)-base)*k/9;
      g.quad([X(1),h(j),back],[X(1),h(j),front],[X(1),h(j+1),front],[X(1),h(j+1),back],
        j%2?"#d1ab72":"#ecd4ab");
    }
    for(const z of [-.409,.479]){
      g.box(center+s*.59,.028,z,.094,.004,.011,gilt);
      g.box(center+s*.63,.028,z-.031*Math.sign(z),.011,.004,.067,brass);
    }
  }
  // Exposed thread passes along the gutter, never over a writing surface.
  for(let j=0;j<9;j++){
    const z=-.356+j*.098;
    g.rod([center-.008,.059,z],[center+.008,.059,z+.013],.0029,light,5);
  }
  // A silk marker hangs out below the last page.
  g.box(.32,.024,.519,.036,.004,.076,"#9d3727");
  g.tri([.302,.026,.557],[.32,.026,.557],[.302,.026,.577],wine);
  g.tri([.338,.026,.557],[.32,.026,.557],[.338,.026,.577],wine);
}

function abacus(g) {
  // Two heaven beads and five earth beads on each of eleven rods.
  const a=-.121, x=-.92,z=-.019;
  const p=(u,h,v)=>[x+u*cos(a)+v*sin(a),h,z-u*sin(a)+v*cos(a)];
  const block=(u,h,v,w,t,d,c)=>g.box(...p(u,h,v),w,t,d,c,0,a);
  block(0,.005,0,.66,.01,.38,"#38211a");
  block(0,.014,0,.65,.015,.371,"#573224");
  for(const s of [-1,1]){
    block(s*.321,.042,0,.032,.082,.4,mahogany);
    block(0,.042,s*.184,.612,.082,.032,mahogany);
    block(0,.084,s*.184,.604,.002,.005,edge);
    block(s*.321,.084,0,.005,.002,.392,edge);
    for(const t of [-1,1]){
      block(s*.3,.087,t*.184,.074,.006,.032,gilt);
      block(s*.321,.087,t*.152,.032,.006,.032,brass);
      g.rod(p(s*.32,.09,t*.184),p(s*.32,.093,t*.184),.006,dark,8);
    }
  }
  block(0,.049,-.048,.61,.069,.018,"#7c4224");
  block(0,.084,-.048,.61,.002,.003,light);
  const digit=[0,3,5,2,0,4,1,7,5,0,3];
  // Flattened turned hardwood beads. Omit the drilled end caps around the rod.
  function bead(u,v,c) {
    const n=9;
    const ring=(angle,r,d)=>p(u+cos(angle)*r,.052+sin(angle)*r,v+d);
    let prev;
    for(const [r,d,tint] of [[.009,-.015,c],[.024,-.006,c],[.025,.004,c],[.009,.015,ebony]]) {
      const next=Array.from({length:n},(_,i)=>ring(i*2*PI/n,r,d));
      if(prev) for(let i=0;i<n;i++){
        const j=(i+1)%n;
        g.quad(prev[i],prev[j],next[j],next[i],tint);
      }
      prev=next;
    }
  }
  for(let i=0;i<11;i++){
    const u=(i-5)*.055;
    g.rod(p(u,.052,-.171),p(u,.052,.171),.006,gilt,6);
    const colors=["#7f4020","#583021","#823f23","#5f301e"];
    for(let j=0;j<7;j++){
      const v=j===0?-.151:j===1?(digit[i]>=5?-.073:-.119):
        (j-2<digit[i]%5?-.022:.023)+(j-2)*.032;
      bead(u,v,colors[(i*3+j)%4]);
    }
    if(i%3===2) g.rod(p(u,.085,-.048),p(u,.087,-.048),.0048,light,6);
  }
}

function lamp(g) {
  // Short green shade so the light sits behind, not over, the ledger.
  const x=-.927,z=-.468;
  turned(g,x,z,[[0,.138,dark],[.012,.14,brass],[.023,.137,light],[.026,.13,gilt],
    [.042,.086,brass],[.046,.062,gilt],[.06,.046,dark],[.07,.038,light],
    [.079,.034,gilt],[.092,.021,brass],[.237,.019,gilt],[.246,.03,light],
    [.254,.029,gilt],[.271,.024,brass],[.278,0]],20);
  for(const s of [-1,1]){
    const arc=t=>[x+s*.207*sin(t),.393-.143*cos(t),z];
    for(let i=0;i<12;i++)g.rod(arc(i*PI/24),arc((i+1)*PI/24),.01,gilt,7);
    g.rod([x+s*.172,.393,z],[x+s*.23,.393,z],.019,brass,10);
    g.rod([x+s*.192,.393,z],[x+s*.215,.393,z],.027,light,10,.021);
  }
  const bands=["#123826","#104b34","#0d6948","#127151","#19885f","#409777",
    "#84c0a3","#38946b","#26815d","#1c775a","#136443","#09432b"];
  const sections=[[-.19,.31],[-.183,.71],[-.163,.95],[-.144,1],[.144,1],[.163,.95],[.183,.71],[.19,.31]];
  const point=(i,j)=>{
    const [u,r]=sections[i],a=j*PI/bands.length;
    return [x+u,.349+.148*r*sin(a)+.015*cos(a),z+.11*r*cos(a)];
  };
  for(let i=0;i<7;i++){
    for(let j=0;j<12;j++){
      g.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),
        i===0||i===6?"#165537":bands[j]);
    }
    g.quad(point(i,0),point(i+1,0),point(i+1,12),point(i,12),"!#ffe89e");
    for(const j of [0,12]) g.rod(point(i,j),point(i+1,j),.004,gilt,5);
  }
  for(const i of [0,7]){
    for(let j=0;j<12;j++) g.tri([x+sections[i][0],.349,z],point(i,j),point(i,j+1),"#116342");
  }
  g.rod([x+.115,.35,z+.068],[x+.115,.167,z+.068],.002,light,5);
  g.ball(x+.115,.168,z+.068,.009,.016,.009,gilt,8);
  g.glow(x,.342,z+.078,.36,"#ffbf5d");
}

function books(g){
  // Sewn thread bindings with a paper title slip on each blue cloth cover.
  const bindings=["#24433e","#654537","#223747"];
  const volumes=[[1.114,-.359,.049],[1.126,-.351,-.054],[1.104,-.358,.071]];
  for(let i=0;i<3;i++){
    const [x,z,a]=volumes[i], y=i*.061;
    const p=(u,t,v)=>[x+cos(a)*u+sin(a)*v,y+t,z-sin(a)*u+cos(a)*v];
    const box=(u,t,v,w,h,d,c)=>g.box(...p(u,t,v),w,h,d,c,0,a);
    box(0,.031,0,.498,.048,.31,"#e3c49a");
    for(const h of [.004,.057])box(0,h,0,.514,.008,.328,bindings[i]);
    box(0,.03,-.154,.512,.059,.024,bindings[i]);
    for(const h of [.016,.024,.041])box(0,h,.155,.493,.0015,.002,"#a9885f");
    if(i!==2) continue;
    box(.081,.061,.087,.282,.002,.067,"#e9ce9b");
    box(.081,.062,.087,.271,.0019,.058,wine);
    box(.081,.063,.087,.268,.0019,.055,"#f7e0ae");
    for(let j=0;j<5;j++){
      const u=-.035+.043*j;
      box(u,.065,.085,.02,.0015,.002,ebony);
      box(u+.003,.065,.088,.004,.0015,.022,ebony);
      box(u-.006,.065,.08,.003,.0015,.012,ebony);
    }
    g.rod(p(-.242,.064,-.128),p(.242,.064,-.128),.0025,light,5);
    for(let j=0;j<8;j++){
      const u=-.242+.069*j;
      g.rod(p(u,.064,-.128),p(u,.063,-.166),.0025,light,5);
      g.rod(p(u,.063,-.166),p(u,.002,-.166),.0025,light,5);
    }
  }
}

function stationery(g) {
  // A square seal with a turned red handle, a shallow cinnabar pan and its lid.
  g.box(1.047,.023,.348,.099,.046,.099,brass,0,-.26);
  g.box(1.047,.051,.348,.1,.011,.1,gilt,0,-.26);
  turned(g,1.047,.348,[[.056,.04,brass],[.063,.043,light],[.075,.031,wine],
    [.105,.023,"#641b16"],[.13,.034,wine],[.158,.048,"#a7472c"],[.188,.041,wine],
    [.201,.022,brass],[.203,.017,gilt],[.205,0]],14);
  turned(g,.842,.298,[[0,.081,brass],[.028,.092,gilt],[.037,.09,light],[.037,.081,brass],
    [.03,.081,"#b52c16"],[.032,0]],24);
  turned(g,1.234,-.003,[[0,.093,brass],[.02,.091,gilt],[.033,.067,light],[.035,.06,brass],
    [.038,.055,gilt],[.039,.022,brass],[.053,.016,gilt],[.055,0]],20);
  // Faceted indigo ink jar and a brass-capped fountain pen on its own rest.
  turned(g,.86,-.011,[[0,.076,"#142326"],[.014,.081,"#243938"],[.092,.081,"#3f5250"],
    [.117,.05,"#16292b"],[.13,.047,gilt],[.132,.054,brass],[.154,.054,gilt],
    [.16,.048,light],[.16,.043,dark],[.161,0]],8);
  g.box(.86,.066,.068,.066,.051,.008,"#d6bc8b");
  g.box(.86,.066,.073,.028,.026,.003,wine);
  for(const x of [.91,1.103]) {
    g.box(x,.012,.138,.023,.024,.076,brass);
    for(const s of [-1,1])g.box(x,.029,.138+s*.027,.019,.022,.017,gilt);
  }
  const tip=[.759,.04,.138];
  const part=(a,b,r,c,r2=r)=>g.rod([tip[0]+a,tip[1],tip[2]],[tip[0]+b,tip[1],tip[2]],r,c,12,r2);
  part(0,.044,.001,light,.012);
  part(.044,.105,.012,ebony,.017);
  part(.105,.115,.017,gilt);
  part(.115,.313,.016,"#1a3634");
  part(.313,.323,.018,gilt);
  part(.323,.412,.019,"#182625");
  part(.412,.425,.019,brass,.012);
  g.rod([1.082,.062,.138],[1.166,.062,.138],.003,gilt,6);
  g.rod([1.166,.062,.138],[1.17,.053,.138],.003,gilt,6);
}

export function accounts(g) {
  spread(g);
  abacus(g);
  lamp(g);
  books(g);
  stationery(g);
}
