// 機體把畫面切到當地門架的俯視鏡頭，場景仍是街道上的實體貨架與開關站。
import * as THREE from 'three';
import { boardFor, boardAction, boardCleared, liveCells, occupier, yardHint } from './sortie-operations.mjs';

const steel=0x536979, shell=0x1c3241, edge=0xd1dce2, amber=0xf0a845, ice=0x6cffff;
const clamp=THREE.MathUtils.clamp;

export function engineering({site,world,camera,data,change,next,audio,touch}) {
  const yard=data.id==='yard',b=boardFor(data.id,data.level),n=b.n;
  for(const move of data.moves)boardAction(b,move);
  const x=yard?65:306,z=yard?-42:-167;
  const span=27, cell=span/n;
  const h=world.support(x,z,span*.55,1e4)+(yard?1.6:22);
  const origin=site.group(x,h,z);
  const coord=i=>(i-(n-1)*.5)*cell;
  site.batch(origin,(box,lamp,cyl)=>{
    box(0,-1.36,0,span+3.4,2.3,span+3.4,shell);
    if(!yard){
      // 臨時電站架在高處，讓控制台和公園樹冠分開。
      for(const s of [-1,1])for(const k of [-1,1]){
        box(s*13,-12.1,k*13,1.2,22,1.2,steel);
        box(s*13,-11,k*7.4,1.31,19,.5,shell,0,0,k*.6);
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<n;j++) {
      box(coord(i),-.15,coord(j),cell-.12,.23,cell-.12,(i+j)%2?0x425569:0x3b4d5e);
      if(yard)for(const a of [-1,1])box(coord(i),0,coord(j)+a*cell*.29,cell-.13,.09,.11,steel);
    }
    for(const s of [-1,1]){
      box(0,.23,s*14.15,29,.92,.87,steel);
      box(s*14.15,.37,0,.85,.98,29,shell);
      for(let j=0;j<24;j++){
        const q=j*1.18-13.55;
        box(q,.71,s*14.15,.64,.06,.72,j%2?amber:shell,0,.25);
        box(s*14.15,.89,q,.59,.06,.74,j%2?amber:shell,0,.29);
      }
      for(const k of [-1,1]){
        cyl(s*14.14,1,k*14.14,.71,3.26,steel);
        cyl(s*14.14,2.72,k*14.14,.42,.13,ice,0,'lamp');
      }
    }
    // 外圍保留門架軌梁或變壓器，盤上的狀態留得出空間讓手機玩家判讀。
    for(const s of [-1,1]){
      if(yard){
        box(s*15.42,.21,0,.48,.98,28.4,steel);
        for(const k of [-1,1]){
          box(14.95*s,1.01,k*9.3,1.6,.45,6,amber);
          for(let i=0;i<5;i++)box(15*s,1.3,k*(7+i*1.11),1.3,.18,.47,shell,0,.21);
        }
      }else{
        box(16.47*s,-.31,0,3.75,.62,22.8,shell);
        for(const k of [-1,1]){
          box(s*16.57,.93,k*6.6,2.78,1.8,7.28,steel);
          box(s*16.57,1.89,k*6.6,2.42,.21,6.88,shell);
          for(let i=0;i<8;i++)box(s*16.57,2.16,k*(3.8+i*.79),2.3,.39,.27,steel);
          for(let i=0;i<3;i++){
            cyl(s*(15.62+i),2.62,k*10.96,.38,1.14,shell);
            cyl(s*(15.62+i),3.23,k*10.96,.24,.13,amber);
          }
          for(let i=0;i<6;i++)box(s*16.57,1.12,k*(.44+i*.48),.34,.24,.7,i%2?edge:amber,0,s*k*.25);
        }
      }
    }
    if(yard){
      box(15.6,1.1,coord(2),4,.3,cell-.08,0x186850);
      for(let j=0;j<3;j++)for(const s of [-1,1])lamp(14.26+j*1.22,1.29,coord(2)+s*.45,.28,.05,1.33,0x4affbb,-.8*s);
    }else{
      lamp(-14.54,1,coord(0),1.4,.14,2.4,ice);
      lamp(coord(0),.04,coord(0),cell,.08,cell,ice);
    }
  });
  const cursor=site.group(0,0,0,origin),cargo=[];
  site.batch(cursor,(_,lamp)=>{
    for(const s of [-1,1])for(const k of [-1,1]){
      lamp(s*cell*.365,2.78,k*cell*.454,.31*cell,.04,.28,ice);
      lamp(s*cell*.454,2.78,k*cell*.365,.28,.04,.31*cell,ice);
    }
  });
  const pointers=[];
  if(yard){
    for(const s of [-1,1]){
      const trolley=site.group(0,0,0,origin);
      site.batch(trolley,(box,lamp)=>{
        box(0,1.8,0,1.62,1.48,3.46,steel);
        box(0,2.53,0,1.42,.19,2.44,amber);
        for(const k of [-1,1])lamp(0,2.68,k*1.43,1.45,.21,.41,ice);
        for(let i=0;i<4;i++)box(0,2.67,(i-1.5)*.49,.96,.08,.19,shell,0,-.22);
      });
      trolley.position.x=s*14.65;
      pointers.push(trolley);
    }
  }else{
    for(let i=0;i<n;i++){
      const relay=site.group(16.47,2.35,(i-(n-1)*.5)*1.63,origin);
      site.batch(relay,(_,lamp)=>lamp(0,.5,0,2.13,.33,.86,ice));
      pointers.push(relay);
    }
  }
  let live,lines,contacts;
  if(yard){
    const colors=[0x617a91,0x247774,0xa25d39,0x637680];
    for(const [i,t] of b.pieces.entries()){
      const g=site.group(0,0,0,origin);
      const w=cell*t.n-.57,d=cell-.49;
      g.rotation.y=t.dz?-Math.PI/2:0;
      site.batch(g,(box,lamp)=>{
        box(0,.87,0,w,1.72,d,i?colors[i%4]:0xf2bc4d);
        if(!i) {
          box(.71,1.77,0,w*.6,.15,d*.74,edge);
          box(.61,1.91,0,2.47,.1,.68,0xcb3e27);
          box(.61,1.91,0,.69,.1,2.48,0xcb3e27);
          box(w*.39,1.81,0,.77,.14,d*.82,shell);
          for(const k of [-1,1])lamp(w*.48,1.87,k*1.05,.21,.09,.85,ice);
        }else{
          for(let j=-w*.4;j<w*.4;j+=.67)box(j,1.77,0,.15,.13,d*.88,shell);
          box(0,1.84,0,w*.72,.07,.25,edge);
          for(const s of [-1,1])for(const k of [-1,1]){
            lamp(s*w*.34,1.92,k*.28,.18,.05,1.02,0xe4ecf1,-.81*s*k);
            box(s*(w*.5-.29),1.78,k*(d*.5-.27),.38,.14,.39,amber);
          }
        }
      });
      cargo.push(g);
    }
  }else{
    // 每個接點一個實例，每條銅排一個實例。轉動時只重算當前電路，無逐格材質。
    const geometry=new THREE.BoxGeometry(),material=new THREE.MeshBasicMaterial();
    lines=new THREE.InstancedMesh(geometry,material,n*n*4);
    contacts=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,12),material,n*n);
    origin.add(lines,contacts);
    site.batch(origin,(box,lamp,cyl)=>{
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        box(coord(i),.24,coord(j),cell*.92,.59,cell*.92,shell);
        for(const s of [-1,1])for(const k of [-1,1])
          cyl(coord(i)+s*cell*.365,.57,coord(j)+k*cell*.365,.09,.12,steel);
      }
    });
  }
  let cx=0,cz=yard?2:0,selected=-1,held='',pulse=0,repeat=0,last=false;
  let status='',notice=0;
  function feedback(line,yes=false) {
    status=line;notice=yes?4.5:1.8;audio.ui(yes?'confirm':'click');
  }
  function redraw(){
    if(yard)return;
    live=liveCells(b.mask,n);
    pointers.forEach((relay,i)=>relay.visible=i*n<live.size);
    const q=new THREE.Object3D(),tint=new THREE.Color();
    let c=0;
    for(const [i,mask] of b.mask.entries()){
      const u=coord(i%n),v=coord(Math.floor(i/n)),on=live.has(i);
      q.position.set(u,.89,v);q.scale.set(cell*.121,.33,cell*.121);q.rotation.y=0;q.updateMatrix();
      contacts.setMatrixAt(i,q.matrix);
      contacts.setColorAt(i,tint.setHex(i===0?0xffcf51:on?0x96fff0:0xc48d5e));
      for(let k=0;k<4;k++)if(mask&(1<<k)){
        const a=k*Math.PI/2;
        q.rotation.y=-a;
        q.position.set(u+Math.sin(a)*cell*.25,.71,v-Math.cos(a)*cell*.25);
        q.scale.set(cell*.08,.14,cell*.5);q.updateMatrix();
        lines.setMatrixAt(c,q.matrix);lines.setColorAt(c++,tint.setHex(on?0x4affd7:0xb27a49));
      }
    }
    lines.count=c;
    for(const m of [lines,contacts]){
      m.instanceColor.needsUpdate=m.instanceMatrix.needsUpdate=true;
      m.computeBoundingSphere();
    }
  }
  redraw();
  function move(token){
    if(!boardAction(b,token)){feedback(yard?'這一側被擋住了，先挪動旁邊的貨物。':'十字接頭的方向固定。');return false;}
    if(data.moves.at(-1)===-token)data.moves.pop();else data.moves.push(token);
    notice=0;audio.ui('hover');redraw();
    if(boardCleared(b)){next();return true;}
    change();return true;
  }
  function hint() {
    selected=-1;
    if(yard){
      const step=yardHint(b.pieces);
      if(!step)return;
      const t=b.pieces[step.index];
      cx=t.x;cz=t.z;
      const dir=t.dx?(step.step>0?'右':'左'):(step.step>0?'下':'上');
      feedback('先吊起框內這件，往'+dir+'移動 '+step.n+' 格。',true);
    }else{
      const i=b.order.find(k=>b.mask[k]!==b.solution[k]);
      if(i===undefined)return;
      cx=i%n;cz=Math.floor(i/n);
      let value=b.mask[i],steps=0;
      while(value!==b.solution[i]&&steps<4){value=(value<<1&15)|(value>>3);steps++;}
      feedback('將框內的接點順時針轉 '+steps+' 次。',true);
    }
  }
  function pointAt(u,v){
    // 透視相機直接反投影到貨櫃頂面或端子盤，不依賴解析度或固定像素格。
    const origin=camera.position;
    const ray=new THREE.Vector3(u,v,.5).unproject(camera).sub(origin);
    if(ray.y>=0)return false;
    const d=(h+(yard?1.86:.84)-origin.y)/ray.y;
    const i=Math.floor((origin.x+ray.x*d-x+span*.5)/cell);
    const j=Math.floor((origin.z+ray.z*d-z+span*.5)/cell);
    if(i<0||j<0||i>=n||j>=n)return false;
    if(!yard){cx=i;cz=j;move(j*n+i+1);return true;}
    const index=occupier(b.pieces,i,j);
    if(index>=0){
      cx=i;cz=j;notice=0;selected=index===selected?-1:index;
      audio.ui('confirm');
    }else if(selected<0)feedback('先點要移動的貨物。');
    else {
      const t=b.pieces[selected];
      if((t.dx&&j!==t.z)||(t.dz&&i!==t.x))feedback('點箭頭同一列上的空格。');
      else {
        const delta=t.dx?i-t.x:j-t.z;
        const step=Math.sign(delta),count=Math.abs(delta)-(step>0?t.n-1:0);
        for(let k=0;k<count;k++){
          if(!move((selected+1)*step))break;
          cx+=t.dx*step;cz+=t.dz*step;
          if(boardCleared(b))break;
        }
      }
    }
    return true;
  }
  function update(dt,inp){
    pulse+=dt;notice-=dt;
    const tap=(inp.fire&&!last)||inp.cannon;
    last=inp.fire;
    if(inp.point)pointAt(...inp.point);
    else if(inp.hardLock)hint();
    else if(inp.shield){
      selected=-1;
      if(data.moves.length){
        boardAction(b,-data.moves.pop());redraw();change();
        feedback('已復原上一步');
      }else feedback('尚未移動');
    }else if(tap){
      if(!yard)move(cz*n+cx+1);
      else if(selected>=0){selected=-1;audio.ui('confirm');notice=0;}
      else {
        selected=occupier(b.pieces,cx,cz);
        if(selected<0)feedback('先把游標移到貨物上。');
        else {audio.ui('confirm');notice=0;}
      }
    }else{
      const x=Math.abs(inp.mx)>.39&&Math.abs(inp.mx)>=Math.abs(inp.my)?Math.sign(inp.mx):0;
      const z=!x&&Math.abs(inp.my)>.39?-Math.sign(inp.my):0;
      const code=x+' '+z;
      repeat-=dt;
      if((x||z)&&(held!==code||repeat<=0)){
        repeat=held===code?.19:.34;
        if(selected<0){
          cx=clamp(cx+x,0,n-1);cz=clamp(cz+z,0,n-1);notice=0;
        }else{
          const t=b.pieces[selected],direction=t.dx*x+t.dz*z;
          if(!direction)feedback(t.dx?'沿箭頭左右移動':'沿箭頭上下移動');
          else if(move((selected+1)*direction)){cx+=x;cz+=z;}
        }
      }
      held=code;
    }
    cursor.position.set(coord(cx),.08*Math.sin(pulse*6),coord(cz));
    if(yard)for(const g of pointers){
      g.position.z=coord(cz);
      g.visible=g.position.x<0||cz!==2;
    }
    if(yard)for(const [i,t]of b.pieces.entries()){
      const g=cargo[i],a=pulse===dt?1:1-Math.exp(-dt*18);
      g.position.x+=(coord(t.x+t.dx*(t.n-1)*.5)-g.position.x)*a;
      g.position.z+=(coord(t.z+t.dz*(t.n-1)*.5)-g.position.z)*a;
      g.position.y+=((i===selected?.61:0)-g.position.y)*a;
    }
  }
  update(.001,{});
  function view(){
    const area=Math.min(globalThis.innerHeight<520?.65:.74,camera.aspect*.83);
    camera.position.set(x,h+span/(2*Math.tan(camera.fov*Math.PI/360)*area)+1.7,z+.5);
    camera.lookAt(x,h,z);
    camera.updateMatrixWorld();
  }
  function panel(){
    const key=touch?'搖桿':'WASD',select=touch?'操作':'E',hint=touch?'提示':'Tab 提示',undo=touch?'復原':'F 復原';
    const title=yard?'把黃色救護車移到右側綠色出口':'從左上黃點接通全部端子　'+live.size+' / '+n*n;
    const action=yard?(selected<0?select+' 吊起':select+' 放下'):select+' 旋轉';
    const help=touch?(yard?'點貨物，再點箭頭方向的空格':'點接頭旋轉')+'　或用搖桿與操作鍵':key+' 移動　'+action+'　'+undo+'　'+hint;
    return [notice>0?status:title,help];
  }
  return {view,update,panel,board:b,get cursor(){return [cx,cz,selected];},dispose(){lines?.material.dispose();}};
}
