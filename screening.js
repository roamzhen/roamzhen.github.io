// A tabletop movie theatre. Distances in metres, camera on the +Z side.
// The two reel axes are fixed to the support arms; the reels turn independently.
const {cos,sin,PI}=Math;
const tau=2*PI;
const walnut="#713622", chestnut="#9e552e", rosewood="#4b251b", ebony="#251b19";
const gilt="#d39c50", brass="#b37637", bright="#efc778", bronze="#764323";
const jade="#315650", enamel="#1d3a37", iron="#292926", black="#151818", wine="#8c3026";
export const axes=[[-1.325,1.185,-.39],[-1.17,.89,-.39]];

// A continuous turned surface. The last entry of each step colours the new band.
function turned(g,point,profile,steps=24) {
  let last;
  for(const [r,z,colour] of profile) {
    const loop=Array.from({length:steps},(_,i)=>point(r*cos(i*tau/steps),r*sin(i*tau/steps),z));
    if(last) for(let i=0;i<steps;i++) {
      const j=(i+1)%steps;
      if(!r) g.tri(last[i],last[j],loop[i],colour);
      else g.quad(last[i],last[j],loop[j],loop[i],colour);
    }
    last=loop;
  }
}

export function reel(g) {
  const local=(x,y,z)=>[x,y,z];
  // A rolled flange at either edge, and a recessed dark coil behind the openings.
  turned(g,local,[
    [.124,-.027],[.154,-.027,bronze],[.157,-.024,bright],[.157,-.019,brass],
    [.132,-.018,bronze],[.132,.013,"#39251a"],[.129,.013,iron],
    [.129,.02,bronze],[.157,.02,brass],[.157,.026,gilt],
    [.151,.031,bright],[.136,.031,brass],[.13,.033,gilt]
  ],36);
  g.rod([0,0,-.025],[0,0,.012],.128,black,32);
  for(const r of [.059,.075,.091,.107,.122])
    turned(g,local,[[r,.013],[r+.0017,.013,"#503525"]],24);

  // Six circular windows. Each sector runs from the edge of the opening to
  // the collar, the rim and its two neighbours. Separate bevels catch the light.
  for(let k=0;k<6;k++) {
    const a=k*tau/6;
    const p=(x,y,z)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z];
    const outer=[],lip=[],hole=[],inner=[];
    for(let j=0;j<6;j++) {
      const b=(j-3)*PI/18;
      outer.push([.13*cos(b),.13*sin(b)]);
    }
    for(let j=0;j<3;j++) outer.push([(.13-.03*j)*cos(PI/6),(.13-.03*j)*.5]);
    for(let j=0;j<6;j++) {
      const b=(3-j)*PI/18;
      outer.push([.04*cos(b),.04*sin(b)]);
    }
    for(let j=0;j<3;j++) outer.push([(.04+.03*j)*cos(PI/6),-(.04+.03*j)*.5]);
    for(const [x,y] of outer) {
      const t=Math.atan2(y,x-.088);
      const point=(r,z)=>p(.088+r*cos(t),r*sin(t),z);
      lip.push(point(.038,.033));
      hole.push(point(.034,.029));
      inner.push(point(.034,.018));
    }
    for(let i=0;i<18;i++) {
      const j=(i+1)%18;
      g.quad(p(...outer[i],.033),p(...outer[j],.033),lip[j],lip[i],gilt);
      g.quad(lip[i],lip[j],hole[j],hole[i],i<8?bronze:bright);
      g.quad(hole[i],hole[j],inner[j],inner[i],bronze);
    }
    g.rod(p(.12,.054,.031),p(.12,.054,.037),.0055,bronze,6);
  }
  turned(g,local,[
    [.041,.032],[.036,.04,bright],[.028,.041,bronze],[.026,.047,iron],
    [.018,.05,gilt],[0,.05,brass]
  ],24);
  g.rod([0,0,.047],[0,0,.061],.013,bright,6,.011);
  g.box(0,0,.062,.013,.003,.002,bronze);
}

