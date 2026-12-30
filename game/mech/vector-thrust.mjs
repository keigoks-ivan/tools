import * as THREE from 'three';

const { clamp, damp, smoothstep } = THREE.MathUtils;
// Deploy around the back hinges. Positive steering folds the inside wing
// and opens the opposite nozzle. Deceleration flares both vanes as brakes.
export function updateThrust(motion, st, dt, yawRate, speed) {
  const m = motion.m, light = m.airframe === '白隼', heavy = m.airframe === '斑鳩';
  const drive = Math.max(m.pose.air, m.pose.boost), travel = smoothstep(speed, 8, 65);
  const brake = Math.max(motion.braking, motion.touchdown, motion.airBrake);
  const steer = clamp(.36*yawRate + .65*motion.corner + motion.sPrev*.018, -1, 1);
  motion.vector = damp(motion.vector || 0, steer * drive, light ? 15 : heavy ? 7 : 11, dt);
  // Pull back on fast passes only. Both chase cameras still raycast the entire boom.
  const pull = smoothstep(speed, 17, 57) * drive;
  m.chasePull = damp(m.chasePull || 0, pull, pull > (m.chasePull || 0) ? 5 : 3.4, dt);
  if (m.wings) {
    const open = Math.max(drive, .78*brake, .38*m.thrust);
    motion.wingO = damp(motion.wingO || 0, open, light ? 10 : heavy ? 4.5 : 7, dt);
    const sweep = motion.wingO * (.44 + .34*motion.flight + .07*travel) * (light ? .70 : heavy ? .81 : 1);
    const rate = light ? 18 : heavy ? 9 : 13;
    for (const w of m.wings) {
      const turn = w.sx * motion.vector, rot = w.g.rotation, d = (w.hang ? -.62 : 1) * (w.soft || 1);   // hang＝往下垂的折翼，張開方向相反
      rot.z = damp(rot.z, -w.sx * d * (sweep - .23*turn - .17*brake), rate, dt);
      rot.y = damp(rot.y, -w.sx * (.26*motion.wingO + .16*turn + .22*brake), rate, dt);
      rot.x = damp(rot.x, (.14 - .27*travel)*motion.wingO + .29*turn + .42*brake, rate, dt);
    }
  }

  m.thrust = damp(m.thrust, st.thrust || 0, 14, dt);
  const power = m.thrust * (1 + travel*.46 + motion.flight*.24);
  // 可變噴嘴：整組跟著推力方向轉，推力大時花瓣張開
  if (m.gimbals) for (const { g, sx, rest } of m.gimbals) {
    const steerK = sx*motion.vector, r = g.rotation;
    r.x = damp(r.x, rest + .30*travel - .42*brake - .34*(1-travel)*motion.flight - .12*steerK, 13, dt);
    r.z = damp(r.z, -.34*motion.vector + sx*.10*drive, 13, dt);
    const open = damp(g.scale.x, .90 + .16*Math.min(1, m.thrust) - .05*Math.sin(motion.t*31)*m.thrust*.3, 12, dt);
    g.scale.set(open, 1 + .08*Math.min(1, m.thrust), open);
  }
  for (let i=0; i<m.flames.length; i++) {
    const f = m.flames[i], nz = m.nozzles[i], g = f.g;
    const diff = (nz.sx || Math.sign(nz.pos[0]))*motion.vector;
    const t = motion.t + i * .19;
    const len = f.len * power * (1 - .28*diff + .05*Math.sin(t*24) + .03*Math.sin(t*41));
    g.visible = len > .05 && !m.firstPerson;
    g.scale.y = Math.max(.01, len);
    if (!g.visible) continue;
    // Only vector the main pair. Leg outlets already follow the ankle motion.
    if (nz.bone === m.bones.back) {
      const tilt = .24*travel - .28*brake - .22*(1 - travel)*motion.flight;
      g.rotation.x = nz.rot[0] + tilt - .09*diff;
      g.rotation.z = nz.rot[2] - .24*motion.vector;
    }
  }
}

