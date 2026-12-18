import {adaptPartyLayout} from "./party-layout.mjs";
const ID="compact-character-sheet";
let applying=Promise.resolve();
function capture(){
 const snapshot={revision:foundry.utils.randomID(16),width:innerWidth,height:innerHeight,hud:{},sidebar:{},chat:{}};
 Hooks.callAll("ccsCaptureLayout",snapshot);
 return snapshot;
}
function adapt(snapshot){
 const copy=foundry.utils.deepClone(snapshot),sx=innerWidth/Math.max(1,snapshot.width),sy=innerHeight/Math.max(1,snapshot.height),scale=Math.min(sx,sy);
 function geometry(p,isToolbar=false){
 if(!p||!Number.isFinite(p.left)||!Number.isFinite(p.top))return p;
 const q={...p,left:p.left*sx,top:p.top*sy};
 if(isToolbar)q.scale=Math.max(.55,Math.min(2.2,(Number(p.scale)||1)*scale));
 else{if(p.width)q.width=p.width*sx;if(p.height)q.height=p.height*sy;}
 return q;
 }
 for(const [k,p] of Object.entries(copy.hud??{}))copy.hud[k]=geometry(p,true);
 for(const [k,p] of Object.entries(copy.sidebar??{}))copy.sidebar[k]=geometry(p,k==="toolbar");
 copy.chat=geometry(copy.chat);
 if(copy.party)copy.party=adaptPartyLayout(copy.party,sx,sy);
 // Preserve a toolbar stacked directly above the chat window, including on a smaller display.
 const t=snapshot.sidebar?.toolbar,c=snapshot.chat;
 if(t?.width&&t.height&&c?.width&&Math.abs(t.top+t.height-c.top)<32&&Math.abs(t.left-c.left)<48){
 copy.sidebar.toolbar.left=copy.chat.left+(t.left-c.left)*sx;
 copy.sidebar.toolbar.top=copy.chat.top-t.height*scale+(t.top+t.height-c.top)*sy;
 }
 return copy;
}
export async function publishGMLayout(){
 if(!game.user.isGM)throw Error("GM only.");
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Publish HUD Layout"},content:"<p>Replace all players’ HUD positions, sizes and orientations with your current layout? Players can customize them afterward.</p>"}))return;
 await game.settings.set(ID,"publishedLayout",capture());ui.notifications.info("HUD layout published to all players.");
}
function receive(snapshot){
 if(!game.ready||game.user.isGM||!snapshot?.revision)return;
 applying=applying.catch(console.error).then(async()=>{
 if(game.settings.get(ID,"lastPublishedLayout")===snapshot.revision)return;
 Hooks.callAll("ccsApplyLayout",adapt(snapshot));
 await game.settings.set(ID,"lastPublishedLayout",snapshot.revision);
 ui.notifications.info("GM HUD layout applied.");
 });
}
Hooks.once("init",()=>{
 game.settings.register(ID,"publishedLayout",{scope:"world",config:false,type:Object,default:{},onChange:receive});
 game.settings.register(ID,"lastPublishedLayout",{scope:"client",config:false,type:String,default:""});
 const Base=foundry.applications.api.ApplicationV2;
 class PublishLayout extends Base{
 static DEFAULT_OPTIONS={id:"ccs-publish-layout",window:{title:"Push HUD Layout to Players"},position:{width:400}};
 async _renderHTML(){const node=document.createElement("div");node.style.padding="12px";node.innerHTML='<p>Replace player HUD positions, sizes and orientations with your current layout. Players can still customize their layout afterward. Personal feature toggles and macro assignments are not changed.</p><button type="button"><i class="fas fa-share"></i> Push Layout to All Players</button>';const b=node.querySelector("button");b.onclick=async()=>{if(!game.user.isGM)return;b.disabled=true;try{await game.settings.set(ID,"publishedLayout",capture());ui.notifications.info("HUD layout published to all players.");await this.close();}catch(e){console.error(ID,e);ui.notifications.error("Could not publish HUD layout.");b.disabled=false;}};return node;}
 _replaceHTML(result,content){content.replaceChildren(result);}
 }
 game.settings.registerMenu(ID,"publishLayout",{name:"GM HUD Layout",label:"Push HUD Layout to Players",hint:"Share your current floating interface arrangement with all players.",icon:"fas fa-share",type:PublishLayout,restricted:true});
});
Hooks.once("ready",()=>{Object.assign(game.modules.get(ID).api??={},{publishGMLayout});receive(game.settings.get(ID,"publishedLayout"));});
