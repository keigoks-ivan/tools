// How hard is each battle? node survey.mjs [runs] [battle] — plain, careful and careless players.
import { battles } from './battles.js';
import { open, pilot } from './war.test.mjs';
import { weight } from './mission.js';
for(const k of ['kills','foe','blow'])if(process.env[k])weight[k]=+process.env[k];
const runs=+process.argv[2]||6,only=process.argv[3];
for(const b of battles)if(!only||b.id===only)for(const hard of [false,true]){
  const row=[];
  for(const [name,dodge] of [['會閃',.3],['偶爾',.07],['不閃',0]]){
    let won=0,time=0,ko=0,where={},n=0,hp=0;
    for(let i=0;i<runs;i++){const id=b.heroes[i%b.heroes.length],[w,r]=open(b,{hero:id,seed:i*7+3,hard});const p=pilot(w,r,{dodge});while(!w.over&&w.real<900)w.step(1/60,p());n++;time+=w.real;ko+=w.stats.ko;if(w.over==='won'){won++;hp+=w.hero.hp/w.hero.max}else{const k=w.script.phase+(w.script.lost?'*':'')+':'+id;where[k]=(where[k]||0)+1}}
    row.push(`${name} ${won}/${n} ${Math.round(time/n)}秒 ${Math.round(ko/n)}斬 血${Math.round(hp/Math.max(1,won)*100)} ${JSON.stringify(where).replace(/["{}]/g,'')}`);
  }
  console.log(b.title,hard?'難':'普',row.join(' | '));
}
process.exit();
