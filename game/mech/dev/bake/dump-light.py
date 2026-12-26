# 匯出關卡碰撞盒與燈位給 light-bake.mjs：python dump-light.py <輸出資料夾>（先開 dev/realism/serve.py，埠 8977）
import json,sys
from playwright.sync_api import sync_playwright
JS='''()=>{const G=__G,B=[];for(const b of G.solid.list){if(b.dead||b.noRay)continue;B.push([b.x0,b.x1,b.y0,b.y1,b.z0,b.z1,b.ramp?(b.ramp.axis==='x'?1:2)*(b.ramp.dir>0?1:-1):0,b.noMove?1:0,b.mat||''])}
const L=G.map.lights.map(l=>({p:l.p.toArray(),c:l.c,i:l.i,d:l.d}));const F=[];
for(const e of __placer.list.values())if(/fluorescent|security_light/.test(e.name))for(const m of e.mats)F.push([e.name,m.elements[12],m.elements[13],m.elements[14],...m.elements.slice(0,3)]);
const lamps={};for(const [k,v] of Object.entries(G.map.b.B||{}))if(/lamp|glow|tube|neon|screen/i.test(k)&&v.p)lamps[k]={p:v.p.map(x=>+x.toFixed(2)),n:v.n.map(x=>+x.toFixed(2)),c:v.c.map(x=>+x.toFixed(2))};
return {boxes:B,lights:L,fix:F,lamps,buckets:Object.keys(G.map.b.B||{}),levels:G.solid.lowerLevels||[],sun:G.world.lightDir.toArray(),sunI:G.world.sun.intensity,sunC:G.world.sun.color.toArray()}}'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle='+{'darwin':'metal','win32':'d3d11'}.get(sys.platform,'gl'),'--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    for n,u in (('zero','zero/?mute&ch=3&god'),('last','lastline/?mute&ch=1&god')):
        pg=b.new_page(); pg.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()'); pg.goto('http://127.0.0.1:8977/game/mech/'+u); pg.wait_for_function('window.__G&&window.__placer',timeout=40000); pg.wait_for_timeout(1500)
        d=pg.evaluate(JS); json.dump(d,open(f'{sys.argv[1]}/gi_{n}.json','w')); B=d['boxes']
        print(n,len(B),'boxes',[ (round(min(x[i] for x in B)),round(max(x[i+1] for x in B))) for i in (0,2,4)],len(d['lights']),'lights',len(d['fix']),'fix',{k:len(v["p"]) for k,v in d["lamps"].items()},d['levels'],d['sun'],d['sunI']); print(d['buckets']); print(d['lights'][:3])
        pg.close()
    b.close()
