// Enamel pillar box, built in desk coordinates. The small one shares the
// silhouette but uses a brass letter instead of a typeset enamel plate.
import { lamp, letters, tea } from './reading-desk.js';
const red='#ad3725', trim='#7c231b', gold='#efbd62', brass='#b98032', dark='#48241a', cream='#fff1cd';
export function mailbox(g, detail=true) {
  for(const [y,w,h,d,c] of [[.027,.91,.053,.5,dark],[.061,.893,.022,.476,brass],
    [.088,.864,.039,.448,trim],[.453,.828,.697,.384,red],[.793,.866,.034,.429,trim],[.82,.892,.022,.455,gold]]) {
    g.box(0,y,-.043,w,h,d,c);
  }
  const roof=(i,z)=>[.461*Math.cos(Math.PI*i/24),.831+.187*Math.sin(Math.PI*i/24),z];
  for(let i=0;i<24;i++) {
    const a=roof(i,.197),b=roof(i+1,.197),c=roof(i+1,-.283),d=roof(i,-.283);
    g.quad(a,b,c,d,red);
    g.tri([0,.83,.197],a,b,trim);
    g.tri([0,.83,-.283],c,d,trim);
    g.rod(a,b,.012,brass);
    if(!(i%4))g.rod(a,d,.006,brass);
  }
  for(const s of [-1,1]) {
    const x=s*.385;
    g.rod([x,.11,.144],[x,.774,.144],.027,trim,12);
    for(const y of [.132,.544,.75])g.rod([x,y,.144],[x,y+.019,.144],.031,gold,12);
    for(let i=0;i<3;i++)g.box(s*(.176-.024*i),.913-.023*i,.203,.145-.042*i,.009,.008,gold);
    for(const y of [.201,.514])g.ball(s*.332,y,.174,.011,.011,.006,gold);
  }
  g.box(0,.91,.206,.145,.085,.013,gold);
  for(const s of [-1,1])g.rod([s*.071,.952,.215],[0,.897,.215],.006,trim);
  g.box(0,.358,.153,.714,.468,.021,trim);
  g.box(0,.358,.166,.657,.411,.012,brass);
  if(detail)g.quad([-.319,.549,.174],[.319,.549,.174],[.319,.167,.174],[-.319,.167,.174],
    cream,[[10,0],[11,0],[11,1],[10,1]]);
  else {
    g.box(0,.358,.175,.624,.384,.01,cream);
    for(const s of [-1,1])g.rod([s*.311,.548,.184],[0,.327,.184],.009,brass);
    g.ball(0,.33,.19,.051,.051,.012,red);
  }
  g.box(0,.685,.163,.7,.146,.032,brass);
  g.box(0,.681,.18,.641,.095,.014,'#261911');
  g.box(0,.755,.205,.719,.024,.136,gold,.24);
  g.box(0,.615,.194,.679,.019,.076,trim);
}

export function postDesk(g) {
  mailbox(g);
  g.shift(.21,0);lamp(g);g.shift(0,0);
  tea(g);letters(g);
  // A brass seal with a turned walnut handle.
  const seal=(y,h,r,R,c)=>g.rod([.535,y,.25],[.535,y+h,.25],r,c,24,R);
  seal(0,.033,.066,.066,gold);
  seal(.033,.034,.064,.028,brass);
  seal(.067,.014,.033,.033,gold);
  seal(.081,.106,.021,.046,dark);
  g.ball(.535,.2,.25,.05,.055,.05,'#6b3423',18);
}

export function envelope(g) {
  g.box(0,0,0,.46,.254,.012,cream);
  for(const s of [-1,1])g.rod([s*.227,-.126,.007],[0,.044,.007],.002,'#ca9864');
  g.tri([-.23,.127,.008],[.23,.127,.008],[0,-.027,.009],'#eed3a6');
  g.rod([0,-.018,.009],[0,-.018,.021],.035,red,18);
  g.rod([0,-.018,.021],[0,-.018,.022],.026,trim,18);
}
