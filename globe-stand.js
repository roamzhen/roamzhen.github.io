// Metres from the centre of the foot. The separate globe is free to turn
// inside the two graduated rings on its 18° spindle.
export function globeStand(g) {
  const pi = Math.PI, turn = 2*pi, tilt = pi/10;
  const sn = Math.sin, cs = Math.cos;
  const gold = "#e3b966", brass = "#bd843c", edge = "#f7d788", bronze = "#835126";
  const dark = "#3b261d", walnut = "#653721", polish = "#925330", black = "#31221c";
  const cream = "#ead5a0", ink = "#303b3b";
  function repeat(n,f) { for(let i=0;i<n;i++) f(i,turn*i/n); }
  function block(x,y,z,w,h,d,c) { g.box(x,y,z,w,h,d,c); }
  function ring(x,y,z,r,t,c,n=12,rEnd=r) {
    g.rod([x,y,z],[x,y+t,z],r,c,n,rEnd);
  }
  function axis(x,y,z) {
    return [x*cs(tilt)+y*sn(tilt), .56+y*cs(tilt)-x*sn(tilt), z];
  }

  // Turned mahogany, interrupted by two brass inlays. The stepped profile
  // shares each edge between adjacent faces, including the undercuts.
  const profile = [
    [.218,.003,black], [.222,.013,dark], [.222,.023,polish],
    [.215,.031,brass], [.205,.035,gold], [.202,.039,dark],
    [.183,.044,walnut], [.179,.058,polish], [.161,.066,walnut],
    [.139,.069,dark], [.129,.076,brass], [.124,.082,gold],
    [.093,.086,polish], [.072,.104,walnut], [.063,.119,black],
    [.077,.124,bronze], [.072,.132,gold], [.053,.137,walnut],
    [.039,.151,brass], [.038,.162,bronze], [.054,.168,gold],
    [.054,.177,brass], [.034,.181,bronze]
  ];
  repeat(36,(i,a)=>{
    const b=turn*(i+1)/36;
    const rim=([r,h],v)=>[r*cs(v),h,r*sn(v)];
    for(let k=1;k<profile.length;k++) {
      const lo=profile[k-1], hi=profile[k];
      g.quad(rim(lo,a),rim(hi,a),rim(hi,b),rim(lo,b),hi[2]);
    }
    const cap=profile.at(-1);
    g.tri([0,cap[1],0],rim(cap,b),rim(cap,a),brass);
  });
  block(0,.184,0,.063,.032,.05,bronze);
  block(0,.192,.027,.051,.023,.006,brass);
  g.rod([0,.191,.029],[0,.191,.034],.008,gold);

  // The tail runs past the south pole to meet the clamp on the foot.
  const meridian=(a,r,z)=>axis(-sn(a)*r,cs(a)*r,z);
  const strips=[
    [.377,-.013,bronze], [.377,.013,bronze], [.38,.017,edge],
    [.405,.017,brass], [.409,.013,gold], [.409,-.013,bronze], [.377,-.013,dark]
  ];
  repeat(68,i=>{
    const a=(i-1)*pi/60,b=i*pi/60;
    for(let j=1;j<strips.length;j++){
      const [r,z]=strips[j-1], [R,Z,c]=strips[j];
      g.quad(meridian(a,r,z),meridian(b,r,z),meridian(b,R,Z),meridian(a,R,Z),c);
    }
    const r=i%5===1?.402:.393;
    g.quad(meridian(a-.004,.38,.0175),meridian(a+.004,.38,.0175),
      meridian(a+.004,r,.0175),meridian(a-.004,r,.0175),dark);
  });
  for (const a of [-pi/60,67*pi/60])
    g.quad(meridian(a,.377,-.013),meridian(a,.377,.013),meridian(a,.409,.013),meridian(a,.409,-.013),gold);
  for (const s of [-1,1]) {
    const axle = (y,h,r,c,r2=r) => g.rod(axis(0,y*s,0),axis(0,(y+h)*s,0),r,c,14,r2);
    axle(.342,.013,.046,bronze,.032);
    axle(.355,.026,.017,brass);
    axle(.404,.013,.03,gold,.023);
    axle(.417,.013,.015,bronze);
    g.ball(...axis(0,s*.438,0),.018,.018,.018,gold,10);
  }

  // Bridge the running clearance between the two circles at west.
  g.box(...axis(-.374,0,0),.026,.04,.04,bronze,0,0,-tilt);
  g.rod(axis(-.374,0,.019),axis(-.374,0,.024),.008,edge);
  const parallel=(a,r,h)=>axis(r*sn(a),h,r*cs(a));
  repeat(120,(i,a)=>{
    const b=turn*(i+1)/120;
    const strip=(r,y,R,Y,c)=>g.quad(parallel(a,r,y),parallel(b,r,y),parallel(b,R,Y),parallel(a,R,Y),c);
    strip(.355,.011,.369,.011,gold);
    strip(.369,.011,.369,-.011,brass);
    strip(.369,-.011,.355,-.011,bronze);
    strip(.355,-.011,.355,.011,dark);
    const d=i%5===0?.006:.003, y=i%5===0?-.008:0;
    g.quad(parallel(a-d,.3697,y),parallel(a+d,.3697,y),
      parallel(a+d,.3697,.011),parallel(a-d,.3697,.011),dark);
  });

  // Rounded leather case. Stitching, brass clasps and an old luggage label
  // are thin relief on the face which looks out over the desk.
  const center=.787, leather="#8d4926", trim="#61331d", wear="#b87542";
  block(center,.191,-.16,.605,.36,.286,leather);
  block(center,.191,-.16,.647,.318,.286,leather);
  for(const s of [-1,1]) {
    const x=center+s*.302;
    for(const t of [-1,1]){
      const y=.191+t*.159;
      g.rod([x,y,-.303],[x,y,-.017],.021,leather,10);
      block(x-s*.016,y-t*.013,-.016,.063,.054,.015,trim);
      g.rod([x,y,-.03],[x,y,-.006],.026,trim,10);
      for(const dx of [0,-s*.036])
        g.rod([x+dx,y,-.01],[x+dx,y,-.005],.005,brass,6);
      block(x-s*.017,y+t*.02,-.16,.061,.011,.297,trim);
      if (t<0) block(x-s*.017,.0029,-.16,.045,.0058,.27,dark);
    }
    block(center+s*.318,.191,-.157,.013,.305,.015,dark);
    const a=center+s*.188;
    block(a,.191,-.16,.047,.371,.297,dark);
    block(a,.192,-.01,.038,.348,.006,trim);
    for(let j=0;j<9;j++)
      for(const t of [-1,1]) block(a+t*.016,.05+j*.035,-.006,.002,.019,.002,wear);
    block(a,.248,-.003,.054,.051,.008,gold);
    block(a,.248,.002,.041,.039,.005,dark);
    block(a,.248,.006,.007,.044,.005,brass);
    block(a,.384,-.16,.053,.019,.064,brass);
    block(a,.396,-.166,.036,.009,.032,gold);
    block(a,.371,-.16,.052,.013,.14,trim);
    const h=center+s*.094;
    block(h,.381,-.157,.046,.021,.039,bronze);
    g.rod([h,.39,-.157],[h-s*.013,.426,-.157],.009,gold);
  }
  block(center,.372,-.16,.602,.007,.014,dark);
  g.rod([center-.087,.429,-.157],[center+.087,.429,-.157],.017,dark,10);
  block(center,.216,-.01,.166,.075,.016,bronze);
  block(center,.216,.001,.147,.059,.008,brass);
  block(center,.216,.007,.132,.044,.008,trim);
  for(const s of [-1,1]) block(center+s*.042,.216,.013,.034,.004,.003,gold);
  g.rod([center,.216,.01],[center,.216,.014],.014,gold);
  g.box(.532,.156,-.009,.099,.119,.02,cream,0,0,.23);
  g.box(.532,.173,.002,.071,.052,.003,"#426362",0,0,.23);
  g.box(.54,.127,.002,.058,.005,.003,ink,0,0,.23);
  g.box(.54,.117,.002,.042,.005,.003,ink,0,0,.23);

  // A brass compass on a folded chart and a cloth-bound logbook.
  g.box(.79,.013,.209,.579,.022,.356,cream,0,.077);
  g.box(.811,.044,.199,.418,.051,.283,"#ccb387",0,-.113);
  for(const h of [.017,.07]) g.box(.811,h,.199,.436,.01,.293,"#39544d",0,-.113);
  g.box(.595,.044,.175,.018,.056,.292,"#263d39",0,-.113);
  const x=.747,z=.222;
  ring(x,.075,z,.127,.034,bronze,36);
  ring(x,.09,z,.13,.018,gold,36);
  ring(x,.108,z,.126,.009,brass,36);
  ring(x,.117,z,.116,.003,ink,36);
  ring(x,.12,z,.108,.002,cream,36);
  const dial=(r,a,h=.124)=>[x+sn(a)*r,h,z-cs(a)*r];
  repeat(32,(i,a)=>{
    g.tri(dial(.104,a-.024),dial(.104,a+.024),dial(i%4===0?.086:.095,a),bronze);
    if(i%4) return;
    const tip=dial(i%8===0?.092:.065,a), pin=dial(0,a);
    g.tri(tip,pin,dial(.02,a+.78),ink);
    g.tri(tip,pin,dial(.02,a-.78),brass);
  });
  for(const a of [.56,pi+.56])
    g.tri(dial(.094,a,.132),dial(.012,a-pi/2,.132),dial(.012,a+pi/2,.132),a<pi?"#b23e2d":dark);
  ring(x,.125,z,.014,.014,brass,10);
}
