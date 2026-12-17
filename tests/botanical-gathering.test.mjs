import assert from "node:assert/strict";
import {botanicalDC,botanicalYield} from "../scripts/botanical-gathering.mjs";
const plant={rank:6,minimum:2,maximum:5,definition:{rarity:"epic"},chance:0};
for(const [gap,dc] of [[-1,0],[0,0],[1,15],[4,15],[5,20],[9,25],[13,30],[17,35],[21,40],[49,40]]){
 assert.equal(botanicalDC({...plant,rank:50},50-gap),dc);
}
assert.equal(botanicalYield(plant,6,{},null,()=>0).quantity,2);
assert.equal(botanicalYield(plant,6,{},null,()=>.999).quantity,5);
assert.equal(botanicalYield(plant,6,{"2-0":true,"2-3":true,capstone:true},null,()=>.999).quantity,7);
assert.equal(botanicalYield(plant,5,{"2-0":true,"2-3":true,capstone:true},15).quantity,4);
assert.equal(botanicalYield(plant,5,{},14).quantity,0);
assert.equal(botanicalYield(plant,5,{},null).cancelled,true);
assert.equal(botanicalDC(plant,5,{"2-1":5,"2-2":5}),10);
assert.equal(botanicalDC({...plant,definition:{rarity:"common"}},5,{"2-2":true}),15);
assert.equal(botanicalYield({rank:1,quantity:3},1,{},null,()=>0).quantity,3);
