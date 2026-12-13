// The order and the timing window belong to the mirror game, not the written anecdote.
export function fairOrder(random=Math.random){
  const order=[0,1,2];
  for(let i=2;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
}

export function beat(elapsed,stage,misses){
  const period=1.9-.16*stage;
  const wave=Math.abs(elapsed%period/(period*.5)-1);
  const width=.25+Math.min(.22,misses*.055);
  return {wave,ready:wave<=width};
}

export function resolveToss(index,order,elapsed,stage,misses){
  if(index!==order[stage])return 'other';
  if(beat(elapsed,stage,misses).ready)return 'hit';
  return elapsed<(.95-.08*stage)?'early':'late';
}
