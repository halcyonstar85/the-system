export const LIGHT_DURATION=3600;
export function remainingLight(source,{worldTime=0,turn=null,journalId=null}={}){
 const world=Math.max(0,Number(worldTime)-Number(source.worldTime));
 const dungeon=journalId&&journalId===source.journalId&&Number.isFinite(turn)&&Number.isFinite(source.turn)?Math.max(0,(turn-source.turn)*600):0;
 return Math.max(0,LIGHT_DURATION-Math.max(world,dungeon));
}
export function tokenLightState(base,sources){
 if(!sources.length)return {...base};
 return {...base,bright:Math.max(Number(base.bright)||0,20),dim:Math.max(Number(base.dim)||0,40),angle:360};
}
export const lightSpell=i=>i?.type==="spell"&&Number(i.system?.level)===0&&(/^(light)$/i.test(i.system?.identifier??"")||/^light$/i.test(i.name??""));
