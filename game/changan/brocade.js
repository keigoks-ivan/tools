import * as T from 'three';
import { paint, random } from './environment.js';

// Original pattern based on early Tang paired birds and floral roundels.
export function silkPattern(blue=false){
  const rng=random(705);
  const texture=paint(768,768,c=>{
    const base=blue?'#184657':'#7d271e',edge=blue?'#90b7a0':'#e5a451';
    const gold='#edc381',pink='#cf693f',petrol='#346362',green='#718556';
    c.fillStyle=base;c.fillRect(0,0,768,768);
    c.lineJoin=c.lineCap='round';
    function dot(x,y,r,color){
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill();
    }
    function leaf(x,y,r,a,col){
      c.save();c.translate(x,y);c.rotate(a);c.fillStyle=col;
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-r*.38,-r*.4,-r*.34,-r*.75,0,-r);
      c.bezierCurveTo(r*.25,-r*.67,r*.52,-r*.45,0,0);c.fill();
      c.strokeStyle=gold;c.lineWidth=2;c.stroke();c.restore();
    }
    function flower(x,y,size){
      c.save();c.translate(x,y);c.scale(size,size);
      for(let j=0;j<8;j++){
        leaf(0,-8,37,0,j%2?pink:petrol);c.rotate(Math.PI/4);
      }
      dot(0,0,12,gold);dot(0,0,7,base);c.restore();
    }
    for(const x of [0,768])for(const y of [0,768])flower(x,y,2.28);
    c.save();c.translate(384,384);
    for(const radius of [295,301,341,346]){
      c.strokeStyle=edge;c.lineWidth=3;c.beginPath();c.arc(0,0,radius,0,7);c.stroke();
    }
    for(let i=0;i<64;i++){
      dot(0,321,10.6,gold);dot(0,321,6,edge);
      if(i%4===0)flower(0,347,.63);
      c.rotate(Math.PI/32);
    }
    c.lineWidth=6;c.strokeStyle=gold;c.beginPath();c.moveTo(0,213);c.lineTo(0,-138);c.stroke();
    flower(0,-138,1.67);flower(0,212,1.44);
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      for(let i=0;i<3;i++)leaf(0,90*i-1,80,.38+i*.347,green);
      c.fillStyle=edge;c.strokeStyle=gold;c.lineWidth=5;
      c.beginPath();c.moveTo(55,-83);c.lineTo(89,-98);
      c.bezierCurveTo(120,-168,170,-80,137,-44);
      c.bezierCurveTo(209,-14,218,19,237,132);
      c.bezierCurveTo(205,93,64,120,104,-30);c.quadraticCurveTo(126,-94,55,-83);
      c.fill();c.stroke();dot(114,-95,8,base);
      for(let j=0;j<4;j++)leaf(130,3+13*j,118-16*j,1.93+j*.237,j%2?petrol:base);
      for(let j=0;j<3;j++)leaf(163+16*j,77,107-j*16,3.4-j*.23,j%2?pink:petrol);
      leaf(132,-111,73,.74,pink);leaf(122,-112,50,.28,green);
      c.restore();
    }
    c.restore();
    for(let i=0;i<768;i+=2){
      c.fillStyle=i%4?'#fff2c41e':'#1c080e2b';
      c.fillRect(0,i,768,1);c.fillRect(i,0,1,768);
    }
    for(let j=0;j<6100;j++){
      c.fillStyle=j%3?'#210f0a18':'#eeddbc28';c.fillRect(765*rng(),768*rng(),rng()*8,1.4);
    }
  });
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=8;
  return new T.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.00017,side:T.DoubleSide,roughness:.71});
}

// The hanging lengths sit behind the stall counter, outside the walking lane.
export function displaySilk(scene,wind,hangings){
  const material=[silkPattern(),silkPattern(true)];
  for(const m of material){
    m.map.repeat.set(2,5);
    m.onBeforeCompile=shader=>{
      shader.uniforms.loomTime=wind;
      shader.vertexShader='uniform float loomTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed.z+=(1.-uv.y)*.061*sin(loomTime*1.93+uv.x*2.8-uv.y*3.+modelMatrix[3].x);
      `);
    };
  }
  for(const [x,z,angle,dye] of hangings){
    const shape=new T.PlaneGeometry(.86,2.18,24,12),p=shape.attributes.position,col=[];
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),wave=Math.sin(32*u+.44*v)+.5*Math.cos(16*u+.71*v);
      p.setZ(i,.044*wave);p.setY(i,v+.026*wave*(1-v));
      const tone=.82+.14*wave-.19*v;
      col.push(tone,tone,tone);
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(col,3));shape.computeVertexNormals();
    const m=material[dye];m.vertexColors=true;
    const panel=new T.Mesh(shape,m);panel.position.set(x,1.836,z);panel.rotation.y=angle;
    panel.receiveShadow=panel.castShadow=true;scene.add(panel);
  }
}
