// Durations are measured in seconds. A round boundary belongs to the initiative
// point of the cast, even if the target acts before the caster.
export function seconds(d) {
  if (!d) return 0;
  const scale={turn:6,turns:6,round:6,rounds:6,second:1,seconds:1,minute:60,minutes:60,hour:3600,hours:3600,day:86400,days:86400,week:604800,weeks:604800,month:2592000,months:2592000,year:31536000,years:31536000};
  const n=Number(d.value)*scale[d.units] || Number(d.seconds) || Number(d.rounds)*6;
  return Number.isFinite(n)&&n>0?n:0;
}

export function anchor(left,point) {
  return {left,combat:point?.id??null,round:point?.round??0,slot:point?.turn??0,who:point?.order[point.turn]??null};
}

export function step(timer,point) {
  if (!timer.combat || timer.combat!==point.id) {
    // An effect already running when initiative begins ticks at the top.
    timer={...timer,combat:point.id,round:1,slot:0,who:null};
  }
  const index=point.order.indexOf(timer.who);
  const at=index<0?Math.min(timer.slot,Math.max(0,point.order.length-1)):index;
  const round=point.round-Number(point.turn<at);
  if (round<=timer.round) return timer;
  return {...timer,left:Math.max(0,timer.left-6*(round-timer.round)),round};
}

export function displayTime(n) {
  const s=Math.ceil(n),m=Math.floor(s/60);
  return [m?m+" min":"",s%60?s%60+" sec":""].filter(Boolean).join(" ")||"Expired";
}

export function lightPatch(light,prior,ids) {
  const base={};
  for(const [key,min] of [["bright",20],["dim",40]]) {
    const value=Number(light[key]??0);
    base[key]=prior && prior.applied[key]===value?prior.base[key]:value;
  }
  const applied=ids.length?{bright:Math.max(20,base.bright),dim:Math.max(40,base.dim)}:base;
  return {"light.bright":applied.bright,"light.dim":applied.dim,
    ...(ids.length?{"flags.the-system.lightSources":{base,applied,ids}}:{"flags.the-system.-=lightSources":null})};
}
