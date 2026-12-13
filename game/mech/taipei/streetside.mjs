import {creekX} from './inland.mjs';

// Fixtures share the district's material batches. A separate seed keeps all
// collision-bearing lots in place when changing the planting or street props.
export function streetside({w,B,piece,course,paint,quad,uv,tile,skin,tree,beds,park,lamp,building}){
  const district=w.fieldRoute.district,city=district==='skyline',river=district==='river';
  let seed=411;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const stone=paint(0xaaa397),cream=paint(0xd3c7ae),steel=paint(0x626d6d),shadow=paint(0x374245),tileRed=paint(0x8b5643),timber=paint(0x645345),gold=paint(0xd09855);
  const treeBed=(x,z,angle=0)=>beds.push([x,w.height(x,z)+.11,z,angle]);
  function row(x,z,width,depth,h,index,shade,upper=false){
    const y=w.height(x,z),levels=Math.max(1,Math.round(h/9)),ledge=upper?steel:stone;
    piece(x,y-.46,z,width+.7,.9,depth+.7,ledge);
    for(let j=0;j<levels;j++){
      const start=y+j*h/levels,step=upper&&j>=levels-2?.79:1;
      skin(B.face,x,z,width*step,depth,start,start+h/levels,index,Math.ceil(width/11),Math.ceil(depth/12),shade);
      if(j%2===1 || step!==1)piece(x,start,z,width+.33,.24,depth+.33,ledge);
    }
    const span=upper?width*.79:width;
    piece(x,y+h,z,span+.36,.48,depth+.36,ledge);
    piece(x-span*.14,y+h+.48,z,span*.31,2.35,depth*.38,shadow);
    if(!upper)course(B.trim,x+span*.22,z+depth*.18,y+h+.48,1.3,2.23,1.22,steel,8);
    w.addCollider({x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2,top:y+h+.48});
  }
  if(district==='arcade'){
    // Shallow brick workshops behind the ornate street frontage. These lots
    // have their own destruction records so a collapsed row exposes a back lane.
    for(const x of [-53,53,173]){
      for(let z=-422;z<424;z+=27){
        if([-275,-55,90,278].some(v=>Math.abs(z-v)<29))continue;
        if(x===53&&Math.abs(z+288)<46)continue;
        const h=7.9+Math.floor(rand()*3)*3.61;
        building(x,z,21,24,h,()=>{
          skin(B.face,x,z,21,24,.02,4,4,3,3);
          for(let j=4;j<h-.5;j+=3.61)skin(B.face,x,z,21,24,j,Math.min(h,j+3.61),2,4,4,[.88,.84,.78]);
          piece(x,h,z,21.3,.47,24.2,stone);
          piece(x-3,h+.45,z,8,1.8,12,steel);
          course(B.trim,x+6,z-6,h+.46,1.18,2.5,1.14,steel,8);
          for(const dz of [-1,1])piece(x,4,z+dz*12,21,.37,1.54,dz>0?tileRed:steel);
        });
      }
    }
    for(const x of [0,120]){
      for(const z of [-384,-317,-206,-127,-8,59,143,210,328]){
        park(x+(z%3?8.7:-8.7),z,Math.PI/2);
      }
    }
    // Free-standing cables span between timber posts, not destructible houses.
    for(const [road,z] of [[0,-347],[0,-305],[120,-191],[120,-114],[0,21],[120,169],[0,341]]){
      for(const s of [-1,1]){
        piece(road+s*12,.06,z,.28,10.75,.28,timber);
        piece(road+s*12,10.1,z,.38,.32,1.32,steel);
      }
      for(let i=-8;i<8;i++){
        const x=road+i*1.5,y=9.05+i*i*.019,yn=9.05+(i+1)**2*.019;
        const line=[[x,y,z],[x+1.5,yn,z],[x+1.5,yn+.065,z],[x,y+.065,z]];
        quad(B.trim,line,uv,shadow);quad(B.trim,line.slice().reverse(),uv,shadow);
        if(!i || i%2 || Math.abs(i)>6)continue;
        piece(x,y-.45,z,.06,.51,.06,shadow);
        course(B.trim,x,z,y-1.44,.26,.47,.51,paint(0x9c3521),9);
        course(B.trim,x,z,y-.97,.51,.57,.22,paint(0xd64d2a),9);
        course(B.trim,x,z,y-1.58,.19,.14,.24,gold,8);
      }
    }
    // Painted two-wheel waiting boxes outside the crosswalk.
    for(const z of [-275,-55,90,278])for(const x of [0,120])for(const side of [-1,1]){
      const xx=x-5.3*side,zz=z+side*24;
      for(const s of [-1,1]){
        piece(xx,.075,zz+s*2.2,8.75,.022,.17,cream);
        piece(xx+s*4.3,.075,zz,.16,.022,4.46,cream);
      }
      for(const offset of [-2,2])course(B.trim,xx+offset,zz,.075,.36,.025,.37,cream,9,1.7);
    }
  }
  if(city || district==='arcade'){
    const spread=city?410:315;
    for(const side of [-1,1])for(let i=0;i<18;i++){
      const z=-510+i*59,x=side*spread+rand()*27;
      const h=city?38+rand()*77:15+rand()*27;
      row(x,z,29+rand()*17,29+rand()*18,h,city?[3,4,1,5][i%4]:2,[.67+rand()*.26,.71+rand()*.2,.77+rand()*.17],city&&i%3===0);
    }
    if(city){
      for(const x of [-120,0,130,250]){
        // Transit flags and a covered bench on the curb. Keep all route centres open.
        for(const z of [-351,-118,34,210,329]){
          if(x===-120&&z>250)continue;
          const side=x<=0?1:-1,cx=x+side*20.8;
          piece(cx,.17,z,3.4,.1,11.6,stone);
          piece(cx,3.7,z,3.7,.35,11.7,steel);
          piece(cx-side*1.8,3.36,z,.17,.47,11.6,paint(0x275546));
          for(let j=-1;j<=1;j++)piece(cx+side,0,z+j*5,.18,3.72,.17,shadow);
          piece(cx+.3*side,.54,z,.91,.17,5,timber);
          for(const s of [-1,1])piece(cx+.3*side,.27,z+s*1.7,.55,.31,.26,steel);
          piece(cx,.23,z+6,.18,4.62,.17,shadow);
          piece(cx,3.21,z+6,1.2,1.58,.24,cream);
          piece(cx,4.41,z+6,1.25,.38,.29,paint(0x39766d));
        }
      }
      // Glazing reveals, uprights and high parapets along the elevated walks.
      for(const [x,z,wid,y] of [[0,-142,60,19.7],[130,-22,62,25]]){
        for(const s of [-1,1]){
          piece(x,y+.2,z+s*2.56,wid,.28,.36,steel);
          for(let j=-wid/2+1;j<wid/2-4;j+=4){
            const a=x+j,v=z+s*2.44;
            const brace=[[a,y+1,v],[a+.17,y+1,v],[a+4,y+4.36,v],[a+3.83,y+4.36,v]];
            quad(B.trim,s===1?brace:brace.reverse(),uv,stone);
          }
        }
        for(let j=-wid/2+1;j<wid/2;j+=3.5)piece(x+j,y-.26,z,.28,.26,4.95,shadow);
        quad(B.trim,[[x-wid/2,y,z-2.3],[x+wid/2,y,z-2.3],[x+wid/2,y,z+2.3],[x-wid/2,y,z+2.3]],uv,steel);
      }
    }
  }
  if(river){
    for(let j=0;j<23;j++){
      const x=-617+j*54;
      row(x,-211-rand()*38,26+rand()*14,26+rand()*25,15+rand()*41,2,[.76,.75+rand()*.18,.77]);
      if(j%3===0)row(x,605+rand()*62,21+rand()*14,29,18+rand()*37,2,[.74,.76,.81]);
    }
    for(let i=-575;i<580;i+=10){
      for(const z of [48,54]){
        piece(i,.049,z,10,.026,.18,cream);
        if(z===48)piece(i,.041,z+3,10,.016,5.8,paint(0x63796c));
      }
      piece(i,.05,51,4.3,.03,.14,cream);
      if((i+5)%30===0){
        tree(i,84);treeBed(i+2,84);treeBed(i-3,84);
        park(i+6,35,0);
      }
    }
    for(let i=-537;i<540;i+=66){
      const x=i+rand()*23;
      park(x,-24,0);park(x+8,-24,0);
      for(const s of [-1,1]){
        piece(x+9*s,.04,-26,1.1,1.3,1.2,cream);
        piece(x+9*s,1.16,-26,1.1,.2,1.2,tileRed);
      }
      for(const d of [-1,0,1])piece(x+6*d,.071,-24,.13,.028,8.2,cream);
      piece(x,.069,-20,12,.035,.14,cream);
    }
    // Ribbed, cantilevered ferry waiting halls.
    for(const x of [-445,-251,-29,139,286,352]){
      for(const s of [-1,1])for(let j=-1;j<=1;j++)piece(x+j*9,.16,90+s*4,.35,5.48,.35,steel);
      for(const s of [-1,1]){
        const z=90+5.5*s,roof=[[x-11,5.54,z],[x+11,5.54,z],[x+11,7,90],[x-11,7,90]];
        quad(B.trim,s>0?roof:roof.reverse(),uv,s>0?cream:steel);
        quad(B.trim,roof.slice().reverse(),uv,steel);
        piece(x,5.11,z,22,.44,.35,steel);
        piece(x,.62,90+s*3.4,13,.24,1,timber);
      }
      piece(x,6.93,90,22,.22,.43,steel);
      for(let j=-9;j<=9;j+=3)piece(x+j,5.37,90,.19,.21,11.48,steel);
    }
  }
  if(district==='beitou'){
    // Creek road. Each strip follows the local bend, including the bridge approaches.
    for(const s of [-1,1])for(let z=-558;z<558;z+=6){
      const xx=creekX(z)+s*71,bx=creekX(z+6)+s*71;
      for(const edge of [-10.4,-.21,.21,10.4]){
        const d=Math.abs(edge)<1?.095:.17;
        quad(B.trim,[[xx+edge-d,.141,z],[bx+edge-d,.141,z+6],[bx+edge+d,.141,z+6],[xx+edge+d,.141,z]],uv,d<.1?gold:cream);
      }
      if(Math.abs(z)%48===0 && ![-242,63,362].some(at=>Math.abs(at-z)<30))park(xx+s*8.51,z,Math.PI/2);
    }
    for(let z=-537;z<540;z+=13){
      const x=creekX(z);
      const bridge=[-242,63,362].some(at=>Math.abs(at-z)<17);
      for(const s of [-1,1]){
        if(bridge)continue;
        for(const dx of [35,90]){
          tree(x+s*(dx+rand()*6),z+rand()*4);
          treeBed(x+s*dx,z,Math.PI/2);
        }
        const sx=x+s*53;
        piece(sx,.05,z,2.2,.24,13,stone);
        piece(sx,.28,z,.33,.75,13,steel);
        lamp(sx,z,s,.19);
      }
    }
    for(const z of [-242,63,362]){
      const x=creekX(z);
      for(const s of [-1,1]){
        course(B.trim,x+s*16,z,-5,1.1,5.3,1.48,stone,10,4);
        piece(x,.36,z+s*5.9,157,.041,.19,cream);
        for(const dz of [-1,1]){
          const xx=x+s*46,zz=z+dz*7;
          piece(xx,0,zz,1.14,3.4,1.14,tileRed);
          piece(xx,3.37,zz,1.45,.22,1.45,stone);
          piece(xx,3.59,zz,.93,1.02,.93,cream);
          piece(xx,4.61,zz,1.36,.22,1.36,steel);
        }
      }
      for(let j=-75;j<=75;j+=10)piece(x+j,.355,z,4,.037,.18,gold);
    }
    const x=creekX(42)+18;
    piece(x,-4,42,1.67,10,.47,shadow);
    for(let j=0;j<26;j++)piece(x+.17*(j%2),-.61+j*.25,41.73,1.45-.34*(j%2),.24,.11,j%2?gold:shadow);
    for(const s of [-1,1])for(let j=0;j<22;j++){
      const z=-585+j*54;
      row(creekX(z)+s*(250+rand()*40),z,32,36,11+rand()*25,3,[.81,.8,.77]);
    }
  }
  if(district==='songyan'){
    // The old loading yard has a painted circulation loop and switchback rails.
    for(let j=-495;j<490;j+=12){
      for(const z of [-129,-108])piece(j,.131,z,11.9,.028,.15,cream);
      piece(j,.13,-118,6,.032,.16,gold);
      if(j<-189 || j>105){
        piece(j,.086,-196,.15,.026,11,cream);
        piece(j,.089,-190,11.9,.027,.14,cream);
      }
    }
    for(let x=-484;x<453;x+=18) {
      if(Math.abs(x+216)<62)continue;
      for(let j=0;j<3;j++)if(rand()<.58)park(x+j*5.3,-195,Math.PI/2);
    }
    for(const s of [-1,1])for(let j=0;j<20;j++){
      const x=-600+j*62;
      row(x,s*(444+rand()*32),39,34,25+rand()*43,3,[.86,.83,.79]);
    }
    for(let i=-530;i<=509;i+=16){
      for(const z of [-223,265]){
        tree(i,z+rand()*3);treeBed(i+5,z);
        if((i+18)%32===0)lamp(i+6,z,1);
      }
      if(Math.abs(i+214)>61){
        tree(i,-146);treeBed(i-5,-146);
        if(rand()>.37)park(i-5,-138,0);
      }
    }
    // Recessed loading shutters, brick piers and ridge vents along five sheds.
    for(const x of [-384,-246,-81,65,242]){
      for(const s of [-1,1]){
        const z=-61+s*38.1;
        for(const dx of [-15,-6,6,15]){
          piece(x+dx,.19,z,1.2,9.5,.63,tileRed);
          piece(x+dx,8.54,z,1.7,.62,1.28,stone);
        }
        piece(x,8.94,z,34.6,.59,.97,timber);
        for(let j=0;j<5;j++)piece(x,10+j*.66,z,10-j*1.44,.42,.28,shadow);
        piece(x,5.78,z+s*2,13,.27,4,steel);
      }
      piece(x,15.42,-61,4,1.71,51,shadow);
      piece(x,17.09,-61,5.4,.38,52.75,steel);
      for(let k=-22;k<24;k+=4)piece(x,16.03,-61+k,4.14,.91,.23,stone);
    }
    for(const x of [-378,-243,-78,60,245,430]){
      for(let k=0;k<3;k++){
        const xx=x+k*6;
        piece(xx,.03,16,5.52,1.36,9.4,timber);piece(xx,1.39,16,5.67,.19,9.6,steel);
        for(const z of [12,20])piece(xx,0,z,5.7,1.45,.26,steel);
      }
      for(let j=0;j<8;j++)tree(x+j*6,35+Math.sin(j*2)*4);
    }
  }
}
