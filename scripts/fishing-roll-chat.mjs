// Fishing never submits a roll document or inline roll to the chat animation hooks.
export async function evaluateFishingRoll(formula,data={},RollClass=globalThis.Roll){
 return new RollClass(formula,data).evaluate({allowInteractive:false});
}
export async function postFishingRoll(actor,roll,label,{whisper,chat=globalThis.ChatMessage}={}){
 if(!roll)return;
 // Render the already evaluated result; do not roll again or pass a rolls array.
 const content=await roll.render();
 const data={speaker:chat.getSpeaker({actor}),flavor:label,content,flags:{"dice-so-nice":{skip:true},"the-system":{fishingRoll:true}},...(whisper?{whisper:[...whisper]}:{})};
 return chat.create(data);
}
