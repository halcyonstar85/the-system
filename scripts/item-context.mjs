const ROWS=".ccs-bag-card,.ccs-cs-inventory-row,.ccs-gear-slot";
const ITEM_ACTIONS=new Set(["item","useitem","gearitem","activity","basicattack","equip","attune","prepare","deleteitem","spellchat"]);
let openMenu;

export function itemContextTarget(actor,target){
 const button=target?.closest?.("button[data-do]")??target?.closest?.(ROWS)?.querySelector("button[data-do]");
 if(!button)return null;
 const [action,id]=button.dataset.do.split(":");
 const item=ITEM_ACTIONS.has(action)?actor.items.get(id):null;
 return item?{item,button}:null;
}

function closeMenu(){
 const menu=openMenu;
 openMenu=null;
 menu?.close();
}

function displayMenu(root,anchor,event,actions){
 closeMenu();
 const doc=root.ownerDocument,view=doc.defaultView;
 const menu=doc.createElement("div");
 menu.className="ccs-item-context";
 menu.setAttribute("role","menu");
 menu.setAttribute("aria-label","Item actions");
 const controller=new AbortController(),signal=controller.signal;
 const observer=new view.MutationObserver(()=>{
  if(!menu.isConnected||!root.isConnected||!anchor.isConnected)closeMenu();
 });
 openMenu={close(){controller.abort();observer.disconnect();menu.remove();}};
 const buttons=[];
 for(const action of actions){
  const use=action.onClick??action.callback;
  if(typeof use!=="function")continue;
  try{
   const visible=action.visible??action.condition??true;
   if(typeof visible==="function"?!visible(anchor):!visible)continue;
  }catch(error){console.warn("compact-character-sheet","Item menu option",error);continue;}
  const button=doc.createElement("button");
  button.type="button";
  button.setAttribute("role","menuitem");
  const icon=doc.createElement("i");
  icon.className=/^[\w -]+$/.test(action.icon??"")?action.icon:"fa-solid fa-circle";
  icon.setAttribute("aria-hidden","true");
  button.append(icon,doc.createTextNode(game.i18n.localize(action.label??action.name??"Action")));
  button.addEventListener("click",async click=>{
   click.stopPropagation();
   closeMenu();
   try{if(action.onClick)await action.onClick(click,anchor);else await action.callback(anchor);}
   catch(error){console.error("compact-character-sheet","Item menu",error);ui.notifications.error(error.message);}
  });
  menu.append(button);
  buttons.push(button);
 }
 if(!buttons.length){closeMenu();return;}
 event.preventDefault();
 event.stopPropagation();
 doc.body.append(menu);
 const box=menu.getBoundingClientRect(),origin=anchor.getBoundingClientRect();
 const x=event.clientX||origin.left,y=event.clientY||origin.bottom;
 menu.style.left=Math.max(4,Math.min(x,view.innerWidth-box.width-4))+"px";
 menu.style.top=Math.max(4,Math.min(y,view.innerHeight-box.height-4))+"px";
 doc.addEventListener("pointerdown",e=>{if(!menu.contains(e.target))closeMenu();},{capture:true,signal});
 doc.addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeMenu();anchor.focus();return;}
  if(e.key==="Tab"){closeMenu();return;}
  const current=buttons.indexOf(doc.activeElement);
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
   e.preventDefault();
   const offset=e.key==="ArrowDown"?1:-1;
   buttons[(current+offset+buttons.length)%buttons.length].focus();
  }
 },{capture:true,signal});
 view.addEventListener("resize",closeMenu,{signal});
 observer.observe(doc.body,{subtree:true,childList:true});
 buttons[0].focus({preventScroll:true});
}

function standardActions(actor,item,controls){
 const s=item.system,owned=!!(actor.isOwner&&item.isOwner);
 const actions=[];
 const add=(label,icon,onClick,visible=true)=>actions.push({label,icon:"fa-solid fa-"+icon,onClick,visible});
 add("Open Item Sheet","book-open",()=>item.sheet?.render({force:true}));
 add("Display in Chat","comment",()=>item.displayCard(),typeof item.displayCard==="function");
 if(owned){
  if(s.activities?.size||item.type==="consumable")add(item.type==="spell"?"Cast Spell":item.type==="feat"?"Use Ability":"Use Item","dice-d20",event=>controls.use(item,event));
  if("equipped" in s)add(s.equipped?"Unequip":"Equip","shield-halved",()=>controls.equip(item));
  if(s.attunement&&(game.user.isGM||s.identified!==false))add(s.attuned?"Unattune":"Attune","link",()=>controls.attune(item));
  if(item.type==="spell"&&s.level>0&&s.canPrepare&&s.prepared!==2&&!item.getFlag?.("dnd5e","cachedFor")){
   add(s.prepared?"Unprepare":"Prepare","check",()=>item.update({"system.prepared":s.prepared?0:1}));
  }
  if(actor.concentration?.items?.has(item)&&typeof actor.endConcentration==="function"){
   add("Break Concentration","bolt",()=>actor.endConcentration(item));
  }
  if(typeof actor.system.addFavorite==="function"&&typeof actor.system.hasFavorite==="function"){
   const id=foundry.utils.buildRelativeUuid(item,actor);
   const favorite=actor.system.hasFavorite(id);
   add(favorite?"Remove Favorite":"Favorite","bookmark",()=>favorite?actor.system.removeFavorite(id):actor.system.addFavorite({type:"item",id}));
  }
  if(item.canDuplicate!==false&&typeof item.clone==="function")add("Duplicate","copy",()=>item.clone({name:"Copy of "+item.name},{save:true,addSource:true}));
  if(item.canDelete!==false&&typeof item.deleteDialog==="function")add("Delete","trash",()=>item.deleteDialog());
 }
 return actions;
}

export function installItemContext(root,actor,controls){
 root.addEventListener("contextmenu",event=>{
  if(event.defaultPrevented||event.target?.closest?.(".ccs-gear-portrait"))return;
  const effectRow=event.target?.closest?.("[data-ccs-effect]");
  if(effectRow&&root.contains(effectRow)){
   const effect=[...actor.allApplicableEffects()].find(row=>row.uuid===effectRow.dataset.ccsEffect);
   if(actor.isOwner&&effect?.isOwner)displayMenu(root,effectRow.querySelector("button")??effectRow,event,[{
    label:effect.disabled?"Enable Effect":"Disable Effect",
    icon:"fa-solid fa-toggle-on",
    onClick:()=>effect.update({disabled:!effect.disabled})
   }]);
   return;
  }
  const target=itemContextTarget(actor,event.target);
  if(!target||!root.contains(target.button))return;
  const {item,button}=target;
  const actions=standardActions(actor,item,controls);
  button.dataset.itemId=item.id;
  Hooks.callAll("dnd5e.getItemContextOptions",item,actions);
  displayMenu(root,button,event,actions);
 });
}
