// House rules for otherwise valueless, ordinary fishing junk.
// Exact names avoid salvaging quest objects, intact equipment or magical items
// simply because their descriptions happen to mention wood or cloth.
const wood={
 "snapped fishing pole":2,"fallen branch":2,"plank of wood":2,"broken wagon wheel":3,
 "shattered axe haft":1,"bitten canoe paddle":2,"fish bitten oar":2,"small raft (half)":4,
 "toy sailboat (broken)":1,"small coffee table":2,"really cool stick":1,"snapped paintbrush":1,
 "broken spear":1,"longboard":2
};
const cloth={
 "dirty rag":1,"ragged tablecloth":2,"torn piece of tent tarp":3,"personal throw blanket (torn)":2,
 "sodden blanket":2,"soggy bath towel":2,"tattered flag":2,"ship sail":4,
 "formerly fashionable cloak":2,"several yards of silk textile":3,
 "tiny sock":1,"horrible necktie":1,"mangled fishing net":2,"tangled ball of line":1
};
const specialNames=new Set(["ally","bird","happy crab","sea cucumber","free diver","local swimmer","passing boat","rowboat","merfolk","hellfowl","slumbering imp","water sprite with a fishing pole","feeling of dread","sharp tug","twinkling illusion","unfinished mnemonic","frozen body","fish's shadow","giant rust shard","rusted giant’s armor","horned jumping spider","purple nebula jellyfish","living skelefish","tiny fairy house","boot with a fish in it","bag of fish scales","half-eaten fish corpse","fossilized fish","random fish (head only)","wine cask","collection of sea glass","ornate metal box"]);
const norm=s=>String(s??"").trim().toLowerCase();
const coin=(value,denomination)=>({value,denomination});
export const salvageMaterialPrice=id=>["wood","cloth"].includes(id)?coin(5,"cp"):null;
export function fishingJunkPlan(item){
 const s=item?.system??{},name=norm(item?.name),description=String(s.description?.value??"");
 // Nonzero original value always wins. Unknown prices are not zero.
 if(item?.type!=="loot"||s.price?.value==null||s.price.value===""||Number(s.price.value)!==0)return null;
 if(specialNames.has(name)||/^(treasure chest|treasure map)\b/.test(name)||/combat encounter|npc encounter|quest hook|companion|unique and can only|@UUID\[[^\]]*(?:\.Actor\.|JournalEntry)|@UUID\[Actor\.|\[\[\/(?:award|damage|save|check|tool|r)\b|market value[^.]{0,50}(?:varies|roll)/i.test(description))return null;
 if(Object.hasOwn(wood,name))return {material:"wood",quantity:wood[name]};
 if(Object.hasOwn(cloth,name))return {material:"cloth",quantity:cloth[name]};
 if(/compass/.test(name))return {price:coin(5,"sp")};
 if(/^(?:rusted|rusty|dented|broken|cracked|shattered|dissolved|mangled)\b/.test(name)&&/lantern|knife|pickaxe|cauldron|teapot|frying pan|anchor|shield|sword|dagger|turret|cage|bucket|watering can|bow|dulcimer/.test(name))return {price:coin(1,"gp")};
 return {price:coin(5,"cp")};
}
export function priceFishingJunk(data,plan=fishingJunkPlan(data)){
 if(plan?.price){data.system.price={...plan.price};data.flags??={};data.flags["the-system"]??={};data.flags["the-system"].fishingSalvage=true;}
 return data;
}
