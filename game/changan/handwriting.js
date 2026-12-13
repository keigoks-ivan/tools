// The two autograph samples use the same hand and the same stray ink mark.
export function autograph(c,x,y,size,vertical){
  c.save();
  c.translate(x,y);c.scale(size/100,size/100);
  c.font='100px Restorer, "Kaiti TC", serif';
  c.textAlign='center';c.textBaseline='middle';
  c.strokeStyle=c.fillStyle;c.lineWidth=1.45;
  c.fillText('沈',0,0);c.strokeText('沈',0,0);
  c.translate(vertical?-2:96,vertical?93:-3);
  c.rotate(-.052);
  c.fillText('硯',0,0);c.strokeText('硯',0,0);
  c.beginPath();c.moveTo(5,42);c.quadraticCurveTo(21,47,17,56);
  c.bezierCurveTo(10,61,10,48,5,42);c.fill();
  c.restore();
}
