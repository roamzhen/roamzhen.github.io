// Linear-depth contact shading and shafts run in screen space. All colours in
// the paint pass are authored display colours, including the paper/ink atlas.
export const screen = `
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=p;
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
export const surface = `
layout(location=0) in vec3 position;
layout(location=1) in vec4 tint;
layout(location=2) in vec2 st;
out vec3 pos,local;
out vec4 color;
out vec2 uv;
uniform mat4 vp, model;
uniform highp int desk, movingLeaf;
uniform vec2 turn;
void main(){
  vec3 leaf=position;
  if(movingLeaf==1) {
    // The original page stays underneath. Turn the selected curved surface
    // about its stitched edge, with the free edge lagging behind the spine.
    float span=2.*(st.x-10.5)*turn.y;
    if(span<-.0001){gl_Position=vec4(2.,2.,2.,1.);return;}
    float a=turn.x*3.141593-.30*sin(turn.x*3.141593)*span;
    float axis=desk==2?.1:0.;
    float r=abs(position.x-axis);
    leaf.x=axis+turn.y*r*cos(a);
    vec3 up=desk==2?vec3(0.,1.,0.):vec3(0.,.422618,.906308);
    leaf+=up*(.003+r*sin(a));
  }
  pos=(model*vec4(leaf,1.)).xyz;
  color=tint; uv=st; local=position;
  gl_Position=vp*vec4(pos,1.);
}`;
const common=`
uniform float night,clock;
uniform vec3 eye;
uniform sampler2D rough;
float noise(vec2 p){return texture(rough,p/256.).r;}
vec3 mist() {return mix(vec3(1.,.806,.585),vec3(.13,.24,.343),night);}
`;

export const backdrop=common+`
uniform mat4 inverseVP;
uniform sampler2D reflection;
uniform float mirrored;
in vec2 uv;
out vec4 frag;
float fbm(vec2 v){
  return noise(v)*.55+noise(v*2.13)*.255+noise(v*4.57)*.132+noise(v*9.1)*.063;
}
void main(){
  vec4 w=inverseVP*vec4(uv*2.-1.,1.,1.);
  vec3 ray=normalize(w.xyz/w.w-eye);
  float h=max(ray.y,0.);
  vec3 sun=normalize(vec3(-.467,.377,-1.));
  float r=length(ray-sun);
  vec3 zenith=mix(vec3(.26,.52,.649),vec3(.026,.058,.144),night);
  vec3 sky=mix(mist(),zenith,1.-exp(-h*3.5));
  vec2 p=ray.xz/(h+.075)*vec2(2.,4.)+vec2(clock*.038,0.);
  float cloud=fbm(p);
  vec3 white=mix(vec3(1.,.92,.782),vec3(.155,.232,.35),night);
  sky=mix(sky,white,smoothstep(.36,.74,cloud)*.67);
  sky+=mix(vec3(.34,.24,.09),vec3(.145,.193,.245),night)*exp(-r*4.);
  sky+=vec3(1.,.985,.863)*(1.-smoothstep(.031,.034,r))*.88;
  if(ray.y<0. && mirrored<.5) {
    float dist=(-1.75-eye.y)/ray.y;
    vec2 q=eye.xz+ray.xz*dist;
    float v=clock*.74;
    vec2 st=q*vec2(.8,3.);
    float a=fbm(st+v), b=fbm(st*2.31-vec2(.1,v)), c=noise(st*5.+v);
    vec2 delta=vec2(a-b,.6*a+.5*b+.29*c-.695)*min(.112,1.15/dist);
    vec3 ref=texture(reflection,clamp(uv+delta,.001,.999)).rgb;
    float gloss=pow(max(1.+ray.y,0.),3.);
    vec3 blue=mix(vec3(.078,.279,.268),vec3(.025,.065,.1),night);
    sky=mix(blue,ref,.42+.53*gloss)+.113*(a+c-1.);
    float glitter=smoothstep(.61,.78,c*.56+b*.44)*exp(-abs(ray.x-sun.x)*7.);
    sky+=glitter*vec3(1.,.78,.43)*(1.-night);
    sky=mix(sky,mist(),smoothstep(53.,147.,dist));
  }
  frag=vec4(sky,1.);
}`;

export const paint=common+`
in vec3 pos,local;
in vec2 uv;
in vec4 color;
out vec4 frag;
uniform mat4 lightVP;
uniform sampler2D atlas, maps, page, previous;
uniform highp int desk, movingLeaf;
uniform vec2 turn;
uniform highp sampler2DShadow depthMap;
uniform int earth;
uniform float mirrored;
const vec3 sun=vec3(-.4,.323,-.856);

