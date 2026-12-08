// One leader, distinct consenting assistants, one shared loot roll.
export const searchIdentity=a=>a?.baseActor?.uuid??a?.uuid??"";
export const searchMember=(a,user)=>({actor:a.uuid,identity:searchIdentity(a),name:a.name,user});
export const searchMemberKey=m=>m?.identity||m?.actor||"";
export function searchQuality(total,dc){
 const margin=Number(total)-Number(dc);
 return margin<=-10?{name:"Poor",factor:.5}:margin<0?{name:"Ordinary",factor:.75}:margin>=10?{name:"Meticulous",factor:1.5}:margin>=5?{name:"Exceptional",factor:1.25}:{name:"Thorough",factor:1};
}
export function joinSearch(state,member){
 if(state?.status!=="recruiting")throw Error("This search is no longer accepting assistants.");
 const key=searchMemberKey(member);
 if(!key||key===searchMemberKey(state.leader))throw Error("The leader cannot also assist.");
 if((state.helpers??[]).some(h=>searchMemberKey(h)===key))return state;
 return {...state,helpers:[...(state.helpers??[]),member]};
}
export function leaveSearch(state,member){
 if(state?.status!=="recruiting")throw Error("This search has already started.");
 return {...state,helpers:(state.helpers??[]).filter(h=>searchMemberKey(h)!==searchMemberKey(member))};
}
export function partyInvestigation(leader,helpers,dc){
 if(!Number.isFinite(leader.total)||!Number.isFinite(dc))throw Error("Invalid lead Investigation result.");
 const seen=new Set([searchMemberKey(leader)]),results=[];
 for(const helper of helpers){const key=searchMemberKey(helper);if(!key||seen.has(key))continue;seen.add(key);results.push({...helper,success:Number.isFinite(helper.total)&&helper.total>=dc});}
 const bonus=Math.min(4,2*results.filter(h=>h.success).length),total=leader.total+bonus,quality=searchQuality(total,dc);
 return {leader:leader.name,leaderTotal:leader.total,helpers:results.map(h=>({name:h.name,total:Number.isFinite(h.total)?h.total:null,success:h.success})),bonus,total,dc,quality:quality.name,factor:quality.factor};
}
