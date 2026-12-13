// All pursuers share one breadth-first search from the player's grid cell.
export function streets(world,spacing){
  const [west,east,north,south]=world.bounds;
  const width=Math.floor((east-west)/spacing)+1,height=Math.floor((south-north)/spacing)+1;
  const n=width*height,open=new Uint8Array(n),prev=new Int32Array(n),queue=new Int32Array(n);
  const x=i=>west+i%width*spacing,z=i=>north+Math.floor(i/width)*spacing;
  const point=i=>({x:x(i),z:z(i)});
  let root=-1;
  for(let i=0;i<n;i++)open[i]=Number(world.pass(x(i),z(i)));
  function nearest(p){
    const col=Math.round((p.x-west)/spacing),row=Math.round((p.z-north)/spacing);
    const center=row*width+col;
    if(open[center]&&col<width&&row<height)return center;
    let best=-1,dist=Infinity;
    for(let i=Math.max(0,row-2);i<=Math.min(row+2,height-1);i++)
      for(let j=Math.max(0,col-2);j<=Math.min(col+2,width-1);j++){
        const k=i*width+j,d=(p.x-x(k))**2+(p.z-z(k))**2;
        if(open[k]&&d<dist){dist=d;best=k}
      }
    return best;
  }
  const offsets=[1,-1,width,-width,width+1,width-1,1-width,-1-width];
  function update(p){
    const start=nearest(p);
    if(start===root||start<0)return;
    root=start;prev.fill(-1);prev[root]=root;queue[0]=root;
    let end=1;
    for(let i=0;i<end;i++){
      const here=queue[i];
      for(const off of offsets){
        const next=here+off;
        if(!open[next]||prev[next]!==-1||Math.abs(next%width-here%width)>1)continue;
        const dx=next%width-here%width;
        if(dx&&Math.abs(off)>1&&(!open[here+dx]||!open[next-dx]))continue;
        prev[next]=here;queue[end++]=next;
      }
    }
  }
  function direct(p,q){
    const count=Math.ceil(Math.hypot(p.x-q.x,p.z-q.z)/.29);
    for(let i=1;i<count;i++)if(!world.pass(p.x+(q.x-p.x)*i/count,p.z+(q.z-p.z)*i/count))return false;
    return true;
  }
  function toward(p,q,reverse=false){
    if(root<0||direct(p,q))return q;
    let cell=nearest(reverse?q:p);
    if(cell<0||prev[cell]<0)return q;
    const path=[];
    while(cell!==root){path.push(cell);cell=prev[cell]}
    path.push(root);
    if(reverse)path.reverse();
    let best=point(path[Math.min(1,path.length-1)]);
    for(let i=2;i<Math.min(path.length,10);i++){
      const candidate=point(path[i]);
      if(!direct(p,candidate))break;
      best=candidate;
    }
    return best;
  }
  return {update,toward};
}
