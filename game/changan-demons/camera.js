const arc=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Keep the roofline in view as the ranks close around the player.
export function framing(wide,portrait,mounted){
  return {
    fov:portrait?(wide?76:72):(wide?60:53),
    radius:mounted?(wide?7.75:6.8):(wide?6.15:4.95)
  };
}

export function chaseCamera(){
  let home=.17,pause=0,centre=false,stick=null;
  function look(seconds=1.35){
    centre=false;pause=seconds;stick=null;
  }
  function reset(pitch){
    home=pitch;
    look(0);
  }
  function recenter(){
    centre=true;pause=0;
  }
  // Keep held movement in its original world direction while the camera
  // catches up. Re-projecting it each frame makes strafing spiral forever.
  function heading(yaw,x,z,follow){
    if(!x&&!z){stick=null;return yaw}
    if(!follow&&!centre&&!stick)return yaw;
    const angle=Math.atan2(x,-z);
    if(!stick||Math.abs(arc(angle-stick.angle))>.55)stick={angle,yaw};
    return stick.yaw;
  }
  function update(yaw,pitch,facing,dt,follow,dragging,target,hero,striking=false){
    if(target){
      const x=target.x-hero.x,z=target.z-hero.z,d=Math.hypot(x,z);
      const blend=1-Math.exp(-10*dt);
      const turn=d<.32?0:arc(Math.atan2(x,-z)-yaw);
      const elevation=Math.max(home,.23+.15*Math.max(0,1-d/9));
      return {yaw:yaw+Math.max(-5*dt,Math.min(5*dt,turn*blend)),pitch:pitch+(elevation-pitch)*blend};
    }
    // A combo can face several enemies in a single second. Wait for the
    // last strike before following again. Manual centring still takes priority.
    if(striking&&!centre)pause=Math.max(pause,.4);
    if(dragging&&!centre)pause=Math.max(pause,1.35);
    pause=Math.max(0,pause-dt);
    if(!centre&&(!follow||pause>0))return {yaw,pitch};
    const turn=arc(facing+Math.PI/2-yaw),rise=home-pitch;
    const blend=1-Math.exp(-(centre?21:6.8)*dt);
    if(Math.abs(turn)+Math.abs(rise)<.003){
      centre=false;
      return {yaw:yaw+turn,pitch:home};
    }
    return {yaw:yaw+turn*blend,pitch:pitch+rise*blend};
  }
  return {look,reset,recenter,heading,update};
}
