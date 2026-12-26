// 光照烘焙：把關卡的碰撞盒與燈位（dump-light.py 匯出）算成一份 3D 間接光格點，存成壓縮檔給 light-volume.mjs 讀
//   每格存兩組：燈光（通量 RGB＋主方向）與天空可見度（含天光、日照的多次反彈）
//   用法：node light-bake.mjs 場景.json 輸出.bin '{"min":[..],"size":[..],"n":[nx,ny,nz]}' [執行緒數]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { cpus } from 'node:os';

const ALBEDO = { brick: [.36,.24,.19], plaster: [.50,.46,.42], concrete: [.34,.33,.31], wall: [.40,.38,.35], floor: [.24,.23,.22], tile: [.42,.41,.38], metal: [.25,.26,.27], rust: [.24,.17,.12], corr: [.28,.29,.29], fabric: [.4,.37,.3], street: [.16,.16,.155] };
const LAMP_RANGE = 16, SUN = 2.4;   // SUN＝太陽直射相對整片天空的強度

function scene(file) {
  const D = JSON.parse(readFileSync(file)), B = D.boxes.filter((b) => !b[7] || (b[1]-b[0])*(b[5]-b[4]) > 1), n = B.length;
  const f = new Float64Array(n * 6), ramp = new Int8Array(n), alb = new Float32Array(n * 3);
  B.forEach((b, i) => { f.set([b[0],b[1],b[2],b[6] ? (b[2]+b[3])/2 : b[3],b[4],b[5]], i*6); ramp[i] = b[6]; alb.set(ALBEDO[b[8]] || [.33,.31,.29], i*3); });
  const lamps = [];
  for (const l of D.lights) if (l.i > 0) lamps.push({ p: l.p, c: [(l.c>>16&255)/255,(l.c>>8&255)/255,(l.c&255)/255].map((v) => v ** 2.2 * l.i * .62), d: l.d * 1.35 });
  const near = (p, r) => lamps.some((l) => Math.hypot(l.p[0]-p[0], l.p[1]-p[1], l.p[2]-p[2]) < r);
  for (const [name,x,y,z] of D.fix) if (/fluor/.test(name) && !near([x,y-.12,z], 3)) lamps.push({ p: [x,y-.22,z], c: [13,13.4,13.8], d: 15 });
  for (const L of Object.values(D.lamps)) for (let q = 0; q + 17 < L.p.length; q += 18) {   // 每六個頂點一片發光面
    const v = (k) => [L.p[q+k*3],L.p[q+k*3+1],L.p[q+k*3+2]], a = v(0), b = v(1), c = v(2);
    const e = [0,1,2].map((i) => b[i]-a[i]), g = [0,1,2].map((i) => c[i]-a[i]);
    const area = Math.hypot(e[1]*g[2]-e[2]*g[1], e[2]*g[0]-e[0]*g[2], e[0]*g[1]-e[1]*g[0]);
    if (area < .03) continue;
    const nn = [L.n[q],L.n[q+1],L.n[q+2]], p = [0,1,2].map((i) => (a[i]+c[i])/2 + nn[i]*.16);
    if (near(p, 2.6)) continue;
    const k = Math.min(26, area * 46); lamps.push({ p, c: [2.6*L.c[q]*k/2.6, 2.4*L.c[q+1]*k/2.6, 2*L.c[q+2]*k/2.6], d: 13 });
  }
  const cell = 4, grid = new Map();
  for (let i = 0; i < n; i++) for (let x = Math.floor(f[i*6]/cell); x <= Math.floor(f[i*6+1]/cell); x++) for (let z = Math.floor(f[i*6+4]/cell); z <= Math.floor(f[i*6+5]/cell); z++) { const k = x*65536+z; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); }
  const lgrid = new Map();
  lamps.forEach((l, i) => { for (let x = Math.floor((l.p[0]-l.d)/cell); x <= Math.floor((l.p[0]+l.d)/cell); x++) for (let z = Math.floor((l.p[2]-l.d)/cell); z <= Math.floor((l.p[2]+l.d)/cell); z++) { const k = x*65536+z; let a = lgrid.get(k); if (!a) lgrid.set(k, a = []); a.push(i); } });
  const stamp = new Int32Array(n); let st = 0;
  const H = { t: 0, i: -1, ax: 0, sg: 0 };
  function trace(ox,oy,oz,dx,dy,dz,max,any) {
    st++; let best = max; H.i = -1; H.ax = -1;
    const idx = 1/(dx||1e-12), idy = 1/(dy||1e-12), idz = 1/(dz||1e-12);
    let gx = Math.floor(ox/cell), gz = Math.floor(oz/cell); const sx = dx>0?1:-1, sz = dz>0?1:-1;
    const tdx = Math.abs(cell*idx), tdz = Math.abs(cell*idz); let tx = ((sx>0?(gx+1)*cell:gx*cell)-ox)*idx, tz = ((sz>0?(gz+1)*cell:gz*cell)-oz)*idz, t0 = 0;
    for (let g = 0; g < 200 && t0 <= best; g++) {
      const l = grid.get(gx*65536+gz);
      if (l) for (let q = 0; q < l.length; q++) {
        const i = l[q]; if (stamp[i] === st) continue; stamp[i] = st; const o = i*6;
        let a = (f[o]-ox)*idx, b = (f[o+1]-ox)*idx, lo = 0, hi = best, ax = -1; if (a>b) { const s=a;a=b;b=s; } if (a>lo) { lo=a; ax=0; } if (b<hi) hi=b; if (lo>hi) continue;
        a = (f[o+2]-oy)*idy; b = (f[o+3]-oy)*idy; if (a>b) { const s=a;a=b;b=s; } if (a>lo) { lo=a; ax=1; } if (b<hi) hi=b; if (lo>hi) continue;
        a = (f[o+4]-oz)*idz; b = (f[o+5]-oz)*idz; if (a>b) { const s=a;a=b;b=s; } if (a>lo) { lo=a; ax=2; } if (b<hi) hi=b; if (lo>hi) continue;
        if (ax < 0) continue; best = lo; H.i = i; H.ax = ax; if (any) return true;
      }
      if (tx < tz) { t0 = tx; tx += tdx; gx += sx; } else { t0 = tz; tz += tdz; gz += sz; }
    }
    if (dy < 0) {
      const lv = (y) => { const t = (y-oy)*idy; if (t < 0 || t >= best) return; const x = ox+t*dx, z = oz+t*dz, inside = D.levels.some((l) => x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1&&(y===0||l.y===y)); if ((y===0) === !inside) { best = t; H.i = -2; H.ax = 1; } };
      lv(0); for (const l of D.levels) lv(l.y);
    }
    H.t = best; H.sg = H.ax===0 ? (dx>0?-1:1) : H.ax===1 ? (dy>0?-1:1) : (dz>0?-1:1);
    return H.i !== -1;
  }
  const inside = (x,y,z) => { const l = grid.get(Math.floor(x/cell)*65536+Math.floor(z/cell)); if (l) for (const i of l) { const o=i*6; if (!ramp[i] && x>f[o]&&x<f[o+1]&&y>f[o+2]&&y<f[o+3]&&z>f[o+4]&&z<f[o+5]) return true; } return y < 0 && !D.levels.some((l) => x>l.x0&&x<l.x1&&z>l.z0&&z<l.z1&&y>l.y); };
  return { D, trace, H, alb, lamps, lgrid, cell, inside };
}

