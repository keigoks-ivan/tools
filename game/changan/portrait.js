import * as T from 'three';

// Calibrated to the eyes in each 1536 × 1024 portrait. The reference camera
// projects the costume and face onto the same surface, in metres.
function bust(texture,profile){
  const g=new T.PlaneGeometry(1,1,192,128),v=g.attributes.position,uv=g.attributes.uv;
  const cx=profile?581:728,cy=profile?548:361,unit=profile?.000326:.00049;
  const joints=[],weights=[];
  const falloff=(x,y)=>Math.exp(-x*x-y*y);
  for(let i=0;i<v.count;i++){
    const u=uv.getX(i)*1536,w=(1-uv.getY(i))*1024;
    const x=(u-cx)*unit,y=(cy-w)*unit;
    const neck=T.MathUtils.smoothstep(y,-.134,-.066);
    const skullX=profile?.023:0;
    const radius=((x-skullX)/.106)**2+((y-.008)/.153)**2;
    const skull=.105*Math.sqrt(Math.max(0,1-radius))-.104;
    const jaw=.018*falloff((x+.007)/.062,(y+.086)/.043);
    const noseX=profile?-.032:-.003;
    const nose=.025*falloff((x-noseX)/.016,(y+.034)/.023)+
      .013*falloff((x-noseX)/.011,(y+.012)/.035);
    const eyes=-.008*falloff((Math.abs(x+.007)-.031)/.019,y/.011);
    const cloth=-.035-.085*Math.min(1,(x/.29)**2);
    const tie=T.MathUtils.smoothstep(x,.096,.154)*(1-T.MathUtils.smoothstep(-y,.072,.096));
    const z=T.MathUtils.lerp(cloth,skull+jaw+nose+eyes,neck)-.026*tie;
    v.setXYZ(i,x*(1-z),y*(1-z),z);
    const tip=T.MathUtils.smoothstep(x,.155,.27)*tie;
    joints.push(0,1,2,3);
    weights.push((1-neck)*(1-tie),neck*(1-tie),tie-tip,tip);
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.computeVertexNormals();
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map:texture,alphaTest:.42});
  const mesh=new T.SkinnedMesh(g,mat);
  const spine=new T.Bone(),head=new T.Bone(),knot=new T.Bone(),tail=new T.Bone();
  mesh.add(spine);spine.add(head);head.add(knot);knot.add(tail);
  head.position.set(0,-.112,-.06);knot.position.set(.087,.142,-.028);tail.position.set(.087,-.024,0);
  mesh.updateMatrixWorld(true);mesh.bind(new T.Skeleton([spine,head,knot,tail]));
  mesh.frustumCulled=false;
  function pose(t,k){
    const breath=Math.sin(1.85*t-.5);
    spine.position.y=.0018*breath;
    spine.rotation.x=.008*breath;
    head.rotation.y=profile?.047-.08*k:.064-.126*T.MathUtils.smoothstep(k,.14,.62);
    head.rotation.x=profile?-.032+.088*k:.015*breath+.046*T.MathUtils.smoothstep(k,.7,1);
    head.rotation.z=.012*Math.sin(2.1*t);
    knot.rotation.z=.065*Math.sin(3.8*t)+.026*Math.sin(6.2*t);
    tail.rotation.z=.1*Math.sin(3.8*t-1.3);
    tail.rotation.y=.15*Math.cos(2.2*t);
    mat.color.setScalar(.93+.055*Math.sin(1.44*t));
  }
  return {mesh,pose};
}

export async function portraits(){
  const load=new T.TextureLoader();
  const [street,ledger]=await Promise.all([
    load.loadAsync('./assets/shen-street.webp'),
    load.loadAsync('./assets/shen-ledger.webp')
  ]);
  const views=[bust(street,false),bust(ledger,true)];
  const centre=new T.Vector3(),eye=new T.Vector3();
  return (scene,camera,p,t,profile)=>{
    const {mesh,pose}=views[Number(profile)];
    const time=t-(profile?32.36:24.7);
    const k=T.MathUtils.smoothstep(time,0,profile?1.84:4.5);
    pose(time,k);
    mesh.position.set(profile?-7.78:p.x,1.61,profile?24.64:p.z);
    mesh.rotation.y=profile?-1.17:.28;
    scene.add(mesh);
    const wide=T.MathUtils.smoothstep(camera.aspect,.55,1.55);
    const range=profile?1.02-.085*k:1.09-.143*k;
    eye.set(profile?-.032+.05*k:.064-.13*k,.01-.012*k,range);
    centre.set(profile?-.023-.019*wide:-.063*wide,profile?-.012:-.038,0);
    camera.position.copy(mesh.localToWorld(eye));
    camera.lookAt(mesh.localToWorld(centre));
    camera.fov=profile?16.3-1.1*wide:26.5;
    camera.updateProjectionMatrix();
    return mesh;
  };
}
