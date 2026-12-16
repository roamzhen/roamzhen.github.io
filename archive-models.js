import { Matrix4 } from './assets/vendor/three/build/three.core.js';
import { mesh } from './river-mesh.js';
import { screening, reel, axes } from './screening.js';
import { readingDesk } from './reading-desk.js';
import { accounts } from './accounts.js';
import { mantel, gear } from './mechanism.js';

import { postDesk, envelope } from './postbox.js';

// Shared worktop origin in the studio. Facsimiles always use the dynamic page texture.
export function buildDetails() {
  const models=[];
  function add(room,draw,x=0,y=0,z=0,rate=0,phase=0) {
    const pivot=[x,.82+y,1.6+z];
    const matrix=new Matrix4().makeRotationZ(phase).setPosition(...pivot);
    models.push({room,...mesh(null,draw),matrix,layer:'inside',pivot,rate,phase});
  }
  add('mail',postDesk);
  add('mail',envelope,-.16,.11,.385);
  models.at(-1).matrix.makeRotationX(-1.32).setPosition(...models.at(-1).pivot);
  add('works',screening);
  axes.forEach((p,i)=>add('works',reel,...p,i ? -.51 : -.42));
  add('books',accounts);
  add('study',readingDesk);
  add('milestones',mantel);
  add('milestones',g=>gear(g,24),-.822,.386,.05,.23);
  add('milestones',g=>gear(g,16),-.548,.328,.05,-.345,.19);
  add('milestones',g=>gear(g,22),-.284,.36,.05,.23*24/22);
  return {models};
}
