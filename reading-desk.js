// A lectern with an open album, in metres. The book has its own local frame
// so the fittings follow its incline and the two signatures meet at the fold.
const {cos,sin,PI}=Math;
const gold="#dfb355", edge="#f7d586", brass="#b37d37", antique="#76502a";
const wood="#6b3722", dark="#3b221a", oak="#965631", cord="#a83324", binding="#20473e";
const vellum="#f3daa6", grain="#d9ba81", linen="#efe6ce", blue="#2d566a";

function lathe(g,x,z,steps,n=24) {
  const p=(h,r,i)=>[x+r*cos(i*2*PI/n),h,z+r*sin(i*2*PI/n)];
  for (let k=1;k<steps.length;k++) {
    const [y,r]=steps[k-1], [h,R,color]=steps[k];
    for (let i=0;i<n;i++) {
      const a=p(y,r,i), b=p(h,R,i), c=p(h,R,i+1), d=p(y,r,i+1);
      if(!r) g.tri(a,b,c,color);
      else if(!R) g.tri(a,b,d,color);
      else g.quad(a,b,c,d,color);
    }
  }
}

function album(g) {
  const a=25*PI/180, s=sin(a), c=cos(a);
  const local=(x,y,z)=>[x,.53+y*c+z*s,-.02-y*s+z*c];
  const box=(x,y,z,w,h,d,color)=>g.box(...local(x,y,z),w,h,d,color,-a);
  const sides=[-1,1];

  // Walnut easel on splayed feet with an adjustable brass crosspiece.
  for(const sign of sides) {
    const x=.476*sign;
    g.box(x,.026,-.108,.091,.052,.622,dark);
    g.box(x,.053,-.108,.069,.021,.598,oak);
    g.beam([x,.045,.129],local(x,.388,-.139),.079,.052,wood);
    g.beam([x,.055,-.387],local(x,.103,-.136),.049,.048,wood);
    g.rod([x-.057,.611,-.21],[x+.057,.611,-.21],.019,brass);
  }
  box(0,-.155,-.112,1.35,.116,.057,wood);
  box(0,.294,-.112,1.33,.084,.057,dark);
  box(0,-.486,-.036,1.66,.048,.235,wood);
  box(0,-.48,.083,1.668,.042,.024,oak);
  box(0,-.488,.097,1.582,.006,.006,gold);
  for(const side of sides) {
    box(side*.808,-.477,-.018,.048,.054,.236,brass);
    box(side*.808,-.478,.101,.029,.033,.005,gold);
  }
  box(0,-.481,.099,.209,.034,.005,brass);
  box(0,-.481,.102,.172,.021,.003,dark);

  // Each leaf rises quickly from the sewing, then bows down at its fore edge.
  // The thickness under the fold is reduced so the two page blocks close.
  const bow=t=>.079*(1-Math.exp(-13*t))-.064*t;
  const point=(side,t,v,h=0)=>local(side*.74*t,.44-.88*v,bow(t)+h);
  for(const side of sides) {
    box(side*.417,.024,-.067,.808,.976,.042,binding);
    box(side*.417,.022,-.043,.788,.959,.008,"#a78043");
    box(side*.417,.022,-.037,.778,.953,.009,binding);
    box(side*.82,.022,-.065,.009,.971,.018,brass);
    for(const end of sides) {
      const x=side*.812, y=end*.481+.022;
      box(x-side*.026,y,-.044,.076,.012,.036,gold);
      box(x,y-end*.021,-.044,.014,.057,.036,brass);
      g.tri(local(x,y,-.024),local(x-side*.042,y,-.024),local(x,y-end*.042,-.024),gold);
    }
    const n=24;
    for(let i=0;i<n;i++) {
      const l=i/n, r=(i+1)/n;
      const u=t=>10.5+side*.5*t;
      const face=[point(side,l,1),point(side,r,1),point(side,r,0),point(side,l,0)];
      const uv=[[u(l),1],[u(r),1],[u(r),0],[u(l),0]];
      if(side<0){face.reverse();uv.reverse();}
      g.quad(...face,"#fff8df",uv);

      for(const v of [0,1]){
        const bottom=t=>local(side*.74*t,.44-.88*v,-.033);
        g.quad(point(side,l,v),point(side,r,v),bottom(r),bottom(l),grain);
      }
    }
    for(let i=0;i<11;i++){
      const z=-.033+i*(bow(1)+.033)/11;
      const x=side*(.739-.00075*(i%3));
      g.quad(local(x,-.44,z),local(x,.44,z),local(x,.44,z+.00455),local(x,-.44,z+.00455),i%3 ? vellum : grain);
    }
  }
  // Leather headband, a red ribbon threaded at the tail and two tabs
  // projecting from the edges. No geometry covers the printable area.
  box(0,.022,-.057,.054,.965,.063,dark);
  box(.011,-.455,.002,.028,.03,.006,cord);
  g.quad(local(-.003,-.443,.005),local(.025,-.443,.005),local(.04,-.458,.103),local(.012,-.458,.103),cord);
  g.quad(local(.012,-.458,.103),local(.04,-.458,.103),local(.055,-.543,.129),local(.027,-.537,.129),cord);
  for(const side of sides) {
    const x=side*.79, y=side<0?.102:-.18;
    box(x,y,-.004,.083,.051,.004,side<0?"#4c7368":cord);
    box(x+side*.032,y,-.001,.003,.051,.002,gold);
  }
}

