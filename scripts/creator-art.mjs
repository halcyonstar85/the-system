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