if (!isMainThread) {
  const { file, cfg, shared, inShared, pass, z0, z1, rays } = workerData, S = scene(file), { trace, H, alb, lamps, lgrid } = S;
  const [nx,ny,nz] = cfg.n, step = cfg.size.map((s,i) => s/cfg.n[i]), out = new Float32Array(shared), prev = new Float32Array(inShared), sun = S.D.sun;
  // 前一輪的結果當反彈光：取命中點附近的格子
  const sample = (x,y,z) => { const i = Math.floor((x-cfg.min[0])/step[0]), j = Math.floor((y-cfg.min[1])/step[1]), k = Math.floor((z-cfg.min[2])/step[2]); return i<0||j<0||k<0||i>=nx||j>=ny||k>=nz ? -1 : ((k*ny+j)*nx+i)*8; };
  const dirs = []; for (let i = 0; i < rays; i++) { const y = 1-2*(i+.5)/rays, r = Math.sqrt(1-y*y), a = i*2.399963; dirs.push([Math.cos(a)*r,y,Math.sin(a)*r]); }
  const seedRot = (i) => { const s = Math.sin(i*12.9898)*43758.5453; return (s-Math.floor(s))*6.28318; };
  const lit = [0,0,0];
  const lampAt = (x,y,z,nx_,ny_,nz_,acc) => {   // 某一點收到的燈直射；acc 有給就累計方向
    lit[0]=lit[1]=lit[2]=0; const l = lgrid.get(Math.floor(x/S.cell)*65536+Math.floor(z/S.cell)); if (!l) return;
    for (const i of l) { const L = lamps[i]; let dx=L.p[0]-x, dy=L.p[1]-y, dz=L.p[2]-z; const d = Math.hypot(dx,dy,dz); if (d>L.d||d<.02) continue; dx/=d;dy/=d;dz/=d;
      const cos = acc ? 1 : dx*nx_+dy*ny_+dz*nz_; if (cos<=0) continue; if (trace(x,y,z,dx,dy,dz,d-.12,true)) continue;
      const w = 1-(d/L.d)**4, e = cos*w*w/Math.max(.35,d*d); for (let c=0;c<3;c++) lit[c]+=L.c[c]*e;
      if (acc) { const m=(L.c[0]+L.c[1]+L.c[2])/3*e; acc[0]+=dx*m;acc[1]+=dy*m;acc[2]+=dz*m; } } };
  for (let k = z0; k < z1; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const o = ((k*ny+j)*nx+i)*8, x = cfg.min[0]+(i+.5)*step[0], y = cfg.min[1]+(j+.5)*step[1], z = cfg.min[2]+(k+.5)*step[2];
    if (S.inside(x,y,z)) { out[o+7] = 0; continue; } out[o+7] = 1;
    const a = [0,0,0], R = [0,0,0]; lampAt(x,y,z,0,0,0,a); R[0]=lit[0];R[1]=lit[1];R[2]=lit[2];
    let sky = 0; const rot = seedRot(o+pass*7), cr=Math.cos(rot), sr=Math.sin(rot), w = 4*Math.PI/rays;
    for (const q of dirs) { const dx=q[0]*cr-q[2]*sr, dy=q[1], dz=q[0]*sr+q[2]*cr;
      if (!trace(x,y,z,dx,dy,dz,90,false)) { sky += dy>0 ? 1 : .25; continue; }
      const hi = H.i, ax = H.ax, sg = H.sg, t = H.t-.03, hx=x+dx*t, hy=y+dy*t, hz=z+dz*t, n=[0,0,0]; n[ax]=sg;
      const A0 = hi<0 ? .16 : alb[hi*3], A1 = hi<0 ? .16 : alb[hi*3+1], A2 = hi<0 ? .155 : alb[hi*3+2], Am=(A0+A1+A2)/3;
      lampAt(hx,hy,hz,n[0],n[1],n[2],null); let e0=lit[0],e1=lit[1],e2=lit[2],es=0;
      const sc = n[0]*sun[0]+n[1]*sun[1]+n[2]*sun[2]; if (sc>0 && !trace(hx+n[0]*.02,hy+n[1]*.02,hz+n[2]*.02,sun[0],sun[1],sun[2],120,true)) es += sc*SUN/Math.PI;
      if (pass) { const p = sample(hx+n[0]*step[0]*.6, hy+n[1]*step[1]*.6, hz+n[2]*step[2]*.6); if (p>=0 && prev[p+7]) { e0+=prev[p]*.25;e1+=prev[p+1]*.25;e2+=prev[p+2]*.25;es+=prev[p+6]*.8; } else if (p<0) es += .8; }
      e0*=A0/Math.PI*w;e1*=A1/Math.PI*w;e2*=A2/Math.PI*w; R[0]+=e0;R[1]+=e1;R[2]+=e2; const m=(e0+e1+e2)/3; a[0]+=dx*m;a[1]+=dy*m;a[2]+=dz*m; sky += es*Am; }
    out[o]=R[0];out[o+1]=R[1];out[o+2]=R[2]; out[o+3]=a[0];out[o+4]=a[1];out[o+5]=a[2]; out[o+6]=sky/(rays*.625);
  }
  parentPort.postMessage('ok');
} else {
  const [,, file, outFile, cfgS, th] = process.argv, cfg = JSON.parse(cfgS), [nx,ny,nz] = cfg.n, N = nx*ny*nz, T = +(th || Math.max(2, cpus().length-4));
  let prev = new SharedArrayBuffer(4); const t0 = Date.now();
  for (let pass = 0; pass < 3; pass++) {
    const shared = new SharedArrayBuffer(N*32), jobs = []; let next = 0; const chunk = Math.ceil(nz/(T*4));
    const run = () => new Promise((res, rej) => { if (next >= nz) return res(); const z0 = next; next += chunk; const w = new Worker(new URL(import.meta.url), { workerData: { file, cfg, shared, inShared: prev, pass, z0, z1: Math.min(nz,z0+chunk), rays: pass===2 ? 72 : 32 } }); w.on('message', () => {}); w.on('error', rej); w.on('exit', () => run().then(res, rej)); });
    for (let i = 0; i < T; i++) jobs.push(run()); await Promise.all(jobs); prev = shared; console.log('第', pass+1, '輪', ((Date.now()-t0)/1000).toFixed(1), 's');
  }
  const F = new Float32Array(prev);
  // 牆體內的格子向外借值，內插時牆面不會吃到黑
  for (let it = 0; it < 2; it++) { const V = F.slice(); for (let k=0;k<nz;k++) for (let j=0;j<ny;j++) for (let i=0;i<nx;i++) { const o=((k*ny+j)*nx+i)*8; if (V[o+7]) continue; let c=0; const s=new Float64Array(7); for (const [a,b,d] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) { const x=i+a,y=j+b,z=k+d; if(x<0||y<0||z<0||x>=nx||y>=ny||z>=nz) continue; const p=((z*ny+y)*nx+x)*8; if(!V[p+7]) continue; for(let q=0;q<7;q++) s[q]+=V[p+q]; c++; } if(c){ for(let q=0;q<7;q++) F[o+q]=s[q]/c; F[o+7]=.5; } } }
  const bytes = new Uint8Array(N*8), enc = (v) => Math.round(255*Math.min(1,Math.sqrt(Math.max(0,v)/24)));
  let open=0, dark=0;
  for (let c = 0; c < N; c++) { const o=c*8, m=(F[o]+F[o+1]+F[o+2])/3+1e-6; for (let q=0;q<3;q++) bytes[c*4+q]=enc(F[o+q]); const sky=Math.min(1,F[o+6]); bytes[c*4+3]=Math.round(255*Math.sqrt(sky)); if(F[o+7]===1){ if(sky>.8)open++; if(sky<.08)dark++; } for (let q=0;q<3;q++) bytes[N*4+c*4+q]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,F[o+3+q]/m))); bytes[N*4+c*4+3]=255; }
  // 逐通道、沿 x 取差值再壓縮
  const P = new Uint8Array(N*8); for (let ch=0;ch<8;ch++) { const src=ch<4?ch:N*4+ch-4; let last=0; for (let c=0;c<N;c++) { const v=bytes[src+c*4]; P[ch*N+c]=(v-last)&255; last=v; } }
  const head = Buffer.alloc(36); [...cfg.min,...cfg.size].forEach((v,i)=>head.writeFloatLE(v,i*4)); cfg.n.forEach((v,i)=>head.writeUInt32LE(v,24+i*4));
  const z = Buffer.concat([head, deflateSync(P,{level:9})]); writeFileSync(outFile, z);
  console.log('格數',N,'露天',open,'全暗',dark,'檔案',(z.length/1024).toFixed(0),'KB',((Date.now()-t0)/1000).toFixed(1),'s');
}