function theatre(g) {
  const x=.095,y=.725,z=-.18,w=1.95,h=w*9/16;
  const l=x-w/2,r=x+w/2,t=y+h/2,b=y-h/2;
  g.box(x,y,z-.054,w+.14,h+.14,.1,rosewood);
  g.quad([l,t,z],[r,t,z],[r,b,z],[l,b,z],"#ffffff",[[10,0],[11,0],[11,1],[10,1]]);

  // Stepped picture rails. Keep the proud lips clear of the projected corners.
  function moulding(start,width,depth,c) {
    const offset=start+width*.5;
    for(const s of [-1,1]) {
      g.box(x,y+s*(h*.5+offset),z+depth,w+2*start+2*width,width,.027,c);
      g.box(x+s*(w*.5+offset),y,z+depth,width,h+2*start,.027,c);
    }
  }
  moulding(.008,.009,-.009,ebony);
  moulding(.017,.006,-.003,bright);
  moulding(.023,.009,.002,brass);
  moulding(.032,.01,.007,gilt);
  moulding(.042,.008,.002,bronze);
  moulding(.05,.016,.008,chestnut);
  moulding(.066,.01,.016,walnut);
  moulding(.076,.005,.018,bright);
  moulding(.081,.012,.019,rosewood);

  // Corner protectors, rosettes, turned finials and pedestal feet.
  for(const s of [-1,1]) {
    const side=x+s*(w*.5+.084);
    for(const d of [-1,1]) {
      const Y=y+d*(h*.5+.08);
      g.box(side-s*.045,Y,-.142,.12,.022,.012,brass);
      g.box(side,Y-d*.046,-.141,.023,.122,.011,brass);
      for(let j=0;j<3;j++) {
        const u=.029*j;
        g.box(side-s*(.116+u),Y,-.142,.012,.012,.011,gilt,0,0,PI/4);
        g.box(side,Y-d*(.116+u),-.142,.012,.012,.011,gilt,0,0,PI/4);
      }
      g.box(side,Y,-.132,.045,.045,.014,gilt,0,0,PI/4);
      g.rod([side,Y,-.126],[side,Y,-.114],.021,bronze,12,.017);
      g.rod([side,Y,-.113],[side,Y,-.107],.013,bright,8,.01);
      g.box(side,Y,-.106,.012,.003,.003,bronze,0,0,.6);
    }
    g.box(side,y,-.222,.058,h+.044,.166,walnut);
    for(const p of [-1,1])
      g.rod([side+p*.017,b+.055,-.137],[side+p*.017,t-.055,-.137],.005,gilt,6);
    for(const d of [-1,1]) {
      const yy=y+d*.404;
      g.box(side,yy,-.139,.052,.07,.013,bronze);
      g.box(side,yy,-.131,.033,.033,.009,bright,0,0,PI/4);
      g.box(side,yy,-.124,.02,.02,.008,jade,0,0,PI/4);
    }
    turned(g,(u,v,j)=>[side+u,j,-.221+v],[
      [.044,t+.074],[.044,t+.094,bronze],[.036,t+.099,bright],
      [.026,t+.102,brass],[.021,t+.122,bronze],[.03,t+.131,gilt],
      [.027,t+.141,bright],[0,t+.174,brass]
    ],12);
    const px=x+s*.9;
    g.box(px,.014,-.193,.225,.028,.405,ebony);
    g.box(px,.031,-.193,.208,.012,.38,brass);
    g.box(px,.048,-.193,.19,.024,.364,walnut);
    g.box(px,.086,-.226,.148,.068,.154,rosewood);
    g.box(px,.067,-.226,.162,.012,.17,gilt);
    g.box(x+s*.719,t+.083,-.151,.151,.008,.012,brass);
    g.box(x+s*.6,t+.083,-.143,.012,.012,.008,gilt,0,0,PI/4);
  }

  // Mechanical transport bar with a scalloped central crest and two pilot lamps.
  g.box(x,.105,-.214,1.826,.125,.142,walnut);
  g.box(x,.099,-.136,1.772,.088,.022,bronze);
  g.box(x,.099,-.123,1.745,.073,.009,enamel);
  g.box(x,.048,-.17,1.864,.011,.123,gilt);
  for(let i=-1;i<=1;i++) {
    const px=x+i*.106;
    g.rod([px,.099,-.121],[px,.099,-.111],.035,brass,18,.032);
    g.rod([px,.099,-.11],[px,.099,-.086],.028,i?ebony:wine,18,.025);
    if(i) {
      for(const d of [-1,1]) {
        const u=px+d*.007*i;
        g.tri([u+.007*i,.099,-.084],[u-.006*i,.091,-.084],[u-.006*i,.107,-.084],bright);
      }
    } else g.tri([px+.013,.099,-.084],[px-.009,.086,-.084],[px-.009,.112,-.084],bright);
  }
  for(const s of [-1,1]) {
    const end=x+s*.791;
    for(const d of [-1,1]) g.box(x+s*.49,.099+d*.012,-.115,.49,.003,.004,brass);
    g.rod([end,.099,-.121],[end,.099,-.107],.027,gilt,16,.024);
    g.rod([end,.099,-.107],[end,.099,-.098],.017,"!#fba34b",14,.013);
    for(let k=0;k<4;k++) {
      g.box(x+s*(.317-k*.028),t+.09,-.137,.018,.018,.008,gilt,0,0,PI/4);
      g.box(x+s*(.208-k*.026),.099,-.111,.009,.009,.009,bright,0,0,PI/4);
    }
    for(let k=0;k<11;k++) {
      const a=s*(k+.5)*.129;
      g.box(x+.052*sin(a),t+.081+.046*cos(a),-.151,.007,.082-.003*k,.018,k%2?brass:gilt,0,0,-a);
    }
    for(let j=0;j<3;j++)
      g.box(x+s*(.102+j*.018),t+.105-j*.01,-.147+.002*j,.111+j*.03,.014,.022,j%2?brass:rosewood);
  }
  g.rod([x,t+.08,-.156],[x,t+.08,-.122],.038,bronze,18,.032);
  g.rod([x,t+.08,-.122],[x,t+.08,-.115],.025,bright,18,.015);
}

