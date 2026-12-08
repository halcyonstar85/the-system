const number=(v,fallback)=>v!=null&&v!==""&&Number.isFinite(Number(v))?Number(v):fallback;
const scaleOf=v=>Math.max(.55,Math.min(2.2,number(v,1)));
export function partyMemberLayout(layout,id,index=0){
 const stored=layout?.members?.[id],scale=scaleOf(stored?.scale??layout?.scale);
 return {left:number(stored?.left,number(layout?.left,90)),top:number(stored?.top,number(layout?.top,130)+index*64*scaleOf(layout?.scale)),scale};
}
export function movePartyMember(layout,id,pos){
 return {...layout,members:{...layout?.members,[id]:{left:number(pos.left,90),top:number(pos.top,130),scale:scaleOf(pos.scale)}}};
}
export function adaptPartyLayout(layout,sx,sy){
 if(!layout)return layout;
 const scale=Math.min(sx,sy),adjust=p=>({...p,left:number(p.left,90)*sx,top:number(p.top,130)*sy,scale:scaleOf(scaleOf(p.scale)*scale)});
 return {...adjust(layout),members:Object.fromEntries(Object.entries(layout.members??{}).map(([id,pos])=>[id,adjust(pos)]))};
}
