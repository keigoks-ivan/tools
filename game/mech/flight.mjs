// 空戰沿用現有機體與碰撞；速度用公尺／秒，耗能用每秒幾點（滿能量 100）。
//   cruise 一般飛行；boost 按住衝刺的高速巡航。accel／ease／brake：巡航加速、一般加速、放開後的煞停（公尺／秒平方）
//   moveCost 一般飛行、cruiseCost 高速巡航、riseCost 上升另加；burnCost 推力全開（從低速拉起、急轉、反向）時另加
//   recovery：懸停、滑行減速、往下滑翔時回充。clear：高速時離地至少幾公尺，地形升高會自動拉起
export const FLIGHT = { cruise: 46, boost: 132, rise: 38, descend: 40, ceiling: 260, pitch: 1.38,
  accel: 92, ease: 42, brake: 58, moveCost: 1.5, cruiseCost: 2.6, riseCost: 2.5, burnCost: 9.5, recovery: 12, restartEN: 12, clear: 6, enemies: 3,
  look: .42, lookHold: .22, level: .1, climb: 78, dive: 84, settle: 14, settleDown: 32 };
//   衝刺與飛行是同一個鍵：按住衝刺抬頭超過 look（弧度）lookHold 秒就升空；空中衝刺照視線爬升（climb）或俯衝（dive），level 以內當平飛
//   settle：放開衝刺時離地不到這個高度就自動落地；低頭往下看時放寬到 settleDown。正在開火或鎖定時抬頭低頭只是瞄準，不改變高度
// 高速感的強度 0～1：鏡頭、視野、風聲、水氣、塵土都用這一個值
export const flightRush = (player) => player.flying ? clamp((player.speed - 58) / (FLIGHT.boost - 66), 0, 1) : 0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function airInterceptHeight(ground, roof, targetY, side, now, ceiling = FLIGHT.ceiling) {
  const clear=Math.min(roof+22,ground+ceiling-10);
  return clamp(Math.max(clear,targetY+side*(12+Math.sin(now*.6)*8)),ground+28,ground+ceiling-10);
}

// 有限直立膠囊的完整三維求交，包含正上方／正下方射擊。
export function rayCapsule(o,d,cap,maxT) {
  const x=o.x-cap.x,z=o.z-cap.z,r2=cap.r*cap.r;
  if(x*x+z*z+(o.y-clamp(o.y,cap.y0,cap.y1))**2<=r2)return 0;
  let best=Infinity;
  const a=d.x*d.x+d.z*d.z,b=x*d.x+z*d.z,c=x*x+z*z-r2,disc=b*b-a*c;
  if(a>1e-9&&disc>=0)for(const t of [(-b-Math.sqrt(disc))/a,(-b+Math.sqrt(disc))/a]) {
    const y=o.y+d.y*t;if(t>=0&&t<=maxT&&y>=cap.y0&&y<=cap.y1)best=Math.min(best,t);
  }
  const length=d.x*d.x+d.y*d.y+d.z*d.z;
  for(const y of [cap.y0,cap.y1]) {
    const dy=o.y-y,b=x*d.x+dy*d.y+z*d.z,c=x*x+dy*dy+z*z-r2,disc=b*b-length*c;
    if(length<=1e-9||disc<0)continue;
    const t=(-b-Math.sqrt(disc))/length;
    if(t>=0&&t<=maxT)best=Math.min(best,t);
  }
  return Number.isFinite(best)?best:-1;
}
