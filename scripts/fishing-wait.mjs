// Wait before requesting a GM-authoritative resource roll. Cancellation cannot
// reserve a node, consume bait or advance the random fishing table.
export function fishingWaitMs(random=Math.random){return 3000+Math.floor(Math.max(0,Math.min(1,random()))*17000);}
export function waitForBite(session,ms=fishingWaitMs()){
 return new Promise(resolve=>{
  let settled=false,timer;
  const finish=ok=>{if(settled)return;settled=true;clearTimeout(timer);session.cancel=null;session.phase=ok?"resolving":"cancelled";resolve(ok);};
  session.phase="waiting";session.cancel=()=>finish(false);
  timer=setTimeout(()=>finish(true),ms);
 });
}
export function usesFishingBait(result){return ["fish","junk","escaped","manual"].includes(result?.kind)||result?.caught===true;}
export function fishingRetrieval(result){return result?.kind==="escaped"?"miss":usesFishingBait(result)?"splash":"empty";}

// Successful catches have already been confirmed before the reward summary.
export function retrieveBeforeResult(result){return result?.kind==="fish"||result?.kind==="junk"||result?.caught===true;}
