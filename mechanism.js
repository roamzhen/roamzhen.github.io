// Mantel clock on the riverside desk. The train uses a common tooth pitch.
const tau = 2 * Math.PI;
const jade='#1b4642', enamel='#37605a', gold='#d49a4d', rim='#f2cd84', bronze='#84502a';
const walnut='#733922', edge='#43241b', dark='#182725';

export function gear(g, teeth) {
  const radius=.007*teeth;
  const point=(a,r,z)=>[Math.cos(a)*r,Math.sin(a)*r,z];
  for (let i=0;i<teeth;i++) {
    const a=i*tau/teeth,b=(i+1)*tau/teeth;
    const root=radius-.009;
    // Inner edge, machined front bevel, raised teeth and shaded flanks.
    for (const [r,z,s,w,c] of [[root*.73,-.033,root*.73,-.006,bronze],
      [root*.73,-.006,root*.77,0,rim],[root*.77,0,root,0,gold],[root,0,root,-.033,bronze]]) {
      g.quad(point(a,r,z),point(b,r,z),point(b,s,w),point(a,s,w),c);
    }
    g.box(...point(a,radius, -.016),.022,.019,.033,gold,0,0,a);
  }
  for(let i=0;i<6;i++) {
    const a=i*tau/6;
    g.box(...point(a,radius*.375,-.019),radius*.745,.023,.027,gold,0,0,a);
    g.box(...point(a,radius*.375,-.005),radius*.745,.004,.003,rim,0,0,a);
  }
  for(const [r,z,w,c] of [[.045,-.036,.002,bronze],[.037,.002,.01,rim],[.021,.01,.025,bronze],[.015,.025,.03,gold]])
    g.rod([0,0,z],[0,0,w],r,c,20);
  g.box(0,0,.031,.021,.004,.002,edge);
}

export function mantel(g) {
  const pin=(x,y,z,r=.012)=>{
    g.rod([x,y,z-.01],[x,y,z+.005],r,bronze,12,r*.8);
    g.rod([x,y,z+.005],[x,y,z+.01],r*.8,rim,12,r*.63);
    g.box(x,y,z+.011,r,.003,.002,edge,0,0,.65);
  };
  // Stepped plinth, feet, rails, and brass inlay.
  for(const side of [-1,1]) {
    for(const z of [-.246,.13]) {
      const x=side*.923;
      g.rod([x,.003,z],[x,.076,z],.082,edge,20,.058);
      g.rod([x,.014,z],[x,.027,z],.082,gold,20,.079);
    }
    const x=side*1.013;
    g.box(x,.403,-.177,.084,.51,.134,walnut);
    for (const y of [.192,.22,.605,.655]) g.box(x,y,-.177,.104,.021,.145,gold);
  }
  for(const [y,w,h,d,c] of [[.079,2.26,.05,.56,edge],[.111,2.24,.015,.54,gold],
    [.143,2.203,.049,.515,walnut],[.175,2.163,.014,.49,rim],[.192,2.15,.02,.46,jade]]) {
    g.box(0,y,-.066,w,h,d,c);
  }
  g.box(0,.126,.215,1.915,.027,.006,bronze);
  for(let i=-20;i<=20;i++)g.box(i*.046,.125,.22,.005,i%5?.013:.022,.008,rim);
  // Enamel backplate with silvered rivets below the escapement.
  g.box(-.52,.467,-.164,.971,.586,.108,jade);
  g.box(-.52,.46,-.105,.918,.51,.016,dark);
  for(const x of [-.944,-.05]) for(const y of [.26,.52]) pin(x,y,-.097);
  for(const [r,z,w,c] of [[.486,-.202,-.114,edge],[.47,-.114,-.067,gold],[.45,-.067,-.043,jade]]) {
    g.rod([-.541,.842,z],[-.541,.842,w],r,c,72);
  }
  // Raised date card, its sides held in slide rails with a pair of sprung clips.
  const mid=.51, y=.691;
  for(const [w,h,z,c] of [[1.074,1.04,-.154,edge],[1.055,1.018,-.108,gold],
    [1.027,.985,-.062,jade],[.946,.91,-.018,rim],[.935,.9,.007,bronze],[.91,.88,.034,edge]]) {
    g.box(mid,y,z,w,h,.05,c);
  }
  for(const side of [-1,1]){
    const x=mid+side*.49;
    g.box(x,y,-.016,.015,.957,.016,enamel);
    for(const j of [-1,1]) pin(x,y+j*.46,-.012,.016);
    const hook=mid+side*.28;
    g.box(hook,1.128,.047,.07,.124,.061,bronze);
    g.rod([hook-.043,1.158,.081],[hook+.043,1.158,.081],.022,gold,12);
    g.box(hook,1.104,.085,.046,.092,.015,gold,.07);
    pin(hook,1.085,.097,.009);
    // Two warm pilot lamps flank the plinth.
    const lx=side*1.113;
    g.rod([lx,.139,0],[lx,.329,0],.04,bronze,16);
    g.rod([lx,.307,0],[lx,.432,0],.037,'!#ffc872',16);
    for(const h of [.305,.428]) g.rod([lx,h,0],[lx,h+.018,0],.053,gold,16);
    g.ball(lx,.449,0,.036,.032,.036,bronze);
    g.glow(lx,.369,.044,.293,'#ff8e29');
  }
  const l=mid-.442,r=mid+.442,t=y+.428,b=y-.428;
  g.quad([l,t,.061],[r,t,.061],[r,b,.061],[l,b,.061],'#ffffff',[[10,0],[11,0],[11,1],[10,1]]);
}
