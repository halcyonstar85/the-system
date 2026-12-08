const ACTIVITY_ID="tsCraftedUse0001";
export function craftedConsumableActivity(name="Consume"){
 return {_id:ACTIVITY_ID,type:"utility",name,activation:{type:"action",value:1},consumption:{targets:[{type:"itemUses",target:"",value:"1"}]},target:{affects:{type:"self"},template:{type:""}},range:{units:"self"}};
}
export function prepareCraftedConsumable(data,food=false){
 if(data.type!=="consumable"||data.flags?.["the-system"]?.consumable)return data;
 const sys=data.system??={};
 if(food)sys.type={...sys.type,value:"food"};
 else sys.type??={value:"other"};
 sys.uses??={max:"1",spent:0,autoDestroy:true};
 if(!Object.keys(sys.activities??{}).length)sys.activities={[ACTIVITY_ID]:craftedConsumableActivity(food?"Eat":"Use")};
 return data;
}
export function isGeneratedConsumption(activities){
 const entries=Object.entries(activities??{});
 return entries.length===0||entries.length===1&&entries[0][0]===ACTIVITY_ID&&entries[0][1]?.type==="utility"&&entries[0][1]?.consumption?.targets?.length===1&&entries[0][1].consumption.targets[0].type==="itemUses"&&String(entries[0][1].consumption.targets[0].value)==="1";
}