export function lamp(g) {
  const x=-1.022, z=-.155;
  const jade="#2a6253", patina="#173c36";
  lathe(g,x,z,[
    [.002,.14],[.023,.145,antique],[.035,.14,gold],[.04,.131,brass],
    [.047,.129,antique],[.056,.113,brass],[.087,.083,jade],[.092,.085,gold],
    [.106,.059,"#946129"],[.118,.042,brass],[.133,.046,gold],[.141,.029,antique],
    [.244,.026,brass],[.256,.038,gold],[.27,.032,antique],
    [.29,.055,brass],[.312,.062,gold],[.347,.124,patina],[.362,.129,jade],
    [.37,.133,gold],[.383,.132,brass],[.408,.115,jade],[.429,.059,patina],
    [.436,.066,brass],[.446,.065,gold],[.452,.049,antique],[.477,.05,brass],
    [.478,.084,antique],[.488,.086,gold],[.497,.076,brass],
    [.518,.074,"!#f58a28"],[.535,.091,"!#ffa849"],[.568,.111,"!#ffcf70"],
    [.61,.119,"!#ffe194"],[.649,.114,"!#ffe7a5"],[.685,.094,"!#ffdb83"],
    [.708,.062,"!#ffcb60"],[.759,.048,"!#fdb657"],
    [.786,.041,brass],[.839,.04,antique],[.842,.05,gold],[.855,.05,brass],[.858,0,antique]
  ],28);
  for(let i=0;i<16;i++){
    const a=2*PI*i/16;
    const p=(r,h)=>[x+r*cos(a),h,z+r*sin(a)];
    g.rod(p(.046,.125),p(.074,.063),.004,gold,5);
    g.rod(p(.108,.345),p(.068,.427),.006,brass,5);
    g.rod(p(.048,.453),p(.053,.477),.005,antique,5);
  }
  g.rod([x,.454,z],[x+.106,.468,z],.007,brass);
  g.rod([x+.1,.467,z],[x+.116,.469,z],.023,gold,12);
  // Scalloped enamel gallery, with rolled trim and brass ribs.
  for(let k=0;k<48;k++){
    const p=(i,r,y)=>[x+r*cos(i*PI/24),y,z+r*sin(i*PI/24)];
    const profile=i=>{
      const h=.695+.011*cos(i*PI/2);
      return [p(i,.18,h),p(i,.18,h+.009),p(i,.171,.723),p(i,.115,.764),p(i,.061,.772)];
    };
    const f=profile(k), t=profile(k+1);
    for(let j=0;j<4;j++) g.quad(f[j],t[j],t[j+1],f[j+1],[gold,antique,jade,patina][j]);
    if (k%4===0) g.rod(f[2],f[3],.003,brass,4);
  }
  lathe(g,x,z,[[.761,.057],[.77,.078,gold],[.787,.06,brass],[.799,.042,antique]]);
  g.glow(x,.619,z+.108,.58,"#ffb246");
}

