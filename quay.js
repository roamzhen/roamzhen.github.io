// Shopfronts are built in metres, facing +Z. Keep the loading stages low so
// a visitor sitting in a boat can see into the open bays of the shops.
const timber = "#754329", oak = "#985b34", dark = "#492d24", soot = "#2b2222";
const copper = "#ba7d3e", gold = "#e4b665", chalk = "#ddceaa";
const houses = [
  // name, fascia, column, render, canvas, centre, width, balcony level
  ["叶记造作局","#234a46","#743729","#b68a62","#ad3928", 0,7.1,4.72],
  ["叶记银号","#792f21","#59392b","#ddcdb1","#355951",-.6,8.0,4.48],
  ["西关钟楼","#4b3023","#78382b","#9b8e79","#ba7231", .4,4.8,4.45],
  ["珠江轮渡行","#264758","#5e4233","#beb399","#366477",1.1,7.5,4.26],
  ["叶记书楼","#344238","#5b3428","#d8c19a","#8b6144",-1.2,6.9,4.34],
];
const boards = ["#855032","#895939","#734027","#83533a","#764326","#865335"];
const tiles = ["#4c5152","#41484a","#394248","#424950","#51585b"];
const clay = ["#a46443","#78503c","#6e5947","#997354","#91523a"];

