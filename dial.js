// The clock is centred at the origin, with noon on +Y and its face toward +Z.
// All markings are geometry, including the serifs, so the clock uses no atlas space.
export function dial(g, part) {
  const tau = 2*Math.PI;
  const brass = "#c79348", sun = "#f6ce7e", bronze = "#85522d", shade = "#4d3325";
  const copper = "#305753", verdigris = "#548179", iron = "#192f30", ink = "#201e1c";
  const bone = "#fae8b8", parchment = "#edd2a1", filigree = "#ba8a4b";
  const point = (a,x,y,z) => [x*Math.cos(a)+y*Math.sin(a), y*Math.cos(a)-x*Math.sin(a), z];
  const polar = (a,r,z) => point(a,0,r,z);

  // Turned profiles. Each entry specifies the end of a facet and its colour.
  function turn(r,z,profile,n=80) {
    for (const [rr,zz,c] of profile) {
      for (let i=0;i<n;i++) {
        const a=i*tau/n, b=(i+1)*tau/n;
        g.quad(polar(a,r,z),polar(b,r,z),polar(b,rr,zz),polar(a,rr,zz),c);
      }
      r=rr; z=zz;
    }
  }
  function disk(x,y,z,r,c,n=24) {
    const p = a => [x+r*Math.sin(a),y+r*Math.cos(a),z];
    for (let i=0;i<n;i++) g.tri([x,y,z],p((i+1)*tau/n),p(i*tau/n),c);
  }

  if(part==='hour') return hand(0,.505,.039,.092);
  if(part==='minute') return hand(0,.768,.029,.127);
  // Recessed enamel, rolled inner lip, ribbed bronze case and back plate.
  disk(0,0,.019,.831,bone,80);
  disk(0,0,-.199,.928,iron,80);
  turn(.826,.021,[
    [.842,.03,"#cb9d61"],[.85,.067,shade],[.861,.088,brass],
    [.875,.092,sun],[.882,.082,bronze],[.89,.066,iron],
    [.93,.068,copper],[.942,.084,verdigris],[.949,.084,sun],
    [.96,.069,brass],[.97,.038,bronze],[.97,-.035,shade],
    [.949,-.067,iron],[.949,-.155,copper],[.929,-.2,iron],
  ]);
  turn(.803,.024,[[.813,.024,iron]]);
  turn(.724,.024,[[.732,.024,brass]]);
  turn(.476,.024,[[.483,.024,filigree],[.5,.024,parchment],[.51,.024,bronze]]);
  disk(0,0,.022,.473,"#f4ddaa",64);

  for (let i=0;i<60;i++) {
    const a=i*tau/60, major=i%5===0;
    const radial=(r,z,w,h,d,c)=>g.box(...polar(a,r,z),w,h,d,c,0,0,-a);
    radial(.976,-.002,.051,.046,.074,i%2?brass:"#b37a37");
    radial(.77,.032,major?.029:.011,major?.065:.039,.015,major?ink:bronze);
    if (!major) {
      radial(.91,.076,.019,.023,.015,verdigris);
      continue;
    }
    const [x,y]=polar(a,.91,0);
    g.rod([x,y,.068],[x,y,.087],.027,bronze,8,.024);
    disk(x,y,.089,.022,sun,8);
    radial(.91,.091,.029,.005,.004,shade);
    const p=(u,r)=>point(a,u,r,.032);
    g.quad(p(0,.419),p(.014,.452),p(0,.47),p(-.014,.452),brass);
  }

  // Individually centred Roman numerals, laid out along the tangent.
  const widths={I:.054,V:.114,X:.111};
  const numbers=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
  numbers.forEach((s,i)=>{
    const a=tau*i/12;
    let x=-[...s].reduce((sum,ch)=>sum+widths[ch],0)/2;
    for (const ch of s) {
      x+=widths[ch]/2;
      const stroke=(u,v,w,z=.04)=> {
        const h=Math.hypot(.146,v-u);
        g.box(...point(a,x+(u+v)/2,.614,z),w,h,.022,ink,0,0,-a-Math.atan2(v-u,.146));
      };
      const serif=(u,r,w)=>g.box(...point(a,x+u,r,.043),w,.012,.021,ink,0,0,-a);
      if (ch==="I") {
        stroke(0,0,.023);
        serif(0,.687,.048); serif(0,.541,.048);
      } else {
        const foot=ch==="X"?.039:0;
        stroke(foot,-.039,.024);
        stroke(-foot,.039,.014,.042);
        serif(-.039,.687,.043); serif(.039,.687,.035);
        if (foot) {serif(-foot,.541,.035); serif(foot,.541,.043);}
      }
      x+=widths[ch]/2;
    }
  });

  // Eight points in two tones engraved into the recessed central medallion.
  for (let i=0;i<8;i++) {
    const p=(u,r)=>point(i*tau/8,u,r,.027);
    const tip=i%2?.27:.387;
    g.tri(p(-.034,.083),p(0,.083),p(0,tip),"#d2a763");
    g.tri(p(0,.083),p(.034,.083),p(0,tip),"#ecd09a");
  }
  turn(.096,.029,[[.105,.029,bronze],[.127,.029,brass],[.14,.029,sun]],32);

  // Pierced spade hands, including an open eye near the tip and a weighted tail.
  function hand(a,length,width,z) {
    const p=(u,r,d=z)=>point(a,u,r,d);
    const r=length*.71;
    const ring=width*1.54;
    for (const side of [1,-1]) {
      const w=side*width;
      const edge=[[0,-.173],[w,-.126],[w*.41,-.079],[w*.52,.07],
        [w*.39,r-ring*.92],[0,r-ring*.92]];
      const tip=[[0,r+ring*.9],[w*.64,r+ring*.9],[w*.74,r+ring*1.16],[0,length]];
      for (const contour of [edge,tip]) {
        const [first,...rest]=contour;
        for(let i=1;i<rest.length;i++) g.tri(p(...first),p(...rest[i-1]),p(...rest[i]),ink);
        for(let i=1;i<contour.length;i++) {
          const u=contour[i-1],v=contour[i];
          g.quad(p(...u),p(...v),p(...v,z-.014),p(...u,z-.014),iron);
        }
      }
    }
    const rim=(t,radius,d)=>p(radius*Math.sin(t),r+radius*Math.cos(t),d);
    const hole=ring*.55;
    for(let i=0;i<24;i++) {
      const t=tau*i/24,b=tau*(i+1)/24;
      g.quad(rim(t,hole),rim(b,hole),rim(b,ring),rim(t,ring),ink);
      for(const rr of [hole,ring])
        g.quad(rim(t,rr),rim(b,rr),rim(b,rr,z-.014),rim(t,rr,z-.014),iron);
    }
    const [x,y]=p(0,-.126);
    disk(x,y,z+.003,width*.46,brass,12);
  }
  g.rod([0,0,.03],[0,0,.143],.067,iron,24,.055);
  g.rod([0,0,.144],[0,0,.166],.053,brass,24,.042);
  disk(0,0,.168,.039,sun);
  disk(0,0,.171,.021,shade,12);
  g.box(0,0,.174,.028,.006,.004,brass,0,0,.45);
}