float shadow(vec3 p) {
  vec3 q=(lightVP*vec4(p,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(q-.5),vec3(.495))))return 1.;
  float total=0.;
  for(int i=0;i<4;i++){
    vec2 st=vec2(i&1,(i>>1)&1)-.5;
    total+=texture(depthMap,vec3(q.xy+st*.00061,q.z-.00037));
  }
  return total*.25;
}
vec3 bulb(vec3 l,vec3 n,vec3 v,float shiny){
  vec3 d=l-pos;
  float a=dot(d,d);
  vec3 ldir=normalize(d);
  float fall=1./(.32+4.3*a);
  float dlight=.11+.51*max(0.,dot(n,ldir));
  float spec=pow(max(dot(n,normalize(ldir+v)),0.),26.);
  return vec3(1.,.60,.26)*fall*(dlight+shiny*spec);
}
void main(){
  if(mirrored>.5 && pos.y < -1.75)discard;
  vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
  vec3 V=normalize(eye-pos);
  vec3 base=color.rgb;
  float dist=length(eye-pos);
  if (earth==1) {
    vec3 p=normalize(local);
    vec2 ll=vec2(atan(p.x,p.z)/6.283185+.5,.5-asin(p.y)/3.141593);
    base=texture(maps,ll*vec2(1.,.5)).rgb;
    N=normalize(pos-vec3(1.32,1.372,1.463));
  } else if(uv.x>9.) {
    vec2 p=uv-vec2(10.,0.);
    bool old=false;
    if(turn.x<1.) {
      if(desk==2 || desk==4) {
        if(movingLeaf==1) {
          float a=turn.x*3.141593-.60*sin(turn.x*3.141593)*abs(p.x-.5);
          old=cos(a)>0.;
          if(!old)p.x=1.-p.x;
        } else old=(p.x-.5)*turn.y<0.;
      } else if(desk==3) {
        // Feed the next card down the rails behind the clips.
        p.y+=1.-turn.x;
        old=p.y>1.;
        p.y=fract(p.y);
      }
    }
    base=old ? texture(previous,p,-.48).rgb : texture(page,p,-.48).rgb;
    if(desk==1 && turn.x<1.)base*=.56+.44*turn.x;
  } else if(uv.y< -1.5) {
    vec2 f=vec2(local.x-sign(local.x)*.257,local.y-(local.y>0.?.202:-.19));
    vec2 corner=vec2(.5*mod(uv.x,2.),uv.x<4.?.5:.75);
    base=texture(maps,(f/vec2(.42,-.256)+.5)*vec2(.5,.25)+corner).rgb;
    base=mix(base,vec3(.96,.83,.53),.048);
  } else if(uv.x>=0.) base=texture(atlas,uv).rgb;

  bool inside=pos.z>-.65;
  float metal=smoothstep(.48,.80,base.r)*smoothstep(.24,.42,base.r-base.b);
  // Avoid a polar seam in the layered paper grain on the globe.
  vec2 coord=abs(N.y)>.645 ? local.xz : (abs(N.z)>.65?local.xy:local.zy);
  if(earth==1)coord=local.xy+local.zz*.32;
  vec2 st=coord*(inside?14.:1.6);
  float fine=noise(st*19.);
  float mottled=noise(st*.44)*.48+noise(st*2.9)*.29+fine*.23;
  vec2 streak=st*vec2(.63,14.);
  float ripple=sin(st.y*24.+noise(st*.31)*32.+noise(st*.096)*54.);
  float grain=noise(streak+mottled*2.);
  bool timber=base.r>base.g*1.2 && base.b<base.g*.89 && base.r<.69;
  vec3 printInk=base;
  if (timber) base*=.91+.12*grain+.05*ripple+.26*(mottled-.5);
  base*=.77+mottled*.34+grain*.12;
  vec3 ambient=mix(vec3(.595,.627,.689),vec3(.282,.349,.466),night);
  vec3 lit=ambient*(.85+.23*N.y);
  float lambert=max(dot(N,sun),0.);
  float clear=inside ? shadow(pos+N*.003) : 1.;
  if(inside){
    vec2 leaves=(pos.xy+pos.z*vec2(-.467,.377))*11.;
    clear*=.68+.32*smoothstep(.23,.55,noise(leaves));
  }
  float spec=pow(max(0.,dot(N,normalize(sun+V))),21.);
  vec3 direct=vec3(1.,.845,.612)*clear*(1.-night*.86);
  lit+=direct*(lambert*.81+.146+spec*.34);
  vec3 col=base*lit+direct*spec*(.08+metal*.33);
  if (inside) {
    vec3 lamp=vec3(-.90,1.29,1.35);
    if(desk==2) lamp=vec3(-.927,1.162,1.21);
    if(desk==5) lamp=vec3(-.812,1.445,1.445);
    if(desk==4) lamp=vec3(-1.022,1.445,1.445);
    vec3 bulbs=bulb(lamp,N,V,metal+.05)+
      bulb(vec3(sign(pos.x)*1.63,2.685,1.04),N,V,metal+.13);
    col+=bulbs*(.64+.69*night)*(base+.113);
    col+=vec3(.97,.67,.29)*metal*(.05+.215*pow(1.-max(0.,dot(N,V)),2.));
    col+=vec3(.075,.057,.03)*max(0.,N.y)*(1.-smoothstep(.1,1.4,abs(pos.z)));
    // Ivory receives a muted backing light. Brass picks up the long
    // rectangular reflection of the open window along the grazing angle.
    if(pos.z<.31 && abs(pos.x)<.43 && pos.y>2.53 && pos.y<3.37)
      col+=base*vec3(.39,.299,.20)*(.64+night);
    vec3 reflected=reflect(-V,N);
    float rim=smoothstep(.28,.95,-reflected.z)*smoothstep(-.55,.35,reflected.y);
    col+=metal*rim*vec3(.38,.24,.105);
    if(earth==1) col+=base*vec3(.23,.26,.225)*night;
    if(pos.z>1.18 && pos.z<2.16 && abs(pos.x+.18)<.53 && pos.y<1.)
      col+=base*vec3(.225,.165,.07)*night;
    if(desk>0) {
      vec3 fill=bulb(vec3(1.18,1.28,2.05),N,V,metal+.05);
      col+=fill*(base+.1)*.53;
      col+=base*vec3(.114,.106,.072)*(.79+night);
      if(desk==3 && length(pos.xy-vec2(-.541,1.662))<.37 && pos.z>1.61)
        col+=base*vec3(.256,.216,.13)*(.69+night);
    }
    // Compress the brightest part of the range before display transfer.
    col=min(col,vec3(.66))+.34*(1.-exp(-max(vec3(0.),col-.66)*2.45));
  } else {
    col+=base*vec3(.235,.205,.147)*(1.-night*.87);
    col*=.69+.31*smoothstep(-1.75,-1.39,pos.y);
  }
  if(color.a>.5)col=base*1.05+vec3(.059,.014,.007);
  if(uv.x>9.) {
    // Keep the film emulsion luminous. Paper retains the fold, shadow and local lamp colour.
    if(desk==1) col=printInk*.99+vec3(.024,.016,.005);
    else {
      float crease=(desk==3 || desk==5)?0.:exp(-abs(uv.x-10.5)*113.);
      vec3 vellum=printInk*(.95+.086*mottled-.18*crease);
      col=mix(vellum,col,.25)*mix(vec3(1.),vec3(1.,.96,.89),night);
      if(movingLeaf==1) col*=.80+.20*abs(dot(N,V));
      else if((desk==2 || desk==4) && turn.x<1.)
        col*=1.-.22*sin(turn.x*3.141593)*exp(-abs(uv.x-10.5)*4.);
    }
  }
  if(!inside && pos.z < -32. && pos.y<6.) {
    float windowLight=pow(max(0.,cos((pos.x-4.7)*1.04)),4.)*max(0.,1.-abs(pos.y-2.)*.27);
    col+=vec3(.45,.194,.067)*windowLight*night;
  }
  float fog=1.-exp(-max(dist-4.,.0)*mix(.009,.007,night));
  col=mix(col,mist(),fog);
  frag=vec4(col,1.);
}`;

export const finish=`
uniform sampler2D renderMap,depth;
uniform vec2 sunUV,pixel;
uniform float closeup;
uniform float night;
in vec2 uv;
out vec4 frag;
float distanceAt(vec2 p){return .06/(1.000375-texture(depth,p).r);}
void main(){
  vec3 color=texture(renderMap,uv).rgb;
  // Directional filtering along high-contrast fine edges.
  vec2 halfPx=pixel*.63;
  vec3 luma=vec3(.299,.587,.114);
  float a=dot(texture(renderMap,uv-halfPx).rgb,luma);
  float b=dot(texture(renderMap,uv+halfPx).rgb,luma);
  float c0=dot(texture(renderMap,uv+vec2(halfPx.x,-halfPx.y)).rgb,luma);
  float d0=dot(texture(renderMap,uv+vec2(-halfPx.x,halfPx.y)).rgb,luma);
  vec2 dir=vec2((a+c0)-(b+d0),(c0+b)-(a+d0));
  float contrast=length(dir);
  dir*=pixel/(.045+max(abs(dir.x),abs(dir.y)));
  vec3 pair=.5*(texture(renderMap,uv-dir*.64).rgb+texture(renderMap,uv+dir*.64).rgb);
  color=mix(color,pair,(.66-.36*closeup)*smoothstep(.039,.29,contrast));
  float z=distanceAt(uv);
  float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 bloom=vec3(0.);
  float occ=0.,shaft=0.;
  vec2 d=vec2(cos(seed*6.28),sin(seed*6.28));
  for(int i=0;i<12;i++){
    float f=(float(i)+.55)/12.;
    d=mat2(-.737,-.676,.676,-.737)*d;
    vec2 sampleUV=uv+d*pixel*(1.6+16.*f*f);
    float dz=z-distanceAt(sampleUV);
    occ+=smoothstep(.006,.08,dz)*(1.-smoothstep(.16,.49,dz));
    vec3 c=texture(renderMap,sampleUV).rgb;
    bloom+=c*smoothstep(.72,.96,c.r*.4+c.g*.58);
    vec2 ray=mix(uv,sunUV,(float(i)+seed)*.045);
    shaft+=smoothstep(7.,14.,distanceAt(ray));
  }
  color*=1.-occ*.045;
  color+=bloom*(.010-.006*closeup);
  color+=vec3(1.,.765,.46)*shaft*.017*(1.-night*.92)*exp(-length(uv-sunUV)*2.8);
  vec2 r=uv-.5;
  color*=1.-dot(r,r)*.48;
  color=(color-.44)*1.066+.443;
  color+=vec3(.017,.015,.023)+(seed-.5)*.014;
  frag=vec4(color,1.);
}`;
export const glowVert=`
layout(location=0) in vec4 p;
layout(location=1) in vec3 color;
uniform mat4 vp;
uniform float height, time, dust;
out vec3 tint;
void main(){
  vec3 pt=p.xyz;
  float phase=p.z*3.+p.x;
  if(dust>1.5) {
    // Steam over the cup, with two slow, widening strands.
    float u=fract(p.x+time*.283);
    float a=6.28*(u+time*.071)+p.y;
    pt=vec3(.806+.023*sin(a)+.039*u*sin(1.7*a),.971+.24*u,1.997+.022*cos(a));
    gl_Position=vp*vec4(pt,1.);
    gl_PointSize=height*(.033+.118*u)/gl_Position.w;
    tint=color*(1.-u)*smoothstep(.0,.1,u);
    return;
  }
  if(dust>.5) {
    pt+=vec3(.22*sin(time*.205+phase),.19*sin(time*.294+p.y*3.),.13*cos(time*.29+phase));
  } else if(pt.y>2.6 && pt.z>1.) {
    pt.x+=.044*sin(time*(pt.x>0.?1.53:1.39)+sign(pt.x));
  }
  gl_Position=vp*vec4(pt,1.);
  gl_PointSize=clamp(height*p.w/gl_Position.w,1.,255.);
  tint=color*(1.+dust*(.2+.85*sin(time*.74+phase*2.)));
}`;
export const glowFrag=`
in vec3 tint;
out vec4 frag;
void main(){
  vec2 p=gl_PointCoord-.5;
  float v=max(0.,1.-length(p)*2.);
  frag=vec4(tint*v*v*.45,1.);
}`;
