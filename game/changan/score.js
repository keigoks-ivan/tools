// The opening, the quiet street and the pursuit share a D pentatonic theme.
// Note offsets and lengths are in beats. Each phrase occupies four bars.
const notes=[73.416,82.407,97.999,110,123.471,146.832,164.814,195.998,220,246.942,
  293.665,329.628,391.995,440,493.883,587.33,659.255,783.991,880];
const path=[
  [[0,13,1.61],[1.65,15,.57],[2.22,16,1.38]], [[0,15,.86],[.85,13,1.04],[2,12,2.34]],
  [[1,11,.84],[1.88,12,.54],[2.5,13,1.41]], [[0,10,2.93]],
  [[.5,8,.81],[1.28,10,.96],[2.27,12,1.24],[3.48,11,.61]], [[0,10,1.71],[2,8,2.03]],
  [], [[.52,7,.56],[1,8,1.15],[2.18,10,1.69]],
  [[0,12,1.24],[1.18,13,.63],[1.9,15,2.39]], [[.39,16,.73],[1.08,15,.78],[1.86,13,2.33]],
  [[.45,12,1.43],[2.05,10,.74],[2.74,11,.64],[3.4,12,.56]], [[0,8,2.67]],
  [[.7,10,.71],[1.45,11,.87],[2.4,13,1.46]], [[0,12,1.05],[1.14,11,.64],[2,10,2.51]],
  [], [[1.72,8,.88],[2.55,7,.64],[3.22,6,.73]]
];
const chords=[
  [0,5,8,11,13],[2,7,10,12,8],[3,8,11,13,10],[0,5,8,10,6],
  [4,7,10,14,12],[2,7,8,12,10],[1,6,9,12,11],[3,8,11,13,12],
  [2,7,10,12,15],[4,9,11,13,16],[2,7,10,12,15],[3,8,11,13,8],
  [1,6,9,11,13],[2,7,10,12,15],[0,5,8,11,13],[0,5,8,10,5]
];

function westMarket(v,index,title) {
  const beat=title?.69:.79, i=(index+(title?8:0))%16;
  const [root,bass,fifth,high,turn]=chords[i], alternate=index%32>=16;
  v.pad(0,notes[root],beat*5.4,.055);
  v.string(.018,notes[bass],.158,-.25);
  const pattern=i%2?
    [[.72,fifth,.059],[2.05,high,.112],[3.51,turn,.067]]:
    [[.5,fifth,.087],[1.54,high,.075],[2.69,fifth,.093],[3.28,turn,.074]];
  for(const [at,n,a] of pattern)v.string(at*beat,notes[n],a,at>2?.32:-.37);
  if(i%4===2)for(let j=0;j<4;j++)v.string((3+j*.17)*beat,notes[[bass,fifth,high,turn][j]],.071+j*.013,.44);
  if(!alternate||title||i>=8){
    for(const [at,n,d] of path[i])v.flute(.07+at*beat,notes[n],d*beat,title?.084:.065,.17);
  }else{
    for(const [at,n] of path[i])v.string(.06+at*beat,notes[n],.134,.26);
  }
  if(i%8===0)v.bell(.1,notes[15],.023,3.46,-.57);
  if(title&&i%4===0)v.drum(.01,.21);
  return beat*4;
}

function pursuit(v,index) {
  const beat=.51, i=index%8;
  const [root,bass,fifth,high]=chords[[0,0,1,2,4,1,2,3][i]];
  v.pad(0,notes[root],2.67,.082);
  const rhythm=i%2?[0,1.52,2.05,2.76,3.52]:[0,.77,1.52,2.51,3];
  for(const [j,at] of rhythm.entries()){
    if(j===0&&i%2===0)v.drum(0,.53);
    else v.tap(at*beat,j===2?.22:.134,j%2?.28:-.27);
  }
  for(const [j,n] of [bass,fifth,high,bass,fifth,high,fifth].entries())
    v.string(.017+beat*[0,.5,.76,1.5,2,2.52,3.5][j],notes[n],j%3===0?.144:.092,j%2?.32:-.35);
  if(i===2||i===6){
    v.flute(.09,notes[13],.59,.084,.1);
    v.flute(.63,notes[15],.69,.074,.16);
    v.flute(1.17,notes[i===2?16:13],1.32,.09,.25);
  }
  if(i===7)v.wind(beat*2.2,214,4150,.87,.22,.73,-.26,.96);
  return beat*4;
}

export function scoreBar(voice,scene,index) {
  if(scene==='combat')return pursuit(voice,index);
  if(scene==='down'){
    voice.pad(0,notes[0],4.1,.05);
    voice.string(.07,notes[5],.089,-.36);
    return 4.2;
  }
  if(scene==='stay'||scene==='return'){
    const tune=scene==='stay'?[5,8,10,12,13,15]:[13,12,11,8,6,5];
    voice.pad(0,notes[scene==='stay'?2:0],5.14,.052);
    for(const [i,n] of tune.entries())voice.string(i*.33,notes[n],.151-i*.007,i*.17-.49);
    voice.bell(2.26,notes[tune[5]],.054,3.83,.26);
    return 6.8;
  }
  return westMarket(voice,index,scene==='title');
}
