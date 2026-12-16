// Consumable fishing aids are distinct from bait, rods and the d100 catch roll.
export function fishingBobber(item){
 if(item?.type!=="consumable"||!Number.isSafeInteger(Number(item.system?.quantity))||Number(item.system.quantity)<1||item.system?.identified===false)return null;
 const f=item.flags?.["the-system"]??{};
 const match=String(item.name??"").trim().match(/^(?:(.+?) )?Fishing Bobber$/i);
 if(!match&&!f.fishingBobber)return null;
 const id=item.id??item._id;if(!id)return null;
 return {id,name:item.name,img:item.img,quantity:Number(item.system.quantity)};
}
// One optional bobber per individual check. Both choices are legal; use the
// original check on dismissal. The caller supplies the existing atomic take.
export async function applyFishingBobber({total,mod,items,choose,roll,consume}){
 if(!choose||!consume)return total;
 const options=Array.from(items??[]).map(i=>({item:i,bobber:fishingBobber(i)})).filter(x=>x.bobber);
 if(!options.length)return total;
 const picked=await choose({kind:"bobber",name:"Fishing Check",subtitle:"Optional fishing aid",total,choices:options.map(x=>x.bobber)});
 const selected=options.find(x=>x.bobber.id===picked);
 if(!selected||!fishingBobber(selected.item))return total;
 consume(selected.item,1);
 const extra=await roll("1d20 + @mod",mod,selected.bobber.name+" — Additional Fishing Check");
 const choice=await choose({kind:"bobber-result",name:selected.bobber.name,subtitle:"Choose your fishing check",original:total,extra});
 return choice==="extra"?extra:total;
}
