import {tileCenter} from "./map-geometry.mjs";
import {placeNewTile,moveMapTile} from "./map-placement.mjs";
import {botanicalTileArt,markerTileDefaults} from "./resource-node-art.mjs";
import {MATERIAL_LEVELS,rankForMaterialLevel,normalizeBotanicalRank,materialLevelLabel} from "./harvesting-foundation.mjs";
import {INHERENT_PROPERTIES,existingProperties} from "./inherent-properties.mjs";
import {TYPES,FAMILIES,IMAGE,makeNode} from "./botanical-nodes.mjs";
import {MATERIAL_FAMILIES} from "./material-families.mjs";
const ID="the-system",FLAG="botanicalNode";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const select=(name,rows,v)=>'<select name="'+name+'">'+rows.map(([k,n])=>'<option value="'+esc(k)+'" '+(k===v?"selected":"")+'>'+esc(n)+'</option>').join("")+'</select>';
const field=(label,html)=>'<div class="form-group"><label>'+esc(label)+'</label><div class="form-fields">'+html+'</div></div>';
const number=(k,v,min,max)=>'<input name="'+k+'" type="number" value="'+esc(v)+'" min="'+min+'" max="'+max+'" step="1" placeholder="Auto">';
const text=(k,v)=>'<input name="'+k+'" type="text" maxlength="100" value="'+esc(v)+'">';
const flag=t=>t.getFlag(ID,FLAG);
const section=(title,content)=>'<details class="ts-botanical-section"><summary>'+esc(title)+'</summary><div class="ts-botanical-fields">'+content+'</div></details>';
export function sceneBotanicalNodes(scene,{includeHidden=false}={}){if(!scene)return [];const size=Number(scene.grid?.size??100)||100;return [...(scene.tiles??[])].flatMap(t=>{const n=normalizeBotanicalRank(flag(t));return !n?.definition||t.hidden&&!includeHidden?[]:[{...n,id:"plant-tile-"+t.id,tileId:t.id,...(tileCenter(t)??{x:Number(t.x),y:Number(t.y)}),radius:n.radiusGrids*size}];});}
async function ask(title,content,keys,label="Continue"){return foundry.applications.api.DialogV2.wait({window:{title},position:{width:Math.min(560,Math.max(280,innerWidth-24)),height:"auto"},content,buttons:[{action:"ok",label,callback:(_e,b)=>Object.fromEntries(keys.map(k=>[k,b.form.elements[k].type==="checkbox"?b.form.elements[k].checked:b.form.elements[k].value]))},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});}
export async function editBotanicalNodes(){
 if(!game.user.isGM)throw Error("GM only.");const scene=canvas.scene;if(!scene)throw Error("Open a scene first.");
 const nodes=sceneBotanicalNodes(scene,{includeHidden:true}),choice=await ask("Botanical Resource Nodes",field("Node",select("node",[["new","Create new resource"],...nodes.map(n=>[n.tileId,n.name+" · "+n.definition.rarity])],"new"))+field("Action",select("action",[["edit","Create / edit"],["move","Move on map"],["delete","Delete node"]],"edit"))+"<p>New resources are placed directly on the map. Use Move on map to relocate existing resources. Players interact with nearby resource markers.</p>",["node","action"]);if(!choice)return;
 const tile=choice.node==="new"?null:scene.tiles.get(choice.node);if(choice.node!=="new"&&!tile)throw Error("Node no longer exists.");
 if(choice.action==="move")return moveMapTile(scene,tile);
 if(choice.action==="delete"){if(!tile)throw Error("Select an existing node.");if(await foundry.applications.api.DialogV2.confirm({window:{title:"Delete Resource"},content:"<p>Delete "+esc(flag(tile).name)+"?</p>"}))await tile.delete();return;}
 const old=tile?normalizeBotanicalRank(flag(tile)):null,v=old?.settings??{},typeAnswer=await ask("Plant Type",field("Type",select("type",Object.entries(TYPES).map(([k,a])=>[k,a[0]]),v.type??"vegetable")),["type"]);if(!typeAnswer)return;
 const type=typeAnswer.type,t=TYPES[type],families=v.type===type&&Array.isArray(v.families)?v.families:t[1].split(" "),familyKeys=FAMILIES.filter(k=>k!=="botanical"),familyFields=familyKeys.map(k=>'<label style="display:inline-flex;gap:4px;margin:4px"><input type="checkbox" name="f_'+k+'" '+(families.includes(k)?"checked":"")+'>'+esc(MATERIAL_FAMILIES[k])+'</label>').join("");
 const size=Number(scene.grid?.size??100)||100;
 const level=Number(v.materialLevel??old?.definition?.materialLevel??MATERIAL_LEVELS[v.rarity]??0),levels=[0,.125,.25,.5,.75,...Array.from({length:100},(_,i)=>i+1)];
 const levelRows=levels.map(l=>[String(l),"Rank "+rankForMaterialLevel(l)+" (CR "+materialLevelLabel(l)+")"]);
 const identity=field("Name",text("name",old?.name??t[0]))+field("Material level",select("materialLevel",levelRows,String(level)))+"<p>Material level sets rarity, automatic properties and default Harvesting rank. The dropdown shows the Harvesting rank and equivalent CR.</p>";
 const classification="<p>Botanical family is included automatically.</p>"+familyFields;
 const rankOverride=v.rankOverride??"";
 const gathering=field("Minimum yield",number("minimum",old?.minimum??1,1,100))+field("Maximum yield",number("maximum",old?.maximum??3,1,100))+"<p>Harvesting at or below your rank always succeeds. Above your rank, roll Survival for the minimum yield.</p>"+field("Harvesting rank override",number("rank",rankOverride,1,10))+"<p>Leave blank to use the rank shown beside material level.</p>"+field("Total shared attempts",number("uses",old?.uses??1,1,100))+field("Respawn timer (real-world minutes; 0 = off)",number("respawnMinutes",old?.respawnMinutes??0,0,525600))+field("Radius (grid squares)",number("radiusGrids",old?.radiusGrids??2,1,20))+field("Required talent",select("talent",[["","None"],["2-0","Plant Lore"],["2-1","Rare Flora"],["2-2","Careful Gathering"],["2-3","Master Botanist"]],old?.talent??""));
 const prior=existingProperties(old),slots=Math.max(6,prior.rows.length+2),propertyKeys=[],propertyOptions=[["","No property"],...Object.values(INHERENT_PROPERTIES).map(d=>[d.id,d.label])];
 const propertyRows=Array.from({length:slots},(_,i)=>{const row=prior.rows[i]??{},k="prop"+i;propertyKeys.push(k,k+"Value",k+"Minutes");return '<div class="ts-inherent-row">'+select(k,propertyOptions,row.id??"")+'<div class="ts-inherent-values"><label>Value '+number(k+"Value",row.value??"",1,100)+'</label><label>Minutes '+number(k+"Minutes",row.minutes??"",1,1440)+'</label></div></div>';}).join("");
 const properties=field("Property selection",select("propertyMode",[["auto","Automatic from rarity & families"],["custom","Choose specific properties"]],v.propertyMode??(old?"custom":"auto")))+"<p>Common materials have no magical effects. In custom mode, choose effects matching the selected material families. Leave value blank for the default; minutes apply only to timed cooking effects. Resistance and advantage use value 1. Cooking and listed armor/weapon bonuses transfer automatically; alchemy and enchanting effects are recorded for manual use.</p>"+propertyRows+(prior.legacy.length?'<p>Legacy properties: '+prior.legacy.map(p=>esc(p.label)).join("; ")+'</p><label><input type="checkbox" name="preserveLegacy" checked> Retain legacy properties (metadata only)</label>': '<input type="hidden" name="preserveLegacy" value="">');
 const placement=field("Tile image path",text("image",botanicalTileArt(tile?.texture?.src,type)))+field("Hidden from players",'<input type="checkbox" name="hidden" '+(tile?.hidden?"checked":"")+'>');
 const content='<div class="ts-botanical-editor"><div class="ts-botanical-identity">'+identity+'</div><div class="ts-botanical-advanced"><p class="ts-botanical-help">Expand a section to adjust its settings. All fields are saved, including collapsed sections.</p>'+section("Material families",classification)+section("Gathering",gathering)+section("Inherent Properties",properties)+section("Placement",placement)+'</div></div>';
 const keys=["name","materialLevel","minimum","maximum","rank","uses","respawnMinutes","radiusGrids","talent","propertyMode","preserveLegacy",...propertyKeys,"image","hidden",...familyKeys.map(k=>"f_"+k)];
 const answer=await ask("Configure Botanical Resource",content,keys,"Save Resource");if(!answer)return;
 const selected=Array.from({length:slots},(_,i)=>({id:answer["prop"+i],value:answer["prop"+i+"Value"],minutes:answer["prop"+i+"Minutes"]})).filter(p=>p.id);const n=makeNode({...answer,renew:"once",type,families:familyKeys.filter(k=>answer["f_"+k]),properties:selected,legacyProperties:prior.legacy});if(canvas.scene?.id!==scene.id)throw Error("Scene changed.");
 const src=botanicalTileArt(answer.image,type);
 const data={hidden:answer.hidden,texture:{src},...markerTileDefaults(src,tile),flags:{[ID]:{[FLAG]:n}}};if(tile)await tile.update(data);else if(!await placeNewTile(scene,{...data,width:size,height:size},n.name))return;ui.notifications.info("Resource saved: "+n.name);
}