export function tea(g) {
  const x=.806, z=.397;
  // Foot ring, porcelain saucer, flared bowl and the tea meniscus.
  lathe(g,x,z,[
    [.002,.071],[.008,.072,blue],[.023,.129,linen],[.032,.143,linen],
    [.038,.143,blue],[.039,.138,gold],[.021,.09,linen],[.022,.053,linen],
    [.026,.047,blue],[.043,.053,linen],[.045,.057,blue],[.054,.065,linen],
    [.072,.078,linen],[.104,.088,linen],[.139,.092,linen],[.143,.093,blue],
    [.152,.096,linen],[.16,.099,blue],[.163,.092,gold],[.149,.088,linen],
    [.148,.083,"#ce8532"],[.148,0,"#8f451c"]
  ],28);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    const p=(da,h,r)=>[x+r*sin(a+da),h,z+r*cos(a+da)];
    for(const s of [-1,1]){
      g.tri(p(0,.076,.083),p(s*.11,.103,.089),p(0,.131,.093),blue);
      g.tri(p(s*.156,.091,.087),p(s*.22,.118,.092),p(s*.045,.11,.091),blue);
    }
    g.tri(p(0,.029,.11),p(-.12,.035,.131),p(.12,.035,.131),blue);
  }
  // Single loop handle with enlarged porcelain joins.
  for(let i=0;i<12;i++){
    const p=k=>[x+.083+.063*sin(k*PI/12),.105+.035*cos(k*PI/12),z];
    g.rod(p(i),p(i+1),.011,linen,7);
  }
}

export function letters(g) {
  const stack=[
    [.49,.36,.106,"#355048",-.14],
    [.47,.327,.064,"#80432d",.083],
    [.41,.321,.091,"#33404b",-.065],
    [.427,.354,.074,"#7f633c",.18],
    [.396,.294,.081,binding,-.14],
  ];
  let y=.004;
  stack.forEach(([w,d,h,tone,a],i)=>{
    const cx=1.074+.01*sin(i*4), cz=-.293;
    const slab=(x,b,z,l,H,t,c)=>g.box(cx+x*cos(a)+z*sin(a),y+b,cz+z*cos(a)-x*sin(a),l,H,t,c,0,a);
    slab(0,h/2,0,w-.019,h-.013,d-.016,grain);
    slab(0,.006,0,w,.012,d,tone);
    slab(0,h-.006,0,w,.012,d,tone);
    if(i%2===0) {
      slab(0,h/2,d*.5,w,h-.005,.021,tone);
      for(const k of [-.399,-.337,.337,.399]) slab(w*k,h/2,d*.5+.012,.009,h-.008,.004,brass);
      slab(0,h/2,d*.5+.012,w*.38,h*.48,.004,antique);
      slab(0,h/2,d*.5+.015,w*.33,h*.34,.004,tone);
    } else {
      slab(-w*.2,h/2,d*.5,.024,.005,.123,cord);
      slab(-w*.2,h*.5-.027,d*.5+.061,.024,.051,.004,cord);
    }
    y+=h+.001;
  });
  // Incoming correspondence with a red wax seal.
  g.box(-.934,.009,.313,.412,.017,.247,grain,0,-.127);
  g.box(-.904,.023,.291,.382,.012,.204,linen,0,.185);
  g.tri([-1.104,.031,.225],[-.738,.031,.156],[-.902,.032,.328],"#ddca9f");
  g.rod([-.902,.031,.319],[-.902,.041,.319],.03,cord,14);
  g.rod([-.902,.041,.319],[-.902,.044,.319],.022,"#8b2e21",14);
  // Pen with a gold nib and cap bands.
  const p=t=>[-.962+.231*t,.045-.002*t,.195+.115*t];
  for(const [l,r,thick,tone] of [[0,.04,.014,gold],[.04,.39,.018,dark],[.39,.415,.019,gold],
    [.415,.803,.015,binding],[.803,.827,.016,brass],[.827,.91,.014,dark]])
    g.rod(p(l),p(r),thick,tone,10);
  g.rod(p(.91),p(1),.011,gold,8,.0006);
}

export function readingDesk(g) {
  album(g);
  lamp(g);
  tea(g);
  letters(g);
}
