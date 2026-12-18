// Fights a battle by itself, for the tests, the survey and runs in the real scenes.
const YAN=1;
// A plain player: walks to the marker, mixes light and heavy, steps aside now and then.
export function pilot(w,rand,{dodge=.07}={}){
  let n=0,count=0,plan=2,stuck=0,way=-1,lx=0,lz=0;
  return ()=>{
    const h=w.hero,s=w.script,i={x:0,z:0},m=s.mark;let d=0;n++;
    const danger=w.officers.some(o=>o.alive&&!o.gone&&o.side===YAN&&o.move?.hard&&(o.state==='tell'||o.state==='attack'&&!o.struck)&&Math.hypot(o.x-h.x,o.z-h.z)<o.move.reach+1);
    let near=null,nd=1e9;for(const u of w.units)if(u.alive&&u.side===YAN&&!u.wary){const q=Math.hypot(u.x-h.x,u.z-h.z);if(q<nd){nd=q;near=u}}
    const P=s.part||{};let tip=s.tip;
    // A general of ours in trouble comes first; the one who must not fall, before anyone.
    if(!P.sneak&&!P.talk&&!w.peace){let g=null,gk=1;for(const o of w.officers)if(o.general&&o.alive&&!o.routed&&!o.gone){const k=o.hp/o.max-(o.chief?.25:0);if(k<(o.chief?.55:.35)&&k<gk&&Math.hypot(o.x-h.x,o.z-h.z)>6){gk=k;g=o}}if(g)tip={x:g.x,z:g.z,r:5}}
    let t=tip||m||near;
    // With people to bring home, stay with them and fight what is close to them.
    const folk=s.part?.id&&!w.peace&&w.units.filter(u=>u.alive&&u.path&&!u.arrived&&!u.wait);
    if(!tip&&folk?.length&&/out|escort|back|storm/.test(s.phase)){let fx=0,fz=0;for(const u of folk){fx+=u.x/folk.length;fz+=u.z/folk.length}let e=null,ed=15;for(const u of w.units)if(u.alive&&u.side===YAN){const q=Math.hypot(u.x-fx,u.z-fz);if(q<ed){ed=q;e=u}}t=e||{x:fx,z:fz}}
    if(t){const x=t.x-h.x,z=t.z-h.z;d=Math.hypot(x,z);const stop=tip?tip.r:P.ride?1.4:h.art.far&&(t.named||t.alive)?7:t.r?t.r+1.6:2;if(d>stop){i.x=x/d;i.z=z/d}}
    // Walk round whatever is in the way.
    if(n%30===0){if((i.x||i.z)&&h.state==='run'&&Math.hypot(h.x-lx,h.z-lz)<.8){stuck=40;way=-way}lx=h.x;lz=h.z}
    if(stuck>0){stuck--;[i.x,i.z]=[-i.z*way,i.x*way]}
    if(w.peace)return i;
    // Waiting in hiding: not a sound.
    if((P.sneak||P.talk||P.flank)&&tip)return i;
    if(P.ride){
      if(!h.mounted){if(h.state==='idle'||h.state==='run')i.rideNow=true;return i}
      if(h.gauge>=100&&!P.herd&&rand()<.02)i.specialNow=true;
      else if(n%10===0&&(nd<4.4||m?.named&&d<4.6))i.attackNow=true;
      return i;
    }
    if(danger&&rand()<dodge&&!h.mounted){i.dodgeNow=true;i.x*=-1;i.z*=-1}
    else if(d>24&&!h.mounted&&h.state==='run'&&!/ships|out|escort|back|storm/.test(s.phase))i.rideNow=true;
    else if(d<7&&h.mounted&&m)i.heavyNow=true;
    else if(h.gauge>=100||h.gauge>=50&&w.chasers>12)i.specialNow=true;
    // An archer does not move when she shoots: now and then she has to walk on.
    else if(h.art.far&&m&&!m.named&&d>7.5&&n%480>300);
    else if(n%9===0&&!(h.mounted&&d>10&&!(w.script.part?.hold&&nd<4.4))&&!(d>16&&(w.chasers<6||nd>4))){if(count>=plan){i.heavyNow=true;count=0;plan=Math.floor(rand()*6)}else{i.attackNow=true;count++}}
    return i;
  };
}