// Tip locations in the local frames of the three fairings in chassis-art.mjs.
const tips = {
  蒼焰: [5.28, 4.36, -4.02, .10, .66, 1.35],
  白隼: [5.62, 2.51, -4.87, .06, 1.21, .83],
  斑鳩: [2.66, 3.97, -2.46, 1.39, .52, .10],
};
const mist = [.17, .185, .20];
const rows = 20, interval = 1/30, tip = new THREE.Vector3();
let vapor;
function material() {
  return vapor ||= new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: `
      attribute vec3 along;
      varying vec3 tint;
      varying vec2 flow;
      void main() {
        vec4 p = viewMatrix * vec4(position, 1.);
        vec3 d = mat3(viewMatrix) * along;
        vec3 side = cross(p.xyz, d);
        float f = smoothstep(5., 13., -p.z) * (1. - smoothstep(130., 270., -p.z));
        float width = (.32 + .33*uv.y) * min(1., length(d)*2.);
        p.xyz += side * inversesqrt(max(.00001,dot(side,side))) * width * uv.x;
        tint = color*f;
        flow = uv;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 flow;
      void main() {
        float u = abs(flow.x), tail = 1. - flow.y;
        float core = 1. - smoothstep(.0, .23, u);
        float mist = (1.-u)*(1.-u);
        gl_FragColor = vec4(tint * (.60*mist + 1.45*core*tail), tail*tail);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Both trails share one strip batch. Store past positions in world space so
// the plume describes the turn instead of revolving with the wing.
class WingWake {
  constructor(m) {
    const geo = new THREE.BufferGeometry(), uv = [], indices = [];
    const attribute = name => {
      const a = new THREE.BufferAttribute(new Float32Array(4*rows*3),3).setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name,a);
      return a;
    };
    this.pos = attribute('position'); this.dir = attribute('along'); this.color = attribute('color');
    for (let i=0;i<2*rows;i++) {
      const base = i*2, t = (i%rows)/(rows-1);
      uv.push(-1,t,1,t);
      if (i%rows) indices.push(base-2,base-1,base,base,base-1,base+1);
    }
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    this.mesh = new THREE.Mesh(geo,material());
    this.mesh.frustumCulled = false; this.mesh.userData.noAO = true;
    this.mesh.name = 'Wing wake';
    this.mesh.visible = false;
    m.root.add(this.mesh);
    m.root.addEventListener('removed',()=>{ this.mesh.visible=false; geo.dispose(); });
    this.elapsed = 0;
    this.energy = 0;
  }

  update(m, power, dt, flight = 0) {
    this.mist = damp(this.mist || 0, flight ? 1 : 0, 6, dt);   // 飛行時尾跡變成翼尖凝結的白霧
    const cfg = tips[m.airframe], mesh = this.mesh;
    const reset = !mesh.visible || cfg !== this.cfg || dt > .1;
    this.cfg = cfg;
    this.energy = reset ? power : damp(this.energy,power,9,dt);
    mesh.visible = this.energy > .018;
    if (!mesh.visible) return;
    this.elapsed = reset ? 0 : this.elapsed + dt;
    const advance = this.elapsed >= interval;
    if (advance) this.elapsed %= interval;
    const p = this.pos.array, d = this.dir.array, c = this.color.array;
    for (let i=0;i<2;i++) {
      const wing = m.wings[i], start=i*rows*6, end=start+rows*6;
      tip.set(wing.sx*cfg[0],cfg[1],cfg[2]).applyMatrix4(wing.g.matrixWorld);
      const jump = reset || Math.hypot(p[start]-tip.x,p[start+1]-tip.y,p[start+2]-tip.z)>18;
      if (advance && !jump) p.copyWithin(start+6,start,end-6);
      for (let j=start;j<(jump ? end : start+6);j+=3) {
        p[j]=tip.x; p[j+1]=tip.y; p[j+2]=tip.z;
      }
      for (let j=start;j<end;j+=6) {
        const a=Math.max(start,j-6), b=Math.min(end-6,j+6);
        for (let k=0;k<3;k++) {
          d[j+k]=d[j+3+k]=p[a+k]-p[b+k];
          c[j+k]=c[j+3+k]=this.energy*(cfg[k+3]+(mist[k]-cfg[k+3])*this.mist);
        }
      }
    }
    this.pos.needsUpdate=this.dir.needsUpdate=this.color.needsUpdate=true;
  }
}

export function updateWake(m, st, dt) {
  if (m.firstPerson || !m.airframe || !m.wings || st.contactRange > 270) {
    if (m.wake) m.wake.mesh.visible = false;
    return;
  }
  const speed = Math.hypot(st.vel.x, st.vel.z);
  const power = smoothstep(speed, 34, 96) * Math.max(m.thrust, .62*m.pose.boost) * (st.flight ? .8 : 1);
  if (power > .018 && !m.wake) m.wake = new WingWake(m);
  if (m.wake?.mesh.visible || power > .018) m.wake.update(m,power,dt,st.flight);
}
