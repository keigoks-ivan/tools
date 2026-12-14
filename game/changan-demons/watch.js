import * as T from 'three';

// Southern skyline beyond the playable plaza. Keep distant roof planes,
// timber frames and lit windows in the city's existing instance batches.
export function watch(s,portals){
  const {box,rod,glow,lamp,plain,metal,light,rng}=s;
  const beam=0x652c27,roof=0x2d313f,trim=0x9a573c;
  function storey(x,y,z,w,h,d){
    box(x,y+h/2,z,w,h,d,0x625358,plain);
    const bays=Math.floor(w/2);
    for(let i=0;i<bays;i++){
      const u=x+w*((i+.5)/bays-.5);
      box(u,y+h*.56,z-d/2-.05,w/bays*.71,h*.48,.1,rng()<.66?0xe09051:0x5c4142,light);
      box(u,y+h*.56,z-d/2-.14,.11,h*.48,.11,beam,plain);
      box(u,y+h*.65,z-d/2-.16,w/bays,.094,.09,beam,plain);
    }
    const eave=y+h+.38;
    box(x,eave-.32,z,w+1.67,.64,d+1.21,beam,plain);
    for(const end of [-1,1]){
      box(x,eave+.77,z+end*d*.33,w+3,.33,d*.77,roof,plain,0,end*.34);
      box(x,eave-.07,z+end*d*.684,w+3,.18,.19,trim,plain);
      rod([x+end*w*.39,eave+1.64,z],[x+end*w*.53,eave+2.12,z],.19,roof,plain);
    }
    box(x,eave+1.56,z,w+1.15,.25,.36,roof,plain);
  }
  for(const side of [-1,1]){
    for(let row=0;row<3;row++){
      const z=90+row*34;
      for(let i=0;i<8;i++){
        const x=side*(24+19*i+row*6);
        const h=4+row*1.6+rng()*3;
        storey(x,0,z+rng()*8,14+rng()*3,h,7);
        if((row+i)%3===1)storey(x,h+.81,z+3,11,3,6);
      }
    }
    box(side*80,2.1,76,122,4.2,2.6,0xb18975,plain);
    box(side*80,4.29,76,122,.38,3.21,roof,plain);
    storey(side*23,0,76,9,6,7);
    const axis=side*(side>0?63:44);
    box(axis,4,143,15,8,8,0x5d4645,plain);
    for(let i=0;i<5;i++)storey(axis,8+i*4.77,143,14-i*1.78,3.44,7);
    rod([axis,32,143],[axis,36.3,143],.19,trim,plain);
    for(let i=0;i<6;i++)box(axis,32.69+i*.49,143,2-i*.26,.23,2-i*.26,trim,plain);
    for(let i=0;i<9;i++){
      const z=18+i*7.4,x=side*(18.7+rng()*.42);
      rod([x,0,z],[x,4.85,z],.086,beam);
      box(x,4.56,z,1.38,.13,.15,beam);
      box(x,3.16,z,1.05,2.63,.058,0xb2261d,plain);
      box(x,2.07,z,1.07,.074,.083,0xe49952,light);
      box(x,3.42,z,.52,.52,.086,0xffba66,light,0,0,Math.PI/4);
      box(x,3.42,z,.34,.34,.105,0x771d16,plain,0,0,Math.PI/4);
      glow(x,3.4,z-.2,4,0xff631e,.55);
    }
    for(const x of [6.15,18.45,30.75]){
      const u=x*side,z=-31.51;
      rod([u,.1,z],[u,2.77,z],.109,beam);
      rod([u,2.26,z],[u,2.51,z],.263,0xc08642,metal);
      lamp(u,2.87,z,4.55);
      glow(u,2.84,z+.19,10,0xff7825,.53);
    }
  }
  box(0,.24,180,36,.84,12,0x49383a,plain);
  storey(0,0,180,32,10,8);
  storey(0,10.7,180,24,5,7);
  // Each transparent seal lights up independently when its lane is at risk.
  for(const [i,[x,z]] of portals.entries()){
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      uniforms:{time:s.wind,alarm:{value:0}},
      vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q; uniform float time,alarm;
        float stroke(float r,float size){return 1.-smoothstep(.002,.014,abs(r-size));}
        void main(){
          vec2 p=q*vec2(1.18,1.);
          float r=length(p),a=atan(p.y,p.x);
          float band=stroke(r,.78)+.67*stroke(r,.7)+.55*stroke(r,.49);
          float teeth=step(.25,cos(a*48.+time))*step(.71,r)*step(r,.76);
          float star=0.;
          for(int i=0;i<2;i++){
            float t=time*.18+float(i)*.7854;
            vec2 uv=mat2(cos(t),sin(t),-sin(t),cos(t))*p;
            star+=stroke(max(abs(uv.x),abs(uv.y)),.48);
          }
          vec3 glow=mix(vec3(.97,.59,.21),vec3(1.,.09,.015),alarm);
          float strength=.39+.11*sin(time*2.)+alarm*(.32+.15*cos(time*8.));
          float ink=band+.39*teeth+.58*star+.26*exp(-14.*abs(r-.77))+.14*pow(abs(q.x),5.);
          gl_FragColor=vec4(glow,ink*strength);
        }`
    });
    const seal=s.item(new T.PlaneGeometry(8.4,7.1),mat,x,3.59,z-1.33);
    s.ticks.push((t,r)=>{
      mat.uniforms.alarm.value=r.posts?.[i].alert?1:0;
      seal.visible=r.gate!==0;
    });
  }
}
