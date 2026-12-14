// Brush silhouettes for the five characters in the three battle titles.
// Each em is 100 units. The tapered ends extend into the adjacent character.
const glyphs={
  百:'M3 18 Q31 17 80 6 L95 12 88 17 9 25 Z M43 19 L59 17 Q52 31 34 41 Z M17 34 L30 38 29 91 22 98 18 84 Z M23 39 L70 28 84 36 79 47 75 90 66 98 63 87 67 39 26 46 Z M24 60 L54 51 65 56 60 60 27 67 Z M24 82 L68 74 72 83 27 89 Z',
  千:'M14 29 Q49 15 62 2 L80 11 Q60 23 14 31 Z M1 48 Q32 43 82 33 L98 40 92 45 Q58 43 10 57 Z M38 24 L54 20 57 28 51 93 45 102 42 81 43 35 Z',
  人:'M45 8 L61 15 55 25 Q45 77 0 94 L14 81 Q42 48 45 8 Z M49 34 Q62 65 106 78 L85 92 Q59 79 49 46 Z',
  五:'M12 20 L71 7 84 10 81 16 20 26 Z M40 20 L54 20 32 83 20 86 Z M15 46 L64 34 77 42 67 78 56 81 61 45 17 54 Z M-2 85 Q44 78 84 74 L101 81 96 86 Q48 83 7 94 Z',
  斬:'M1 22 L40 12 48 18 5 28 Z M17 7 L27 2 30 11 25 94 21 99 18 86 Z M3 33 L12 36 14 61 8 62 Z M8 34 L39 25 46 31 40 57 34 58 35 34 10 40 Z M9 45 L39 38 37 44 11 51 Z M8 57 L38 50 39 55 10 63 Z M-2 70 L40 58 44 65 3 78 Z M49 22 L58 25 Q86 10 84 4 L96 12 Q82 22 60 29 Q55 85 28 99 Q52 66 49 22 Z M53 45 L89 32 101 38 96 42 53 52 Z M70 47 L83 42 81 94 75 104 70 88 Z'
};

export function inscribe(canvas,title,name,color){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  c.clearRect(0,0,w,h);
  c.save();
  c.translate(w*.5,h*.49);
  const ink=c.createLinearGradient(-w*.49,0,w*.49,0);
  for(const [x,col] of [[0,'#09041100'],[.23,'#100916e6'],[.73,'#140b14e6'],[1,'#09041100']])ink.addColorStop(x,col);
  c.fillStyle=ink;
  for(let i=0;i<100;i++){
    const y=(Math.random()-.5)*163;
    c.fillRect(-w*.5+Math.random()*133,y,1100+Math.random()*265,6+Math.random()*43);
  }
  c.strokeStyle=color;c.lineWidth=2;
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(side*350,46);c.lineTo(side*591,46);c.stroke();
    for(const d of [373,403,568]){
      c.save();c.translate(side*d,46);c.rotate(Math.PI/4);c.strokeRect(-6,-6,12,12);c.restore();
    }
  }
  const gradient=c.createLinearGradient(0,-123,0,108);
  for(const [t,col] of [[0,'#fffbe1'],[.45,'#fff1ae'],[.72,'#ffc96b'],[1,'#da802b']])gradient.addColorStop(t,col);
  c.fillStyle=gradient;
  for(let i=0;i<title.length;i++){
    c.save();
    const size=title.length===3?2.12:1.87;
    c.transform(size,-.12,-.31,size,(i-title.length*.5)*size*88+6,-114+(i%2)*8);
    const shape=new Path2D(glyphs[title[i]]);
    c.shadowColor='#230e12';c.shadowBlur=10;c.shadowOffsetY=6;
    c.fill(shape);c.shadowBlur=0;c.shadowColor='transparent';
    c.clip(shape);
    c.fillStyle='#54261d75';
    for(let j=0;j<215;j++)c.fillRect(Math.random()*102,Math.random()*100,.16+Math.random()*.42,Math.random()*6);
    c.restore();
  }
  c.fillStyle='#fff1c0';c.textAlign='center';c.font='bold 46px "Kaiti TC",serif';
  c.shadowColor='#040307';c.shadowBlur=8;c.fillText([...name].join('　'),0,164);
  c.restore();
}
