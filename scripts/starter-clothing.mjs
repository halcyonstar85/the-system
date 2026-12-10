// Standard issue clothing, independent of class or background advancement.
export function sideJumpsuitData(){
 return {name:"S.I.D.E. Jumpsuit",type:"equipment",img:"modules/the-system/assets/side-jumpsuit.svg",effects:[],system:{identifier:"side-jumpsuit",description:{value:"<p>A plain, standard-issue jumpsuit provided by S.I.D.E. upon registration. It offers no armor protection, magical properties, or mechanical benefits.</p>"},type:{value:"clothing"},quantity:1,equipped:true,attuned:false,attunement:"",armor:{value:0,magicalBonus:""},strength:0,properties:[],activities:{},weight:{value:0},price:{value:0,denomination:"gp"}},flags:{"the-system":{starterClothing:true,gearSlot:"body"}}};
}
export async function grantSideJumpsuit(actor){
 const existing=actor.items.find(item=>item.getFlag("the-system","starterClothing")===true);
 if(existing)return existing;
 const [item]=await actor.createEmbeddedDocuments("Item",[sideJumpsuitData()]);
 if(!item)throw Error("S.I.D.E. Jumpsuit could not be issued.");
 return item;
}
