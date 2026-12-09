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

// Character creation uses the selected ancestry image as a durable fallback.
export async function initializeCreatorToken(actor,art){
 try{
  if(!art||!actor?.isOwner||!game.settings.get("the-system","tokenizerIntegration"))return false;
  const module=game.modules.get("tokenizer-2");
  const api=module?.active?(module.api??globalThis.Tokenizer2):null;
  if(typeof api?.tokenize!=="function")return false;
  // Respect upload permissions and the world's approval policy.
  if(!game.user.isGM&&(!game.user.can("FILES_UPLOAD")||typeof api.saveNeedsApproval!=="function"||await api.saveNeedsApproval(game.user)))return false;
  const result=await api.tokenize(actor,{portraitSrc:art,useActorImg:true,filename:"SIDE-"+actor.id,updateActor:false});
  if(!result?.prototypeToken||!result.prototypeToken["prototypeToken.texture.src"])return false;
  await actor.update({...result.prototypeToken,...(result.layers?{"flags.tokenizer-2.layerStack":result.layers}:{})});
  return true;
 }catch(error){
  console.warn("the-system: automatic token generation failed; retained ancestry art",error);
  return false;
 }
}
