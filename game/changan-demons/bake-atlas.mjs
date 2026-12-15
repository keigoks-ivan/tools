// node bake-atlas.mjs | ffmpeg -f rawvideo -pix_fmt rgb24 -s 1800x1000 -i - -frames:v 1 -q:v 3 -y atlas-relief.jpg
import {relief} from './land.js';
const w=1800,h=1000,n=w*h;
const heights=new Float32Array(n),out=Buffer.alloc(n*3);
const sample=i=>relief((i%w-800)/4,((i/w|0)-488)/4);
for(let i=0;i<n;i++)heights[i]=sample(i).h;
let seed=742;
for(let i=0;i<n;i++){
  const {h:y,desert,water,rough,b}=sample(i);
  const slope=d=>Math.tanh(((heights[i+d]??y)-(heights[i-d]??y))*2/Math.sqrt(d/(w+1)));
  const light=.32*slope(w+1)+.46*slope(4*(w+1))+.22*slope(13*(w+1));
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grain=(seed/4294967296-.5)*17;
  const snow=Math.min(1,Math.max(0,(y-11)/12));
  const tone=rough*18+b*18+snow*56+light*49-(y>2&&y%2<.17?14:0);
  const shore=water>-.48?67:water>-.9?20:0;
  const rgb=water<0?[20+shore,86+shore+rough*13,103+shore]:
    [42+desert*96+tone,67+desert*36+tone*.86,65+desert*2+tone*.57];
  for(let j=0;j<3;j++)out[3*i+j]=Math.min(255,Math.max([13,28,32][j],rgb[j]+grain));
}
process.stdout.write(out);
