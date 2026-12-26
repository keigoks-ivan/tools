# 遠方煙柱烘焙：python plume.py。立體密度場算四個方向的受光，遊戲裡再依太陽方位混合
#   zero/assets/plume.webp：三種煙柱橫排；R＝左側來光、G＝右側來光、B＝上方天光、A＝不透明度
import base64, os, pathlib, tempfile, time
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
here = pathlib.Path(__file__).resolve().parent; src = (here / 'sky.html').read_text(encoding='utf-8'); W, H = 640, 960
part = lambda a, b: src[src.index(a):src.index(b)]
FS = '''#version 300 es
precision highp float;precision highp sampler3D;uniform sampler3D T;uniform float k;out vec4 o;
float fbm(vec3 p){vec4 a=textureLod(T,p,0.),b=textureLod(T,p*2.7+.31,0.),c=textureLod(T,p*7.1+.67,0.);return a.g*.52+b.g*.27+b.b*.09+c.g*.12;}
float dens(vec3 p){float h=p.y;if(h<0.||h>1.45)return 0.;vec3 w=textureLod(T,vec3(p.x*.5+k*.37,h*.55,p.z*.5+k*.71),0.).gba-.5;
 vec2 c=vec2(textureLod(T,vec3(k*.31,h*.42,.2),0.).g,textureLod(T,vec3(.6,h*.42,k*.53),0.).g)-.5;c*=smoothstep(0.,.8,h)*.34;
 float r=.034+.205*pow(h,.78)+.05*smoothstep(.55,1.3,h);vec2 q=p.xz-c;float n=fbm(vec3(p.x*1.15,h*.95,p.z*1.15)+k*.443+w*.16);
 float d=1.-length(q)/r+(n-.56)*2.5*smoothstep(-.12,.35,h);d*=1.-smoothstep(.72+.25*n,1.42,h+ (n-.5)*.3);return clamp(d*3.2,0.,1.)*mix(1.5,.42,smoothstep(.05,1.15,h));}
float shade(vec3 p,vec3 l){float s=0.,t=.012;for(int i=0;i<14;i++){p+=l*t;s+=dens(p)*t;t*=1.22;}return exp(-s*26.)*.8+exp(-s*6.)*.2;}
void main(){vec2 u=gl_FragCoord.xy/vec2(640.,960.);vec3 ro=vec3((u.x-.5)*.8333,u.y*1.25,-.75);vec3 L=vec3(0);float T0=1.;const int N=150;float st=1.5/float(N);
 for(int i=0;i<N;i++){vec3 p=ro+vec3(0,0,st*(float(i)+.5));float d=dens(p);if(d>.004){float a=1.-exp(-d*st*62.);vec3 l=vec3(shade(p,normalize(vec3(-.86,.42,-.28))),shade(p,normalize(vec3(.86,.42,-.28))),shade(p,normalize(vec3(.05,1.,-.25))));L+=T0*a*l;T0*=1.-a;if(T0<.004)break;}}
 float A=1.-T0;float e=smoothstep(0.,.06,u.x)*smoothstep(1.,.94,u.x)*smoothstep(1.,.90,u.y);o=vec4(L/max(A,.002),A*e);}'''
JS = '''const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;''' + part('const HASH=', 'const SKY=') + '''
window.go=(FS)=>{const c=document.createElement('canvas');c.width=640;c.height=960;const g=c.getContext('webgl2',{premultipliedAlpha:false,preserveDrawingBuffer:true});''' + part(' const prog=f', ' g.bindFramebuffer(g.FRAMEBUFFER,null);const p=') + '''
const out=[];const p=prog(FS);g.useProgram(p);g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,640,960);g.enable(g.SCISSOR_TEST);for(let k=0;k<3;k++){g.uniform1f(g.getUniformLocation(p,'k'),k+1.3);for(let y=0;y<960;y+=64){g.scissor(0,y,640,64);g.drawArrays(g.TRIANGLES,0,3);g.finish();}const b=new Uint8Array(640*960*4);g.readPixels(0,0,640,960,g.RGBA,g.UNSIGNED_BYTE,b);let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode.apply(null,b.subarray(i,i+32768));out.push(btoa(s));}return out;};'''
t = time.time()
with sync_playwright() as pw:
    c = pw.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(), 'mech-sky'), headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'])
    g = c.new_page(); g.on('console', lambda m: print(m.text[:300])); g.add_script_tag(content=JS); r = g.evaluate('(f)=>go(f)', FS); c.close()
im = np.concatenate([np.frombuffer(base64.b64decode(x), np.uint8).reshape(H, W, 4)[::-1] for x in r], 1).copy()
out = (here / '../../zero/assets/plume.webp').resolve(); Image.fromarray(im).save(out, quality=86, method=5, exact=True); print(im[..., 3].mean().round(1), out.stat().st_size, round(time.time()-t, 1))
bg = np.array([120, 135, 160.]); a = im[..., 3:]/255.; Image.fromarray((bg*(1-a)+(im[..., :1]*np.array([1, .8, .6])*.8+im[..., 2:3]*.25)*a).clip(0, 255).astype(np.uint8)).save(os.environ.get('PREVIEW', os.devnull) if os.environ.get('PREVIEW') else tempfile.gettempdir()+'/plume.png')
