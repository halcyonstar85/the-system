export function hpShield(value,max,temp){
 const total=Math.max(0,Number(max)||0),hp=Math.max(0,Math.min(total,Number(value)||0)),shield=Math.max(0,Number(temp)||0);
 const visible=Math.min(total,shield),start=Math.max(0,hp-visible),end=start+visible;
 return {hp,total,shield,start,end,left:total?100*start/total:0,width:total?100*visible/total:0};
}
export function heartShield(shield,index){
 const base=index*10,start=Math.max(0,Math.min(10,shield.start-base)),end=Math.max(0,Math.min(10,shield.end-base));
 return {bottom:start*10,top:100-end*10,visible:end>start};
}