export function shop(g, kind) {
  const [name, ink, column, wall, cloth, cx, width, floor] = houses[kind];
  const pi = Math.PI;
  let seed = 2703 + kind;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const pick = arr => arr[Math.floor(rand()*arr.length)];
  const each = (n, fn) => { for (let i = 0; i < n; i++) fn(i); };
  const signs = [-1, 1];
  const box = (...v) => g.box(...v);
  const bar = (a,b,size,c) => g.beam(a,b,size,size,c);
  const pin = (x,y,z,r,h,c,n=8,r2=r) => g.rod([x,y,z],[x,y+h,z],r,c,n,r2);
  const face = (l,r,b,t,z,c) => g.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],c);

  // A tiled pitched roof. Sag in the middle of the slope and the turned-up
  // hip at each corner meet at the same vertices as the verge and fascia.
  function roof(x, y, z, w, depth, rise, flip, short = false) {
    const eave = w*.5, long = depth > 4;
    const ridge = eave - Math.min(depth*.24, w*.19);
    const strips = Math.max(10, Math.round(w/.19));
    const bands = long ? 4 : 2;
    const at = (u,v,dir=1) => [
      x + u*(eave+(ridge-eave)*v),
      y + rise*(.52*v+.48*v*v) + flip*Math.pow(Math.abs(u),4)*(1-.68*v),
      z + dir*depth*.5*(1-v)
    ];
    for (const dir of signs) {
      const n = dir === 1 ? strips : 10;
      for (let i = 0; i < n; i++) {
        const u = i*2/n-1, u1 = (i+1)*2/n-1;
        const p = at(u,0,dir), q = at(u1,0,dir);
        const tile = pick(tiles);
        for (let j = 0; j < bands; j++) {
          const v = j/bands, v1 = (j+1)/bands;
          const a = at(u,v,dir), b = at(u1,v,dir), c = at(u1,v1,dir), d = at(u,v1,dir);
          g.quad(a,b,c,d,tile);
          if (dir > 0 && !short) {
            // Thin caps on the raised seams catch light from the river.
            const left = at(u+.018,v,dir), right = at(u+.018,v1,dir);
            left[1] += .034;
            right[1] += .034;
            g.quad(a,left,right,d,"#687071");
          }
        }
        const drop = (a,h) => [a[0],a[1]-h,a[2]];
        g.quad(p,drop(p,.11),drop(q,.11),q,pick(tiles));
        g.quad(drop(p,.11),drop(p,.24),drop(q,.24),drop(q,.11),dark);
        if (dir > 0 && i%2 === 0) box(p[0],p[1]-.18,p[2]-.15,.086,.084,.36,oak);
      }
      for (const s of signs) {
        for (let i=0; i<bands; i++) {
          const a = at(s,i/bands,dir), b = at(s,(i+1)/bands,dir);
          const p = [a[0],a[1],z], q = [b[0],b[1],z];
          if (i===bands-1) g.tri(a,p,b,"#4a5051");
          else g.quad(a,p,q,b,"#4a5051");
          bar(a,b,.134,"#74726a");
        }
      }
    }
    const h = y+rise+flip*.32;
    box(x,h,z,2*ridge+.52,.17,.21,"#696d69");
    for(const s of signs) {
      const a = x+s*ridge;
      bar([a,h,z],[a+s*.48,h+.18,z],.125,"#777771");
      bar([a+s*.48,h+.18,z],[a+s*.61,h+.4,z],.094,"#888478");
      if (long) {
        box(a,h+.14,z,.22,.3,.24,"#726961");
        pin(a,h+.29,z,.12,.24,"#968473",6,.02);
      }
    }
    // Shadowed, timber-lined soffit.
    box(x,y-.13,z,w-.52,.19,depth-.3,soot);
    box(x,y-.25,z,w-.77,.12,depth-.48,timber);
  }

  // Silk shade with a brass foot, tassel and a recessed centre light.
  function lantern(x,y,z,s,cream=false) {
    const hue = cream ? "!#ffdc8b" : "!#fa632c";
    const edge = cream ? "#b7763c" : "#9f321e";
    pin(x,y+.34*s,z,.015,.44*s,dark,5);
    g.ball(x,y,z,.285*s,.344*s,.285*s,hue,10);
    for (const t of signs) {
      pin(x,y+t*.31*s-.04*s,z,.167*s,.08*s,edge);
      pin(x,y+t*.36*s-.03*s,z,.12*s,.06*s,dark);
    }
    pin(x,y-.61*s,z,.048*s,.235*s,edge,6,.02*s);
    g.glow(x,y,z+.22*s,s*1.18,cream?"#ffb558":"#ff6725");
  }

  function post(x,y,z,h,c) {
    box(x,y+h*.5,z,.22,h,.22,c);
    box(x,y+.14,z,.31,.28,.31,"#655e56");
    box(x,y+.31,z,.27,.06,.27,"#a78a5d");
    box(x,y+h-.21,z,.45,.15,.38,dark);
    box(x,y+h-.08,z,.32,.13,.62,c);
    for(const s of signs)
      bar([x,y+h-.55,z],[x+s*.48,y+h-.12,z],.105,c);
  }

  // Timber screens sit proud of the backing wall. Windows at different
  // depths use different paper and lamplight values to suggest lived-in rooms.
  function lattice(x,y,z,w,h,lit,shade=false) {
    const l=x-w/2, r=x+w/2;
    face(l,r,y,y+h,z,lit ? pick(["!#ed994e","!#dc8039","!#ffbd67"]) : "#413431");
    const count = Math.max(3,Math.ceil(w/.24));
    each(count+1,i => {
      const xx=l+i*w/count;
      const f=i===0 || i===count ? .042 : .014;
      face(xx-f,xx+f,y,y+h,z+.019,dark);
    });
    for(const f of [0,.28,.72,1]) box(x,y+h*f,z+.04,w+.04,.047,.065,timber);
    box(x,y-.04,z+.02,w+.15,.085,.19,dark);
    if (shade) {
      const drop = h*(.28+.34*rand());
      box(x,y+h-drop/2,z+.11,w+.08,drop,.045,"#ad8752");
      box(x,y+h-drop,z+.116,w+.14,.05,.074,dark);
      for (const s of signs) face(x+w*.33*s-.024,x+w*.33*s+.024,y+h-drop,y+h,z+.14,timber);
    }
  }

  function balcony(x,y,z,w) {
    box(x,y,z-.32,w,.19,1.08,dark);
    box(x,y+.035,z+.219,w,.061,.049,oak);
    box(x,y+.89,z+.1,w,.086,.106,oak);
    box(x,y+.245,z+.1,w,.073,.075,timber);
    const n=Math.ceil(w/1.55);
    each(n+1,i => {
      const a=x-w/2+i*w/n;
      box(a,y+.47,z+.1,.095,.94,.1,dark);
      box(a,y+.97,z+.1,.134,.081,.126,oak);
      bar([a,y-.65,z-.73],[a,y-.1,z+.05],.116,timber);
      if (i===n) return;
      each(5,j => box(a+(j+1)*w/(n*6),y+.56,z+.1,.039,.605,.051,timber));
      box(a+w/(2*n),y+.688,z+.117,w/n,.049,.058,timber);
    });
    for (const s of signs) box(x+s*w/2,y+.89,z-.35,.08,.08,.95,timber);
  }

  // Single-storey, retractable awning of individually tensioned strips.
  function awning(x,y,z,w,c) {
    const n = Math.ceil(w/.58);
    each(n,i => {
      const a=x-w/2+i*w/n, b=a+w/n;
      const shade=i%5===4 ? chalk : c;
      const drop=y-.54-(rand()*.043);
      g.quad([a,y,z],[b,y,z],[b,y-.32,z+.68],[a,y-.32,z+.68],shade);
      g.quad([a,y-.32,z+.68],[b,y-.32,z+.68],[b,y-.42,z+1.28],[a,y-.42,z+1.28],shade);
      face(a,b,drop,y-.42,z+1.28,shade);
    });
    box(x,y-.41,z+1.23,w+.22,.06,.067,timber);
    for (const s of signs) bar([x+s*w*.45,y-1.14,z],[x+s*w*.45,y-.45,z+1.24],.065,timber);
  }

  function crate(x,y,z,w) {
    box(x,y+w*.41,z,w,.82*w,.92*w,pick(boards));
    for(const s of signs) {
      box(x,y+w*(.41+s*.34),z,w+.045,.084,w*.95,dark);
      box(x+s*w*.39,y+w*.41,z+.474*w,w*.103,w*.647,.042,oak);
    }
    bar([x-w*.34,y+.09,z+w*.48],[x+w*.34,y+w*.71,z+w*.48],.067,"#b78552");
  }

  function jar(x,y,z,w) {
    const c=pick(clay);
    pin(x,y,z,.32*w,.72*w,c,8,w*.48);
    pin(x,y+.72*w,z,.48*w,.26*w,c,8,.23*w);
    pin(x,y+.98*w,z,.264*w,.12*w,soot);
  }

  function workshopBay(x,w,i,left,right) {
    // The rear wall stays visible through open doors; goods occupy the
    // lighter middle plane between the wall and the outer row of columns.
    const open = i===1;
    if (!open) {
      box(x,1.74,-.59,w-.14,1.1,.1,column);
      lattice(x,2.31,-.55,w-.22,1.06,i===0 || kind===1);
      if (kind===4) {
        // Shelved books, bindings facing the quay.
        each(3,k => {
          box(x,1.38+k*.36,-.21,w-.35,.065,.54,oak);
          each(12,j => {
            const tall = .17+rand()*.13;
            box(x+(j-5.5)*(w-.47)/12,1.41+k*.36+tall*.5,-.21,(w-.51)/12,tall,.31,pick([ink,cloth,"#765040","#9e5235",chalk]));
          });
        });
      } else {
        box(x,1.86,-.15,w-.34,.11,.8,oak);
        box(x,1.5,-.16,w-.48,.64,.67,timber);
        each(5,j=>jar(x+(j-2)*(w-.63)/5,1.92,-.09,.18+.14*rand()));
      }
    } else {
      lattice(x,1.31,-2.35,w*.69,1.81,true);
      for(const s of signs) {
        box(x+s*w*.405,2.31,-.52,w*.158,2.31,.114,timber);
        box(x+s*w*.405,2.3,-.45,w*.076,1.83,.048,dark);
        box(x+s*w*.405,2.34,-.39,.065,.14,.063,gold);
      }
    }
    for (const xx of [left,right]) {
      if (xx===right && i!==2) continue;
      post(xx,1.15,.23,floor-1.31,column);
    }
  }

  const left=cx-width/2, right=cx+width/2;
  // Three bays below, gallery above. Side walls project to the arcade.
  box(cx,2.74,-4.79,width,3.2,4.72,soot);
  box(cx,1.175,-.85,width,.066,2.85,"#9b8d75");
  for (const s of signs) box(cx+s*(width*.5-.094),2.77,-1.16,.18,3.25,2.56,wall);
  const bw=width/3;
  each(3,i=>workshopBay(left+(i+.5)*bw,bw,i,left+i*bw,left+(i+1)*bw));
  box(cx,floor-.54,-.23,width,1.06,.72,dark);
  box(cx,floor-.27,.28,width+.24,.19,.32,oak);
  box(cx,3.45,.28,width-.12,.11,.28,timber);
  const signY=(3.45+floor-.22)/2;
  const sw = Math.min(width-.76,4.14);
  box(cx,signY,.53,sw+.22,.91,.16,soot);
  box(cx,signY,.62,sw+.12,.827,.068,copper);
  g.sign(cx,signY,.662,sw,.743,name,"#ffe493",ink);
  lantern(cx-width*.413,3.34,.86,.95,kind===4);
  lantern(cx+width*.413,3.34,.86,.95,kind===4);

  const top = [7.85,7.67,8.45,6.89,7.57][kind];
  box(cx,(floor+top)/2,-3.64,width,top-floor,6.8,wall);
  if (kind!==2) {
    const bays = kind===1 ? 5 : 3;
    each(bays,i=>{
      const mid=left+(i+.5)*width/bays;
      lattice(mid,floor+.58,-.208,width/bays-.34,top-floor-1.02,i%3!==0, i%2===0);
    });
    for(const s of signs) latticeSide(cx+s*(width/2+.021),floor,top);
    balcony(cx,floor,.81,width+.15);
    each(bays+1,i=>post(left+i*width/bays,floor+.12,.56,top-floor-.28,column));
    box(cx,top-.39,.57,width+.53,.18,.38,timber);
    box(cx,top-.51,.611,width+.37,.055,.32,copper);
    for (const s of signs) {
      const px=cx+s*(width*.5-.24);
      lantern(px,top-1.06,.97,.78,true);
      if (kind===0 || kind===3) {
        const x = cx+s*width*.286;
        const y = top-.64;
        face(x-.285,x+.285,y-1.36,y,.77,cloth);
        face(x-.285,x+.285,y-1.27,y-1.22,.781,chalk);
        box(x,y,.77,.76,.063,.066,dark);
      }
    }
  }

  // Short shutters give the side elevations a readable rhythm on approach.
  function latticeSide(x,y,cap) {
    for(const z of [-1.5,-3.64,-5.78]) {
      box(x,(cap+y)/2,z,.053,1.7,1.03,dark);
      box(x,(cap+y)/2,z,.077,1.54,.87,ink);
      each(5,i=>box(x,(cap+y)/2-.54+i*.27,z,.106,.032,.86,timber));
    }
  }

  if (kind===2) {
    // Clock set into the masonry, with its brass armature in relief.
    const cy=6.64;
    for (const s of signs) {
      box(cx+s*2.15,cy,-.09,.33,3.96,.51,column);
      box(cx+s*1.69,cy,-.161,.12,3.65,.21,timber);
    }
    box(cx,cy,-.139,3.12,3.12,.29,ink);
    const disc=(r,z,t,c)=>g.rod([cx,cy,z],[cx,cy,z+t],r,c,40);
    disc(1.48,.02,.135,soot);
    disc(1.39,.153,.06,copper);
    disc(1.27,.211,.04,"!#f0c578");
    each(12,i=>{
      const a=i*pi/6;
      box(cx+Math.sin(a)*1.107,cy+Math.cos(a)*1.107,.27,.072,i%3===0?.206:.13,.032,dark,0,0,-a);
    });
    bar([cx-.64,cy+.4,.31],[cx+.17,cy-.1,.31],.117,soot);
    bar([cx+.8,cy+.7,.31],[cx-.1,cy-.1,.31],.076,soot);
    disc(.133,.33,.045,copper);
    roof(cx,top,-3.05,width+1.69,8.8,1.6,.54);
    box(cx,10.13,-2.33,2.65,1.97,2.68,wall);
    lattice(cx,9.72,-.956,2.16,1.17,true);
    roof(cx,11.15,-2.33,4.05,4.05,1.4,.48);
    pin(cx,12.66,-2.33,.107,.62,copper,8,.018);
  } else {
    roof(cx,top,-3.04,width+1.85,8.89,kind===3?1.58:2.08,kind===0?.56:.32);
    if (kind===0) {
      // Raised centre bay. Wheel spokes double as the workshop's crest.
      box(cx,9.46,-2.42,3.57,2.41,3.77,ink);
      roof(cx,10.76,-2.42,4.92,5.56,1.3,.47);
      g.rod([cx,9.52,-.55],[cx,9.52,-.47],.872,copper,24);
      g.rod([cx,9.52,-.48],[cx,9.52,-.43],.739,dark,24);
      each(8,i=>{
        const a=pi*i*.25;
        bar([cx,9.52,-.39],[cx+.76*Math.sin(a),9.52+.76*Math.cos(a),-.39],.072,gold);
      });
      g.rod([cx,9.52,-.41],[cx,9.52,-.31],.163,copper,12);
      for (const s of signs) {
        box(cx+s*1.52,9.47,-.46,.14,2.24,.17,timber);
        box(cx+s*1.21,9.47,-.48,.24,1.64,.13,"!#f6bb6d");
      }
    }
  }

  function wing(s,high) {
    const inner = s<0 ? left : right;
    const outer=s*7.31, x=(inner+outer)*.5, w=Math.abs(outer-inner);
    const z = s===-1 ? -.29 : -.62;
    const h = floor-.26+high;
    const upper=h>5;
    box(x,(h+1.15)/2,z-3.34,w-.035,h-1.15,6.68,upper?wall:timber);
    const n=w>3.5 ? 2 : 1;
    each(n,j=>{
      const xx=x+((j+.5)/n-.5)*w;
      lattice(xx,1.75,z+.02,w/n-.37,1.67,j===0);
      if (upper) lattice(xx,floor+.26,z+.02,w/n-.37,h-floor-.68,j!==0,true);
    });
    for (const t of signs) post(x+t*(w/2-.116),1.15,z+.45,floor-1.69,column);
    box(x,floor-.59,z+.28,w,.33,.71,dark);
    box(x,floor-.79,z+.54,w-.1,.098,.24,oak);
    box(x,1.34,z+.03,w-.08,.36,.25,"#70655d");
    const sx=outer+s*.024;
    box(sx,(1.15+h)/2,z-3.34,.11,h-1.15,6.8,wall);
    latticeSide(sx+s*.06,1.2,4.18);
    if (upper) {
      balcony(x,floor-.21,z+.69,w-.17);
      for(const t of signs)
        box(x+t*(w/2-.116),(h+floor)/2,z+.48,.17,h-floor,.18,column);
      latticeSide(sx+s*.06,floor-.14,h);
    }
    roof(x+s*.25,h,z-3.09,w+.84,8.36,1.41,.282,true);
    if (s===1 || kind===3) awning(x,3.58,z+.55,w-.12,cloth);
    else lantern(x,3.06,z+.74,.714,kind%2===0);
    // Limewashed raised parapet with a slate cap, set back from the windows.
    if (kind===1 || kind===4) {
      const edge=outer+s*.101;
      const crest=[[-.4,.45],[-1.04,.48],[-1.45,.94],[-2.23,1.03],[-2.8,1.74],[-3.45,2.04],
        [-4.05,1.95],[-4.7,1.29],[-5.11,1.03],[-5.7,.76],[-6.66,.64]];
      for(let i=1;i<crest.length;i++) {
        const [a,b]=crest[i-1], [c,d]=crest[i];
        const p=[edge,h+b,z+a], q=[edge,h+d,z+c];
        g.quad([edge,h-.18,z+a],[edge,h-.18,z+c],q,p,chalk);
        bar(p,q,.136,"#494b4c");
      }
    }
  }
  wing(-1,[.12,2.04,.29,1.57,.1][kind]);
  wing( 1,[1.8,2.04,1.49,-.08,2.09][kind]);

  // Landing. Beams continue down past the water plane so their reflections
  // meet the posts even when the camera drops with the swell.
  const dock = [0,-.88,.22,1.08,-1.14][kind];
  const span = kind===3 ? 11.25 : 9.27;
  const zEnd=kind===3 ? 4.59 : 4.13;
  const n=14;
  each(n,i=>{
    const dz=(zEnd-1.3)/n;
    box(dock,.765+rand()*.009,1.3+(i+.5)*dz,span+rand()*.06,.15,dz-.008,pick(boards));
  });
  for (const z of [1.77,zEnd-.18]) {
    box(dock,.563,z,span-.084,.266,.2,dark);
    box(dock,.68,z+.092,span-.03,.066,.087,timber);
    each(6,i=>{
      const x=dock+(i/5-.5)*(span-.54);
      const tall=i===0 || i===5;
      const h=tall?1.41:.69;
      pin(x,-.49,z-.06,.142,h+.49,dark);
      if (tall) {
        pin(x,1.368,z-.06,.161,.055,"#a67a47");
        pin(x,1.12,z-.06,.169,.146,"#af8e62");
      }
      if(i%2===0) bar([x,.61,z-.09],[x+.65,-.12,z-.09],.116,timber);
    });
  }
  box(dock,1.017,1.43,3.43,.241,.31,"#847b69");
  box(dock,.897,1.72,3.68,.126,.33,"#968872");
  const steps=kind===3 ? dock-1.34 : dock+.43;
  each(3,i=>box(steps,.753-.192*i,zEnd+.115+.211*i,2.17,.165,.204,pick(boards)));
  for(const s of signs) {
    bar([steps+s*.86,.11,zEnd+.55],[steps+s*.86,.61,zEnd-.16],.159,dark);
    pin(steps+s*1.2,-.3,zEnd+.066,.111,1.42,timber);
    pin(steps+s*1.2,1.088,zEnd+.066,.13,.063,copper);
  }
  for (const s of signs) {
    const x=dock+s*(span*.5-.96);
    if (s<0 && kind!==1) {
      crate(x,.846,2.27,.914);
      crate(x-.07,1.606,2.21,.6);
      crate(x+.95,.842,2.39,.773);
      jar(x+.76,.85,3.07,.57);
    } else {
      each(4,i=>jar(x-i*.43*s,.847,2.02+rand()*.23,.41+rand()*.23));
      crate(x-.23*s,.848,3.14,.76);
    }
  }

  // Lantern suspended from a crooked timber spar on a mooring pile.
  const side=kind===3 ? 1 : -1;
  const lamp=dock+side*(span*.5-.268);
  pin(lamp,1.35,zEnd-.24,.112,2.74,timber,9,.078);
  box(lamp-side*.43,3.86,zEnd-.24,1.38,.11,.125,dark);
  bar([lamp,3.34,zEnd-.24],[lamp-side*.55,3.85,zEnd-.24],.086,timber);
  lantern(lamp-side*.926,3.087,zEnd-.24,1,kind!==0);
  // Mooring line.
  let start;
  for(let i=0;i<=12;i++) {
    const f=i/12;
    const p=[lamp,1.226-.34*Math.sin(f*pi),1.71+f*(zEnd-1.95)];
    if(start)g.rod(start,p,.024,"#b79460",5);
    start=p;
  }
}
