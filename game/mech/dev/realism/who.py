# 每格誰最吃：who.py 埠 關卡...（主畫面與影子分開，依物件名加總）
import sys,os,tempfile
from playwright.sync_api import sync_playwright
port=sys.argv[1]
with sync_playwright() as p:
    c=p.chromium.launch_persistent_context(os.path.join(tempfile.gettempdir(),f'mech-shot-{port}-0'),headless=True,viewport={'width':1600,'height':900},args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu'])
    c.add_init_script('Element.prototype.requestPointerLock=()=>Promise.resolve()'); c.add_init_script("try{localStorage.setItem('mech.cockpit','open')}catch{}"); g=c.new_page(); g.goto(f'http://127.0.0.1:{port}/game/mech/?mute&nobrief&all'); g.wait_for_function('window.__game',timeout=60000)
    for st in sys.argv[2:]:
        g.evaluate(f'__game.launch({st})'); g.wait_for_timeout(5000)
        r=g.evaluate('''async()=>{const R=__game.world.renderer,o=R.renderBufferDirect,M={};let F=0;const own=Object.prototype.hasOwnProperty.call(R,'renderBufferDirect');
         R.renderBufferDirect=function(cam,sc,geo,mat,obj,grp){const sh=mat.isMeshDepthMaterial||mat.isMeshDistanceMaterial||cam.isOrthographicCamera&&obj.castShadow;let n=(grp?Math.min(grp.count,1e9):(geo.index?geo.index.count:geo.attributes.position?.count||0))/3*(obj.isInstancedMesh?obj.count:1);let q=obj,l=[];while(q&&l.length<2){if(q.name)l.push(q.name);q=q.parent}const k=(sh?'S ':'  ')+(l.join('<')||(obj.parent?.name||'')+mat.name+'#'+Math.round((geo.index?geo.index.count:geo.attributes.position?.count||0)/3)+(mat.color?mat.color.getHexString():''))+(obj.isInstancedMesh?'*':'');const e=M[k]??=[0,0];e[0]++;e[1]+=n;return o.apply(this,arguments)};
         for(let i=0;i<40;i++)await new Promise(r=>requestAnimationFrame(()=>{F++;r()}));if(own)R.renderBufferDirect=o;else delete R.renderBufferDirect;
         const L=Object.entries(M).map(([k,[c,t]])=>[k,+(c/F).toFixed(1),Math.round(t/F/1000)]);const S=(f)=>L.filter(f).reduce((a,x)=>[a[0]+x[1],a[1]+x[2]],[0,0]).map(Math.round);
         return [S(x=>x[0][0]=='S'),S(x=>x[0][0]!='S'),L.sort((a,b)=>b[2]-a[2]).slice(0,17),L.sort((a,b)=>b[1]-a[1]).slice(0,40)]}''')
        print('==',st,'影子[次,千三角]',r[0],'主畫面',r[1]); print('\n'.join(f'{a} {b} {t}k' for a,b,t in r[2])); print('次數:',r[3],flush=True)
    c.close()