function projector(g) {
  const cx=-1.265;
  // Cast enamel lamp house and the iron soleplate.
  g.box(cx,.016,-.474,.48,.032,.364,black);
  g.box(cx,.046,-.474,.453,.03,.352,walnut);
  g.box(cx,.066,-.474,.441,.013,.336,gilt);
  g.box(cx,.091,-.474,.422,.041,.305,enamel);
  for(const x of [-1.385,-1.136]) {
    g.box(x,.148,-.468,.058,.078,.174,iron);
    g.box(x,.13,-.468,.072,.014,.185,brass);
  }
  g.box(cx,.442,-.474,.37,.528,.26,enamel);
  for(const y of [.184,.219,.665,.69,.712]) {
    g.box(cx,y,-.474,.39,.018,.279,y===.69?black:brass);
    g.box(cx,y+.009,-.329,.393,.004,.006,bright);
  }
  for(const [x,y,z] of axes) {
    g.beam([cx,.63,-.503],[x,y,-.503],.053,.045,iron);
    g.rod([cx,.638,-.477],[x,y,-.477],.011,brass,8);
    g.rod([x,y,-.536],[x,y,z],.025,bronze,16);
  }
  // The film runs between the two flanges, behind the rotating faceplates.
  // Two rows of pale edge perforations pick out the loose return path.
  for(const [a,b] of [[[-1.452,1.154],[-1.31,.708]],[[-1.285,.946],[-1.166,.711]]]) {
    const band=(t,z)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z];
    g.quad(band(0,-.405),band(0,-.374),band(1,-.374),band(1,-.405),black);
    const n=Math.round((a[1]-b[1])/.014);
    for(let i=0;i<n;i++) for(const z of [-.4,-.379])
      g.box(...band((i+.5)/n,z),.003,.006,.004,"#d69c5a");
  }
  // Film guides, perforated door, winding mechanism and inspection luminaire.
  for(const x of [-1.447,-1.101])
    g.rod([x,.211,-.337],[x,.681,-.337],.012,gilt,10);
  g.box(-1.332,.434,-.335,.18,.388,.029,bronze);
  g.box(-1.332,.434,-.317,.163,.366,.018,jade);
  g.box(-1.332,.475,-.305,.124,.244,.011,ebony);
  for(let j=0;j<11;j++)
    g.box(-1.332,.371+.021*j,-.294,.124,.009,.02,j%3?jade:brass,-.34);
  g.box(-1.332,.306,-.3,.104,.038,.017,gilt);
  g.box(-1.332,.306,-.29,.084,.029,.006,black);
  for(let j=0;j<7;j++) g.box(-1.361+.0094*j,.306,-.284,.004,.017,.007,bright);
  for(const y of [.27,.6]) g.box(-1.247,y,-.315,.036,.045,.035,brass);
  const roller=(x,y,r)=>{
    g.rod([x,y,-.363],[x,y,-.278],r,bronze,16);
    g.rod([x,y,-.286],[x,y,-.273],r*.85,gilt,16);
    g.rod([x,y,-.272],[x,y,-.256],r*.51,iron,12);
    g.rod([x,y,-.256],[x,y,-.246],.008,bright,6);
  };
  roller(-1.164,.644,.047);
  roller(-1.161,.47,.025);
  roller(-1.162,.322,.06);
  g.rod([-1.162,.322,-.238],[-1.086,.26,-.238],.011,brass,9);
  g.rod([-1.086,.26,-.25],[-1.086,.26,-.152],.015,ebony,10,.019);
  g.rod([-1.086,.26,-.151],[-1.086,.26,-.145],.019,gilt,10,.013);
  g.box(-1.188,.55,-.297,.06,.073,.064,black);
  g.box(-1.188,.55,-.262,.036,.058,.01,"!#f7a440");
  for(let j=0;j<4;j++)g.box(-1.188,.532+.012*j,-.254,.041,.004,.009,bronze);

  // A short, angled brass objective with a stepped focusing collar.
  const a=1.1;
  const lens=(u,v,t)=>[-1.16+t*cos(a)-u*sin(a),.535+v+.091*t,-.296+t*sin(a)+u*cos(a)];
  g.rod(lens(0,0,-.092),lens(0,0,0),.079,iron,16);
  turned(g,lens,[
    [.077,0],[.077,.042,bronze],[.072,.049,gilt],[.066,.051,iron],
    [.066,.132,brass],[.074,.14,bright],[.074,.163,bronze],
    [.063,.166,bright],[.063,.198,gilt],[.075,.206,brass],
    [.075,.219,bright],[.063,.224,bronze],[.055,.22,iron],
    [.051,.214,"!#ee8834"],[.041,.223,"!#ffbf60"],[0,.23,"!#fff2c2"]
  ],24);
  for(let j=0;j<24;j++){
    const b=j*tau/24;
    const p=t=>lens(.074*cos(b),.074*sin(b),t);
    g.rod(p(.141),p(.162),.0025,gilt,5);
  }
  g.glow(...lens(0,0,.25),.27,"#ffb14b");
}

