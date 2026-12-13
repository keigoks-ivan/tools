// One unit is a metre. Shop bays face local +Z. The ~3 m deep shopfront
// and rear workrooms share a roof; only the former have an excavated analogue.
// The frontage, gate superstructure and tower are interpretive reconstructions.
export function createArchitecture(T, scene, mats) {
  const { sin, cos, PI, abs, max, min } = Math;
  const batches = new Map(), materials = new Map();
  const wood = 'wood', plaster = 'plaster', stone = 'stone', tile = 'tile', cloth = 'cloth';
  const dark = [.34,.29,.25], cedar = [1.13,.82,.6], red = [1.67,.41,.25];
  const lime = [.97,.91,.79], grey = [.74,.75,.72], soot = [.27,.27,.28];
  const plain = [1,1,1], ochre = [.76,.45,.18];
  const fabrics = [[.64,.21,.102],[.105,.26,.30],[.82,.659,.386],[.22,.31,.46],
    [.48,.114,.055],[.17,.37,.274],[.89,.81,.63],[.74,.36,.10]];
  const shade = (c,s) => [c[0]*s,c[1]*s,c[2]*s];
  let x0, z0, sa, ca, sector, seed;
  function place(x,z,angle) {
    x0=x; z0=z; sa=sin(angle); ca=cos(angle);
    sector=(x<0 ? 0 : 1) + (z<0 ? 0 : 2);
    seed=(Math.round(37*x)*12347 ^ Math.round(59*z)*3067)>>>0;
  }
  function random() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function batch(key) {
    const id=key+sector;
    if (!batches.has(id)) batches.set(id,{key,pos:[],uv:[],rgb:[],index:[]});
    return batches.get(id);
  }
  function vertex(g,x,y,z,u,v,c,a=1) {
    const i=g.pos.length/3;
    g.pos.push(x0+x*ca+z*sa,y,z0+z*ca-x*sa);
    g.rgb.push(c[0]*a,c[1]*a,c[2]*a);
    g.uv.push(u,v);
    return i;
  }
  function join(g,a,b,c,d) { g.index.push(a,b,c,a,c,d); }
  function quad(key,c,a,b,d,e,w,h,lo=1,hi=1) {
    const g=batch(key), o=g.pos.length/3;
    const u=random()*3,v=random()*3;
    vertex(g,...a,u,v,c,lo); vertex(g,...b,u+w,v,c,lo);
    vertex(g,...d,u+w,v+h,c,hi); vertex(g,...e,u,v+h,c,hi);
    join(g,o,o+1,o+2,o+3);
  }
  function box(key,c,x,y,z,w,h,d,lo=1,hi=1) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z+d/2,f=z-d/2;
    quad(key,c,[l,b,n],[r,b,n],[r,t,n],[l,t,n],w,h,lo,hi);
    quad(key,c,[r,b,f],[l,b,f],[l,t,f],[r,t,f],w,h,lo,hi);
    quad(key,c,[r,b,n],[r,b,f],[r,t,f],[r,t,n],d,h,lo,hi);
    quad(key,c,[l,b,f],[l,b,n],[l,t,n],[l,t,f],d,h,lo,hi);
    quad(key,c,[l,t,n],[r,t,n],[r,t,f],[l,t,f],w,d,hi,hi);
    if (b>.001) quad(key,c,[l,b,f],[r,b,f],[r,b,n],[l,b,n],w,d,lo*.64,lo*.64);
  }
  // Open-ended timbers. The ends bed into a post or purlin.
  function strut(key,c,a,b,w,h=w) {
    const u=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a));
    const len=u.length();
    const v=new T.Vector3(u.z,0,-u.x).normalize();
    const n=new T.Vector3().crossVectors(u,v).normalize().multiplyScalar(h/2);
    v.multiplyScalar(w/2);
    const p=(o,i,j)=>[o[0]+i*v.x+j*n.x,o[1]+j*n.y,o[2]+i*v.z+j*n.z];
    const ring=o=>[p(o,-1,-1),p(o,1,-1),p(o,1,1),p(o,-1,1)];
    const from=ring(a),to=ring(b);
    for (let i=0;i<4;i++) quad(key,c,from[i],from[(i+1)%4],to[(i+1)%4],to[i],i%2?h:w,len);
  }
  function post(key,c,x,z,y0,y1,r,r1=r,n=12) {
    const g=batch(key);
    for (let i=0;i<=n;i++) {
      const a=i*2*PI/n, k=g.pos.length/3;
      vertex(g,x+sin(a)*r,y0,z+cos(a)*r,r*a,0,c,.66);
      vertex(g,x+sin(a)*r1,y1,z+cos(a)*r1,r*a,y1-y0,c,1);
      if (i) join(g,k-2,k,k+1,k-1);
    }
  }
  function column(x,z,base,top,r,c) {
    box(stone,grey,x,base+.068,z,r*2.88,.136,r*2.88,.56,1);
    post(stone,plain,x,z,base+.135,base+.225,1.35*r,r);
    post(wood,c,x,z,base+.223,top,r,r*.90);
    box(wood,c,x,top-.094,z,r*2.7,.19,r*2.7,.6,1);
  }

  // The disc at the lower end of an exposed cover tile is a separate
  // vertical face. Only the civic roofs receive a moulded lotus relief.
  function disc(key,c,x,y,z,dx,dz,r,segments) {
    const g=batch(key);
    const i=vertex(g,x,y,z,.5,.5,c,.88);
    for (let j=0;j<=segments;j++) {
      const a=j*2*PI/segments,u=cos(a),v=sin(a);
      const k=vertex(g,x+dz*u*r,y+v*r,z-dx*u*r,.5+.5*u,.5+.5*v,c);
      if (j) g.index.push(i,k-1,k);
    }
  }
  function lotusMaterial() {
    // Height field for concentric beads, eight petals and a seed pod.
    const size=128, data=new Uint8Array(size*size*4);
    const ring=(r,a,w)=>Math.exp(-(((r-a)/w)**2));
    function relief(x,y) {
      const r=Math.hypot(x,y), t=Math.atan2(y,x);
      const leaf=ring(r,.49,.23)*Math.pow(.5+.5*cos(8*t),.65);
      return ring(r,.96,.033)+ring(r,.81,.026)+ring(r,.885,.032)*(.5+.5*cos(28*t))
        +.75*ring(r,.195,.03)+leaf+.52*ring(r,.11,.047)*(.5+.5*cos(6*t));
    }
    for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
      const x=2*i/size-1,y=2*j/size-1,k=(j*size+i)*4;
      const light=relief(x,y)-relief(x+.027,y-.039);
      const value=145+80*light+40*relief(x,y);
      data[k]=data[k+1]=data[k+2]=Math.min(255,value); data[k+3]=255;
    }
    const texture=new T.DataTexture(data,size,size);
    texture.generateMipmaps=true;
    texture.minFilter=T.LinearMipmapLinearFilter;
    texture.magFilter=T.LinearFilter;
    texture.needsUpdate=true;
    const mat=mats.tile.clone();
    mat.map=texture;
    mat.bumpMap=texture;
    mat.bumpScale=.018;
    return mat;
  }
  // For a hipped roof, the short ends rise into the ridge over the same
  // distance as the main pitches. The returned function is also used by
  // traversal, keeping a player's feet on the curved tile surface.
  function roof(W,D,eave,rise,civic=false) {
    const tint=shade([.99,1.03,1.04],.86+.4*random());
    const hip=civic ? D*.82 : 0;
    function roofY(x,z) {
      const along=abs(z)/D, across=abs(x)/W;
      const t=max(0,min(1-along,hip ? (W-abs(x))/hip : 1));
      return eave+rise*t**1.38+(civic ? .25:.085)*(across**6)*(along**2);
    }
    function slope(nx,nz,L,depth,clip) {
      const point=(u,v,bias=0)=>{
        const x=nx*(W-v)+nz*u,z=nz*(D-v)-nx*u;
        return [x,roofY(x,z)+bias,z];
      };
      const count=Math.ceil(2*L/(civic ? .34:.315)), step=2*L/count, r=step*.258;
      const strips=civic ? 9 : 5, span=depth/strips;
      const g=batch(tile);
      // Raised cover tiles over shallow pans. Profile sections share
      // normals longitudinally so the eaves catch grazing morning light.
      const profile=[[-.5,-.087,.56],[-.25,-.071,.71],[0,0,1.18],[.25,-.071,.71],[.5,-.087,.56]];
      for (let i=0;i<count;i++) {
        const u=-L+(i+.5)*step;
        const t=shade(tint,.79+random()*.43);
        for (let j=0;j<=strips;j++) {
          const v=j*span;
          if (clip && j>0 && abs(u)-step*.5>L-clip*(j-1)/strips) break;
          for (let k=0;k<profile.length;k++) {
            const [off,dy,luma]=profile[k], lateral=u+off*step;
            const end=clip ? min(depth,max(0,(L-abs(lateral))/clip)*depth) : depth;
            const d=min(v,end);
            const a=vertex(g,...point(lateral,d,dy),lateral,d,t,luma);
            if (j && k) join(g,a-6,a-5,a,a-1);
          }
        }
        const [x,y,z]=point(u,0);
        disc(civic?'lotus':tile,t,x+nx*.016,y-.08,z+nz*.016,nx,nz,r,civic?14:9);
        if (i%2===0) {
          const a=point(u,.04,-.30),b=point(u,1.86,-.33);
          strut(wood,civic ? red : cedar,a,b,.116,.135);
          disc(wood,civic ? [.98,.79,.47] : cedar,...a,nx,nz,.073,7);
        }
      }
      const parts=civic ? 12 : 6;
      for (let i=0;i<parts;i++) {
        const a=-L+2*L*i/parts,b=-L+2*L*(i+1)/parts;
        quad(tile,tint,point(a,0,-.254),point(b,0,-.254),point(b,0,-.072),point(a,0,-.072),b-a,.11,.61,1);
        strut(wood,civic?red:dark,point(a,0,-.211),point(b,0,-.211),.138,.126);
        const p=(u,v)=>point(u*(1-clip/L*v),v*depth,-.221);
        quad(wood,shade(cedar,.52),p(a,0),p(a,.52),p(b,.52),p(b,0),depth*.52,b-a);
        quad(wood,shade(cedar,.52),p(a,.52),p(a,1),p(b,1),p(b,.52),depth*.48,b-a);
      }
    }
    for (const s of [-1,1]) {
      slope(0,s,W,D,hip);
      if (hip) slope(s,0,D,hip,D);
      for (const k of [-1,1]) {
        const path=t=>{
          const x=s*(W-hip*t),z=k*D*(1-t);
          return [x,roofY(x,z),z];
        };
        for (let j=0;j<6;j++) {
          const [x,y,z]=path(j/6),[X,Y,Z]=path((j+1)/6);
          strut(tile,grey,[x,y-.017,z],[X,Y-.017,Z],hip ? .275:.16,hip ? .255:.18);
          if (!hip) strut(wood,cedar,[x,y-.22,z],[X,Y-.22,Z],.165,.235);
        }
      }
    }
    const span=W-hip;
    box(tile,grey,0,eave+rise+.025,0,span*2+.28,.245,.324);
    box(tile,plain,0,eave+rise+.175,0,span*2+.34,.086,.414);
    if (hip) for (const side of [-1,1]) {
      // Ridged ceramic chiwei, reserved for the gate and upper pavilion.
      const curve=[[0,.11,.83],[.12,.32,.84],[.22,.55,.75],[.27,.80,.56],[.23,1.05,.33],[.12,1.27,.076]];
      for (let j=1;j<curve.length;j++) {
        const [a,b,w]=curve[j-1],[A,B,V]=curve[j];
        const p=(x,y,z)=>[side*(span-.19+x),eave+rise+y,z];
        for (const k of [-1,1]) {
          const edge=k*side;
          const u=p(a-w*.5,b,k*.22),v=p(a+w*.5,b,k*.22),U=p(A-V*.5,B,k*.22),v1=p(A+V*.5,B,k*.22);
          quad(tile,grey,...(edge>0?[u,v,v1,U]:[v,u,U,v1]),w,B-b);
          const X=a+k*w*.5,M=A+k*V*.5;
          quad(tile,grey,p(X,b,edge*.22),p(X,b,-edge*.22),p(M,B,-edge*.22),p(M,B,edge*.22),.44,B-b);
          strut(tile,plain,u,v,.066,.031);
        }
      }
    }
    return {halfW:W,halfD:D,roofY};
  }
  function lattice(x,y,z,w,h,c) {
    box(wood,shade(dark,.23),x,y,z,w,h,.068);
    const count=Math.ceil(w/.137);
    for (let i=0;i<count;i++) {
      box(wood,c,x-w/2+(i+.5)*w/count,y,z+.068,.04,h,.08,.87,.57);
    }
    for (const s of [-1,1]) box(wood,c,x,y+s*h/2,z+.092,w,.113,.136);
  }
  function shutter(x,z,w,c) {
    box(wood,dark,x,1.44,z,w,2.46,.08);
    const n=Math.ceil(w/.242);
    for (let i=0;i<n;i++) {
      box(wood,shade(c,.75+.35*random()),x-w/2+(i+.5)*w/n,1.438,z+.087,w/n-.009,2.395,.111,.66,.98);
    }
    for (const h of [.44,1.81,2.44]) {
      box(wood,c,x,h,z+.13,w,.115,.091);
      for (let k=0;k<n;k++) disc(stone,dark,x-w/2+(k+.5)*w/n,h,z+.181,0,1,.021,6);
    }
    for (const k of [-1,1]) {
      const a=x+k*.124;
      disc(stone,dark,a,1.345,z+.147,0,1,.089,14);
      disc(stone,ochre,a,1.345,z+.15,0,1,.047,9);
      const p=t=>[a+.061*sin(t),1.286+.061*cos(t),z+.168];
      for (let i=0;i<10;i++) strut(stone,ochre,p(i*PI*.2),p((i+1)*PI*.2),.014,.019);
    }
  }
  function blind(x,z,w,h) {
    const reeds=[.92,.671,.369];
    for (let i=0;i<h;i++) {
      const y=2.692-i*.037;
      box(cloth,shade(reeds,.6+.21*random()),x,y,z,w,.037,.044,.57,.95);
    }
    for (let j=0;j<7;j++) {
      box(cloth,dark,x+(j-3)*w/7,2.706-h*.0185,z+.026,.012,h*.037,.015);
    }
    const y=2.742-h*.037;
    box(wood,cedar,x,y-.087,z,w+.175,.065,.069);
    for (const k of [-1,1]) box(cloth,lime,x+k*w*.36,y-.089,z+.008,.042,.08,.079);
  }

  // Fixed cloth and a short drop following the same curved seam. Alternating
  // selvedges are woven in, rather than floating another surface above it.
  function canopy(x,z,w,c) {
    const g=batch(cloth), panels=Math.ceil(w/.56);
    const rows=[[0,2.974,1],[.65,2.77,.86],[1.34,2.60,.9],[1.65,2.586,1],[1.69,2.495,.81],[1.71,2.429,.84],[1.704,2.379,.86],[1.707,2.331,.96]];
    for (let i=0;i<=panels*3;i++) {
      const u=i/(panels*3),a=x+(u-.5)*w;
      for (let j=0;j<rows.length;j++) {
        const [d,h,q]=rows[j],f=sin(PI*u);
        const y=h-.076*f*(d/1.7)+.009*sin(i*2*PI/3)*d;
        const dye=(j===5||j===6||i===0||i===panels*3)?lime:c;
        const k=vertex(g,a,y,z+d+.015*sin(i*.7),a,d+2.9-h,dye,q*(.88+.105*cos(i*2*PI/3)));
        if (i && j) join(g,k-9,k-8,k,k-1);
      }
    }
    const l=x-w/2,r=x+w/2;
    for (const a of [l,r]) {
      strut(wood,cedar,[a,2.922,z],[a,2.528,z+1.74],.069);
      strut(wood,cedar,[a,2.11,z],[a,2.588,z+1.24],.065);
    }
    box(wood,cedar,x,2.554,z+1.64,w+.26,.071,.09);
  }
  function pendant(x,z,w,c) {
    const g=batch(cloth);
    strut(wood,cedar,[x,3.07,z],[x,3.23,z+.88],.055);
    box(wood,cedar,x,3.211,z+.79,w+.113,.051,.06);
    for (let i=0;i<=6;i++) for (let j=0;j<=12;j++) {
      const f=j/12,u=i/6-.5, sn=sin(PI*f);
      const a=x+w*u+f*.12, b=3.2-f*1.14-.054*sin(u*PI*2)*f;
      const border=i===0 || i===6 || j===1 || j===11;
      const k=vertex(g,a,b,z+.79+.145*sn+(.017+.026*f)*sin(i*1.7+j*.78),u,1-f,border?ochre:c,.89+.11*cos(i*1.7));
      if (i && j) join(g,k-14,k-13,k,k-1);
    }
  }
  function shop(x,z,w,d,angle=0,variant=0) {
    place(x,z,angle);
    const W=w/2,D=d/2,P=W-.18,Z=D-.18,bay=2*P/3;
    const timber=shade(variant%3===1?cedar:plain,.71+.49*random());
    const wash=shade(lime,.76+.26*random());
    const dye=fabrics[variant%fabrics.length];
    const shape=roof(W+.46,D+1.05,3.52,2.02);
    box(stone,grey,0,.088,0,w,.176,d,.53,1);
    box(wood,timber,0,.202,0,w-.066,.058,d-.03);
    box(plaster,wash,0,1.866,-D+.22,w-.24,3.31,.19,.66,.51);
    box(wood,shade(dark,.33),0,1.812,Z-2.958,w-.265,3.158,.162,.6,.42);
    for (const s of [-1,1]) {
      box(plaster,wash,s*P,1.863,0,.185,3.32,d-.34,.51,.92);
      box(stone,grey,s*P,.349,0,.212,.245,d-.31,.54,.84);
      box(wood,timber,s*P,2.884,0,.25,.117,d-.277);
      box(wood,timber,s*P,3.501,0,.275,.206,d-.215);
      for (const dz of [-1,1]) {
        // Infilling the end of the gable, up to the curved roof.
        for (let i=0;i<5;i++) {
          const a=Z*i/5,b=Z*(i+1)/5;
          const l=s*P+s*.085, A=shape.roofY(l,a)-.197,B=shape.roofY(l,b)-.197;
          const p=[l,3.452,dz*a],q=[l,3.452,dz*b],r=[l,B,dz*b],t=[l,A,dz*a];
          quad(plaster,wash,...(s===dz?[q,p,t,r]:[p,q,r,t]),b-a,A-3.452,.8,.54);
        }
        strut(wood,timber,[s*P,3.476,dz*Z],[s*P,5.13,0],.232,.123);
      }
      column(s*P,0,.222,5.159,.13,timber);
      box(wood,timber,0,3.094,s*Z,w+.423,.259,.267);
      box(wood,shade(timber,.8),0,3.221,s*(D+.535),w+.55,.121,.133);
      for (let j=0;j<=3;j++) {
        const X=-P+j*bay;
        column(X,s*Z,.208,3.082,.145,timber);
        box(wood,timber,X,3.215,s*(D+.135),.165,.192,1.38);
        box(wood,cedar,X,3.367,s*(D+.53),.226,.145,.246);
        strut(wood,timber,[X,2.748,s*Z],[X,3.158,s*(D+.395)],.114);
      }
    }
    for (let j=0;j<3;j++) {
      const X=(j-1)*bay, open=(j===1 || (variant+j)%3===0);
      const c=shade(timber,.79+.3*random());
      box(wood,c,X,2.826,Z,bay,.348,.142,.76,.72);
      if (open) {
        if (variant===3||variant===7) blind(X,Z+.036,bay-.448,6+Math.floor(random()*11));
        const behind=Z-1.883;
        box(wood,shade(dark,.7),X,1.099,behind,bay-.276,1.732,.192,.29,.92);
        for (const h of [.58,1.24,1.93]) {
          box(wood,c,X,h,behind+.225,bay-.366,.092,.526,.57,.64);
          const n=3+Math.floor(random()*4);
          for (let i=0;i<n;i++) {
            const width=(bay-.763)/n;
            const H=.183+random()*.311, center=X+(i-(n-1)/2)*width;
            const color=shade(fabrics[(variant+i)%8],.93);
            if ((j+variant)%2===0) {
              const r=min(.147,width*.43),y=h+.044;
              const profile=[[0,.59],[.16,.78],[.54,1],[.84,.86],[.915,.38],[1,.45]];
              for (let k=1;k<profile.length;k++) {
                const [a,b]=profile[k-1],[A,B]=profile[k];
                post('ceramic',color,center,behind+.298,y+H*a,y+H*A,r*b,r*B,8);
              }
            } else {
              const layers=2+Math.floor(random()*4);
              for (let k=0;k<layers;k++) {
                box(cloth,k===1?ochre:color,center,h+.089+k*.082,behind+.249+random()*.075,width-.016,.08,.296,.54,.97);
              }
            }
          }
        }
        box(wood,shade(c,.66),X,.53,Z-.423,bay-.269,.631,.667,.53,.81);
        box(wood,c,X,.886,Z-.415,bay-.15,.092,.843);
        for (let k=0;k<7;k++) {
          const a=X+(k-3)*(bay-.45)/7;
          box(wood,shade(c,.76+.26*random()),a,.538,Z-.076,(bay-.45)/7-.013,.573,.066,.52,.93);
        }
        box(wood,c,X,.311,Z-.043,bay-.304,.094,.088);
        for (const k of [-1,1]) {
          box(wood,cedar,X+k*(bay*.5-.265),1.393,Z-.057,.127,2.354,.221);
        }
      } else if ((j+variant)%2) {
        shutter(X,Z-.155,bay-.14,c);
      } else {
        box(plaster,wash,X,.631,Z-.043,bay-.174,.866,.156,.67,.98);
        lattice(X,1.847,Z-.072,bay-.19,1.575,c);
      }
    }
    if (variant%4!==3) {
      const n=1+variant%3;
      const offset=n===2?((variant%2)-.5)*bay:0;
      canopy(offset,Z+.138,n*bay-.133,dye);
    }
    if (variant%3!==2) {
      const a=(variant%2?1:-1)*(P-.24);
      pendant(a,Z+.14,.53,dye);
    }
    return shape;
  }
  // Deeper eaves and timber bracket stacks distinguish civic structures.
  function bracket(x,z,y,nx,nz) {
    const p=(offset,h,side=0)=>[x+nx*offset+nz*side,y+h,z+nz*offset-nx*side];
    const block=(dist,h,w,H,d,c=red,side=0)=>
      box(wood,c,...p(dist,h,side),nx?d:w,H,nx?w:d);
    block(0,0,.51,.205,.51);
    block(0,.162,1.024,.158,.227);
    for (const k of [-1,1]) {
      block(0,.313,.276,.15,.288,red,k*.40);
      strut(wood,red,p(0,.154,k*.35),p(0,.394,k*.79),.189,.159);
      block(.78,.615,.255,.178,.25,cedar,k*.57);
    }
    block(0,.474,1.689,.177,.205);
    block(.61,.328,.182,.2,1.741);
    block(.79,.498,1.451,.167,.19);
    block(1.27,.49,.22,.14,.245);
    block(1.28,.687,.313,.235,.315,cedar);
    block(1.307,.836,.982,.108,.196);
    strut(wood,red,p(0,-.221),p(1.235,.356),.154,.206);
  }
  function civicEaves(X,Z,eave,base,xs,zs,r) {
    const top=eave-1.219;
    for (const s of [-1,1]) {
      for (const x of xs) {
        column(x,s*Z,base,top,r,red);
        bracket(x,s*Z,top,0,s);
      }
      for (const z of zs) {
        if (abs(z)<Z-.01) column(s*X,z,base,top,r,red);
        bracket(s*X,z,top,s,0);
      }
      for (const [h,w,depth,c] of [[-.159,.275,0,red],[.086,.122,0,cedar],[.56,.223,0,red],[.79,.18,.84,red],[.933,.115,1.288,cedar]]) {
        box(wood,c,0,top+h,s*(Z+depth),2*(X+depth)+.32,w,.192);
        box(wood,c,s*(X+depth),top+h,0,.197,w,2*(Z+depth)+.32);
      }
      box(cloth,ochre,0,top+.907,s*(Z+1.393),2*(X+1.435),.035,.027);
      box(cloth,ochre,s*(X+1.393),top+.907,0,.027,.035,2*(Z+1.435));
      box(plaster,lime,0,top+.45,s*(Z-.317),X*2-.42,1.389,.218,.49,.72);
      box(plaster,lime,s*(X-.317),top+.45,0,.218,1.389,2*Z-.42,.49,.72);
    }
  }
  function gate(x,z,angle=0) {
    place(x,z,angle);
    const shape=roof(9.5,5.35,5.8,2.58,true);
    civicEaves(7.762,3.26,5.8,.064,[-7.762,-5.266,-2.76,2.76,5.266,7.762],[-3.26,0,3.26],.236);
    for (const s of [-1,1]) {
      box(stone,grey,s*5.449,.249,0,5.091,.505,6.956,.58,.94);
      box(plaster,lime,s*5.448,2.392,0,4.867,4.215,6.332,.73,.91);
      box(wood,red,s*3,2.265,0,.292,4.522,.426);
      // A pair of solid plank doors, open into the passage.
      box(wood,shade(red,.72),s*2.665,2.143,-1.335,.208,4.28,2.61,.44,.87);
      for (const h of [.315,1.295,2.334,3.968]) {
        box(wood,shade(dark,.69),s*2.562,h,-1.329,.083,.133,2.623);
        for (let i=0;i<7;i++) disc(stone,ochre,s*2.515,h,-.282-i*.353,-s,0,.041,8);
      }
      box(wood,red,0,4.222,s*3.25,5.617,.239,.34);
      for (const k of [-1,1]) {
        box(wood,red,s*5.371,1.012,k*3.156,5.088,.132,.142);
        box(wood,red,s*5.371,3.601,k*3.156,5.088,.158,.142);
      }
    }
    return shape;
  }
  function tower(x,z,angle=0) {
    place(x,z,angle);
    // Battered rammed-earth podium with a masonry foot.
    for (const s of [-1,1]) {
      quad(plaster,shade(lime,.839),[-6*s,.3,5*s],[6*s,.3,5*s],[5.343*s,5.418,4.343*s],[-5.343*s,5.418,4.343*s],12,5.1,.48,.93);
      quad(plaster,shade(lime,.839),[6*s,.3,5*s],[6*s,.3,-5*s],[5.343*s,5.418,-4.343*s],[5.343*s,5.418,4.343*s],10,5.1,.48,.93);
    }
    box(stone,grey,0,.224,0,12,.448,10,.58,1);
    box(stone,grey,0,5.414,0,11.054,.38,9.06);
    box(wood,red,0,5.726,0,12.21,.334,10.238);
    box(wood,cedar,0,6.082,0,14.96,.405,12.96);
    for (const s of [-1,1]) {
      for (let i=-4;i<=4;i++) bracket(i*1.473,s*4.418,4.933,0,s);
      for (let i=-3;i<=3;i++) bracket(s*5.418,i*1.524,4.933,s,0);
      for (const h of [6.394,6.91,7.223]) {
        box(wood,red,0,h,s*6.233,14.562,.109,.099);
        box(wood,red,s*7.233,h,0,.099,.109,12.574);
      }
      for (let i=-8;i<=8;i++) {
        const h=i%2 ? .653 : 1.13;
        box(wood,red,i*.904,6.291+h/2,s*6.233,.115,h,.119);
        if (!(i%2)) box(wood,cedar,i*.904,7.388,s*6.233,.156,.119,.16);
        if (abs(i)<7) box(wood,red,s*7.233,6.291+h/2,i*.89,.115,h,.119);
      }
    }
    civicEaves(5.451,4.43,11.65,6.284,[-5.451,-1.817,1.817,5.451],[-4.43,-1.48,1.48,4.43],.212);
    box(wood,dark,0,8.29,0,9.079,4.02,7.282);
    for (const s of [-1,1]) {
      box(plaster,lime,s*4.555,8.385,0,.243,4.063,7.429,.74,.47);
      for (let i=-1;i<=1;i++) {
        const a=i*2.827;
        box(wood,red,s*4.725,8.45,a,.263,4.143,.215);
        if (s>0 && i===0) {
          box(wood,shade(dark,.18),0,8.45,3.788,3.192,4.183,.174);
          for (const k of [-1,1]) {
            box(wood,red,1.467*k,8.332,3.95,.231,4.076,.273);
            box(wood,cedar,1.348*k,8.332,3.971,.045,4.017,.167);
          }
        } else if (s>0) lattice(i*3.073,8.766,3.788,2.773,2.924,red);
        else box(wood,red,i*3.073,8.708,-3.694,.194,3.714,.175);
      }
      box(wood,red,0,6.843,s*3.706,9.334,1.103,.285,.77,.97);
    }
    const shape=roof(7.15,6.15,11.65,2.95,true);
    return { ...shape, halfW:7.48, halfD:6.48 };
  }
  function wall(x,z,w,angle=0) {
    place(x,z,angle);
    box(stone,grey,0,.137,0,w,.283,.566,.45,.99);
    box(plaster,lime,0,1.117,0,w,1.708,.525,.54,.95);
    const n=Math.ceil(w/.276);
    for (const s of [-1,1]) {
      strut(tile,grey,[-w/2,1.948,s*.37],[w/2,1.948,s*.37],.12,.112);
      for (let i=0;i<n;i++) {
        const a=-w/2+i*w/n,b=a+w/n;
        const p=[a,1.991,s*.43],q=[b,1.991,s*.43],r=[b,2.2,0],t=[a,2.2,0];
        quad(tile,shade(grey,.84+.26*random()),...(s>0?[p,q,r,t]:[q,p,t,r]),w/n,.486);
        strut(tile,plain,[(a+b)/2,1.998,s*.43],[(a+b)/2,2.193,0],.091,.071);
      }
    }
    box(tile,grey,0,2.205,0,w,.089,.175);
    return {halfW:w/2,halfD:.43,roofY:(_,z)=>2.25-.49*abs(z)};
  }
  function surface(key) {
    if (key==='ceramic') return new T.MeshStandardMaterial({vertexColors:true,roughness:.23});
    const mat=key==='lotus'?lotusMaterial():mats[key].clone();
    mat.vertexColors=true;
    if (key===cloth) mat.side=T.DoubleSide;
    if (key===tile || key===wood || key===plaster) {
      // Tile courses run across each pitch. Fade the lap line as its
      // projected width drops below a pixel to avoid distant shimmer.
      mat.customProgramCacheKey=()=> 'west-market-'+key;
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 westPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          westPos=position;
        `);
        shader.fragmentShader='varying vec3 westPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          #ifdef USE_MAP
            ${key===tile ? `
              float t=vMapUv.y*2.35;
              float f=fract(t), span=fwidth(t);
              float seam=(1.-smoothstep(.0,.68,f))*.20+.47*(1.-smoothstep(.012,.05,f));
              float edge=smoothstep(.87,1.,f)*.24;
              float course=1.+edge-seam+.03*sin(floor(t)*4.66);
              diffuseColor.rgb*=mix(course,1.,smoothstep(.18,.68,span))*vec3(1.03,1.09,1.27);
            ` : key===wood ? `
              float value=dot(diffuseColor.rgb,vec3(.30,.60,.10));
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(value),.22)*vec3(1.14,1.34,1.43);
            ` : `
              float x=westPos.x+westPos.z;
              float drip=.12*sin(x*12.)+.08*sin(x*6.12)+.04*cos(x*81.);
              float foot=1.-smoothstep(.25,1.40,westPos.y+drip);
              diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.57,.50),foot);
            `}
          #endif
        `);
      };
    }
    return mat;
  }
  function finish() {
    const group=new T.Group();
    group.name='West Market architecture';
    for (const data of batches.values()) {
      const {key,pos,rgb,uv,index}=data;
      if (!materials.has(key)) materials.set(key,surface(key));
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(index);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      const mesh=new T.Mesh(g,materials.get(key));
      mesh.name='Market '+key;
      mesh.receiveShadow=mesh.castShadow=true;
      group.add(mesh);
    }
    batches.clear();
    scene.add(group);
    return group;
  }
  return {shop,gate,tower,wall,finish};
}
