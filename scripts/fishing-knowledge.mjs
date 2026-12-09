// Knowledge is per character, not per player, and an unidentified species
// remains unidentified after a failed check. Different encounter DCs can
// occur for the same species, so record only the DC actually encountered.
export function fishKnowledgeKey(item){
 const id=typeof item==="string"?item.split(".").at(-1):item?.id??item?._id;
 return id?"io-"+id:null;
}
export function fishKnowledge(state,item,dc){
 const key=fishKnowledgeKey(item),record=key?state?.fishKnowledge?.[key]:null;
 const known=!!key&&(Number(state?.fishLog?.[key]?.count)>0||record?.caught===true);
 return {known,seen:known||record?.seen===true||!!record?.dcs?.length,dcKnown:known||(record?.dcs??[]).includes(Number(dc))};
}
export function learnFishEncounter(state,result){
 if(!result?.item||!result.encounter)return {learnedDC:false};
 const key=fishKnowledgeKey(result.item),dc=Number(result.encounter.dc);
 if(!key||!Number.isFinite(dc)||dc<1)return {learnedDC:false};
 const caught=result.kind==="fish"||result.caught===true;
 if(!caught&&!(result.kind==="escaped"&&Number(result.attempts)>0&&!result.abandoned))return {learnedDC:false};
 const previous=fishKnowledge(state,result.item,dc);
 state.fishKnowledge??={};
 const entry=state.fishKnowledge[key]??={caught:false,dcs:[]};
 entry.caught=entry.caught||caught;entry.seen=true;
 entry.dcs=[...new Set([...(entry.dcs??[]),dc])];
 return {learnedDC:!caught&&!previous.dcKnown,learnedSeen:!caught&&!previous.seen,newDiscovery:caught&&!previous.known};
}
export function fishingCheckPresentation(state,item,encounter,{remaining,successes,mod,last,hook,img,effectiveDC=encounter.dc,observed=false,revealProgress=false}){
 const knowledge=fishKnowledge(state,item,encounter.dc);if(observed){knowledge.known=true;knowledge.seen=true;knowledge.dcKnown=true;}
 return {kind:"check",unknown:!knowledge.known,name:knowledge.known?item.name:"Unknown Fish",img:knowledge.seen?img:null,
 subtitle:knowledge.known?(encounter.successes>1?"Lunker hooked":"Fish hooked")+" · Table roll "+hook:knowledge.seen?"You have seen this fish before":"Something is on the line",
 required:knowledge.known||revealProgress?encounter.successes:null,remaining:knowledge.known||revealProgress?remaining:null,successes:knowledge.known||revealProgress?successes:null,dc:knowledge.dcKnown?effectiveDC:null,mod,last};
}
