// Actor and map token use the same close-up. The original image stays
// independent as equipment artwork and remains the creator's full-body art.
const ROOT="modules/the-system/assets/";
const BUNDLED=new Set(["aarakocra","aasimar","air-genasi","astral-elf","black-dragonborn","blue-dragonborn","bronze-dragonborn","bugbear","cavis","changeling","chromatic-dragonborn","deep-gnome","dragonborn","drow","drow-half-elf","duergar","dwarf","earth-genasi","eladrin","eladrin-half-elf","elf","emerald-dragonborn","fairy","firbolg","fire-genasi","forest-gnome","gem-dragonborn","genasi","ghostwise-halfling","gith","gnome","goblin","goliath","green-dragonborn","groakii","hadozee","half-elf","half-orc","halfling","harengon","hexblood","high-elf","high-half-elf","hill-dwarf","hobgoblin","human","kalashtar","kenku","kobold","leonin","lightfoot-halfling","lizardfolk","lottle","loxodon","mark-of-healing-halfling","mark-of-hospitality-halfling","mark-of-scribing-gnome","mark-of-warding-dwarf","metallic-dragonborn","minotaur","moon-elf","mountain-dwarf","orc","owlin","plasmoid","raccling","rock-gnome","satyr","scourge-aasimar","sea-elf","shadar-kai","shadar-kai-half-elf","shifter","silver-dragonborn","stout-halfling","sun-elf","tabaxi","thri-kreen","tiefling","tortle","triton","variant-human","vedalken","warforged","water-genasi","white-dragonborn","winter-elf","wood-elf","wood-half-elf","yuan-ti-pureblood"]);
export function creatorArtwork(source){
 if(typeof source!=="string"||!source.trim())return {portrait:null,token:null,equipment:null};
 const prefix=ROOT+"race-portraits/",key=source.startsWith(prefix)&&source.endsWith(".webp")?source.slice(prefix.length,-5):null;
 const portrait=key&&BUNDLED.has(key)?ROOT+"race-busts/"+key+".svg":source;
 return {portrait,token:portrait,equipment:source};
}

// These busts are tightly cropped, not padded dynamic-ring subject assets.
// Let Foundry fit the entire ring and background using the standard token image.
export function isBundledBust(path){
 const prefix=ROOT+"race-busts/";
 return typeof path==="string"&&path.startsWith(prefix)&&path.endsWith(".svg")&&BUNDLED.has(path.slice(prefix.length,-4));
}
export function creatorPrototypeToken(art){
 const src=art?.token;
 return {actorLink:true,...(src?{texture:{src,...(isBundledBust(src)?{fit:"contain"}:{})},ring:{enabled:true,colors:{ring:null,background:null},subject:{texture:null,scale:1}}}:{})};
}
// Clear old bundled subjects on manual image changes, unless explicitly overridden.
export function syncCreatorRingSubject(current,changes,prefix=""){
 const old=current?.texture?.src;
 if(!isBundledBust(old)||current?.ring?.subject?.texture!==old)return;
 const read=path=>Object.hasOwn(changes,path)?changes[path]:path.split(".").reduce((value,key)=>value?.[key],changes);
 const key=prefix+"texture.src",next=read(key);
 if(typeof next!=="string"||next===old||read(prefix+"ring.subject.texture")!==undefined)return;
 const subject=null,scale=1;
 if(Object.hasOwn(changes,key)){
  changes[prefix+"ring.subject.texture"]=subject;
  if(read(prefix+"ring.subject.scale")===undefined)changes[prefix+"ring.subject.scale"]=scale;
 }else{
  const target=prefix?(changes.prototypeToken??={}):changes;
  const ring=target.ring??={},data=ring.subject??={};
  data.texture=subject;
  if(read(prefix+"ring.subject.scale")===undefined)data.scale=scale;
 }
}

// Only repair the exact legacy creator configuration; leave hand-edited art and rings alone.
export function legacyCreatorRingRepair(token,prefix=""){
 const src=token?.texture?.src,subject=token?.ring?.subject;
 if(!isBundledBust(src)||!token?.ring?.enabled||subject?.texture!==src||!Number.isFinite(subject?.scale)||Math.abs(subject.scale-2/3)>0.005)return null;
 return {[prefix+"texture.fit"]:"contain",[prefix+"ring.subject.texture"]:null,[prefix+"ring.subject.scale"]:1};
}