function cans(g) {
  // Shallow film tins: rolled seams, enamel bands and brass label holders.
  for(const [x,y,z,c] of [[1.345,0,-.386,jade],[1.36,.092,-.4,wine],[1.337,.184,-.399,enamel],[1.132,0,.099,bronze]]) {
    turned(g,(u,v,h)=>[x+u,y+h,z+v],[
      [.167,0],[.174,.005,bronze],[.174,.013,gilt],[.17,.016,iron],
      [.17,.066,c],[.177,.067,bronze],[.177,.084,brass],[.17,.092,gilt],
      [.136,.092,c],[.131,.09,bronze],[.126,.09,gilt],[.121,.092,c],[0,.092,c]
    ],32);
    const a=-.72;
    const tag=(u,v,d,w,h,t,col)=>g.box(x+u*cos(a)+d*sin(a),y+v,z-u*sin(a)+d*cos(a),w,h,t,col,0,a);
    tag(0,.04,.171,.099,.036,.008,gilt);
    tag(0,.04,.177,.086,.027,.005,"#edd29d");
    for(let i=0;i<3;i++) tag(-.023,.047-.006*i,.18,.027+i*.007,.002,.002,bronze);
  }
}

function clapper(g) {
  const a=-.48;
  const p=(x,y,z)=>[1.367+x*cos(a)+z*sin(a),.276+y,-.396-x*sin(a)+z*cos(a)];
  const bone="#e5ceb1";
  g.box(...p(0,.131,0),.327,.262,.029,black,0,a);
  for(const y of [.065,.118,.195])
    g.box(...p(0,y,.016),.305,.003,.003,bone,0,a);
  for(const x of [-.061,.027]) g.box(...p(x,.156,.016),.002,.075,.003,bone,0,a);
  for(const x of [-.108,-.02,.072]) {
    for(const j of [-1,1]) g.box(...p(x+.01*j,.15,.019),.004,.029,.003,bone,0,a);
    g.box(...p(x,.176,.019),.034,.005,.003,bone,0,a);
  }
  for(const y of [.233,.295]) {
    g.box(...p(0,y,0),.335,.058,.036,ebony,0,a);
    for(let i=0;i<5;i++) {
      const x=-.165+.062*i;
      g.quad(p(x,y-.028,.019),p(x+.03,y-.028,.019),
        p(x+.059,y+.028,.019),p(x+.029,y+.028,.019),bone);
    }
  }
  g.box(...p(-.152,.261,.021),.039,.102,.009,bronze,0,a);
  for(const y of [.228,.258,.295])
    g.rod(p(-.152,y,.025),p(-.152,y,.031),.009,gilt,8);
  g.box(...p(0,.009,-.037),.25,.018,.083,iron,0,a);
}

export function screening(g) {
  theatre(g);
  projector(g);
  cans(g);
  clapper(g);
}
