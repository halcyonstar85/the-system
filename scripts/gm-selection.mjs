export function eligibleGMCharacter(a){return !!(a?.uuid&&a.type==="character"&&a.isOwner&&!a.getFlag?.("the-system","draft"));}
export function gmCharacterOptions(actors,tokens){
 const rows=new Map();
 for(const a of actors)if(eligibleGMCharacter(a))rows.set(a.uuid,{uuid:a.uuid,name:a.name,actor:a,token:false});
 for(const t of tokens){const a=t.actor;if(!eligibleGMCharacter(a)||rows.has(a.uuid))continue;rows.set(a.uuid,{uuid:a.uuid,name:(t.name??a.name)+" (scene token)",actor:a,token:true});}
 return [...rows.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.uuid.localeCompare(b.uuid));
}
export function resolveGMCharacter(mode,options,controlled){
 if(mode!=="auto"){const selected=options.find(r=>r.uuid===mode);return selected?{actor:selected.actor,reason:""}:{actor:null,reason:"The selected character is no longer available. Choose another."};}
 const tokens=Array.from(controlled??[]);
 if(tokens.length!==1||!eligibleGMCharacter(tokens[0].actor))return {actor:null,reason:tokens.length>1?"Select exactly one character token or choose a character manually.":"Select a character token or choose a character from the dropdown."};
 return {actor:tokens[0].actor,reason:""};
}