import {spellOwner,restriction} from "./spell-preparation.mjs";
function details(i,act,esc){
 const t=i.system,base=i.labels??{},l=act?.labels??{},m=t.materials;
 const fields=[base.components?.vsm,l.target||base.target,l.toHit||base.toHit?("Attack "+(l.toHit||base.toHit)):"",
  act?.save?.dc?.value?("DC "+act.save.dc.value+" "+Array.from(act.save.ability??[]).join("/").toUpperCase()):"",
  ...(l.damage??base.damages??[]).map(d=>d.label||d.formula),act?.activation?.condition];
 const material=t.properties?.has("material")&&[m?.value,m?.cost?m.cost+" gp":"",m?.consumed?"consumed":""].filter(Boolean).join(" · ");
 return '<div class="codex-facts">'+[...new Set(fields.filter(x=>typeof x==="string"&&x.trim()))].map(v=>'<span>'+esc(v)+'</span>').join("")+'</div>'+(material?'<p class="codex-material">Material · '+esc(material)+'</p>':"");
}
const schools=["abj","con","div","enc","evo","ill","nec","trs"];
export function spellSlots(item,spells){
 const t=item.system;
 if(!t.level||t.canScale===false||["innate","atwill"].includes(t.method))return [];
 return Object.entries(spells??{}).filter(([k,v])=>/^(spell[1-9]|pact)$/.test(k)&&v?.max>0&&Number(v.level??k.slice(5))>=t.level);
}
export function mountCodex(w){
 const {root}=w;
 root.classList.add("ts-codex");
 root.querySelector(".ccs-bag-grid").outerHTML='<div class="codex-pages"><div class="codex-list"></div><article class="codex-detail"></article></div>';
 w.folds=new Set();
 const head=root.querySelector("header"),brand=head.querySelector("span"),tools=root.querySelector(".ccs-bag-tools");
 brand.className="codex-brand";
 brand.innerHTML='<strong>Spellbook</strong><em></em>';
 const name=brand.querySelector("em");
 name.textContent=name.title=w.actor.name;
 const rail=document.createElement("section");
 rail.className="codex-resources";
 rail.append(root.querySelector(".ccs-spell-slots"));
 brand.after(rail);
 const search=tools.querySelector("input[type=search]"),box=document.createElement("label");
 box.className="codex-search";box.innerHTML='<i class="fas fa-magnifying-glass" aria-hidden="true"></i>';
 search.before(box);box.append(search);
 const prepared=tools.querySelector(".ccs-spell-prepared");
 prepared.replaceChildren(prepared.querySelector("input"),"Prepared");
 prepared.title="Show prepared and available spells";
 const summary=document.createElement("div");
 summary.className="codex-summary";tools.after(summary);
 summary.append(root.querySelector(".ts-preparation"),root.querySelector(".ccs-spell-count"));
}
export function paintCodex(w,shown,items,{btn,esc,icon,label,abilityArtwork,isFavorite}){
 const {root,actor:a}=w,list=root.querySelector(".codex-list"),detail=root.querySelector(".codex-detail");
 const slotRail=root.querySelector(".ccs-spell-slots");
 slotRail.classList.toggle("many",slotRail.childElementCount>3||slotRail.querySelectorAll("button").length>14);
 const levels=new Set(items.map(i=>String(i.system.level)));
 for(const b of root.querySelectorAll(".ccs-spell-filters button")){
  const k=b.dataset.do.split(":")[1];b.hidden=k!=="all"&&!levels.has(k)&&k!==w.level;
 }
 const selected=shown.find(i=>i.id===w.chosen)??shown[0];
 if(selected?.id!==w.chosen){w.chosen=selected?.id;w.castKey=null;detail.scrollTop=0;}
 const row=i=>{
  const t=i.system,ready=t.prepared>0,blocked=ready?"":restriction(i,spellOwner(i,w.pools));
  return '<div class="codex-row '+(i===selected?"current":"")+'">'+
   btn("item:"+i.id,i.name,'<img loading="lazy" src="'+esc(abilityArtwork(i))+'" alt=""><span>'+esc(i.name)+'</span>'+
   (t.properties?.has("ritual")?'<small title="Ritual">R</small>':"")+(t.properties?.has("concentration")?'<small title="Concentration">C</small>':""),'data-choose aria-pressed="'+(i===selected)+'"')+
   (t.level&&t.canPrepare&&t.prepared!==2?btn("prepare:"+i.id,ready?"Unprepare":blocked||"Prepare",icon(ready?"check":blocked?"lock":"plus"),(blocked?"disabled ":"")+'aria-pressed="'+ready+'"'):t.prepared===2?icon("lock"):"")+'</div>';
 };
 const group=(key,name,rows)=>!rows.length?"":btn("fold:"+key,name,esc(name)+'<span></span><i class="fas fa-angle-'+(w.folds.has(key)?"right":"down")+'"></i>','class="codex-group" aria-expanded="'+!w.folds.has(key)+'"')+(w.folds.has(key)?"":rows.map(row).join(""));
 const scroll=list.scrollTop;
 if(w.keepList){
  for(const b of list.querySelectorAll("[data-choose]")){
   const active=b.dataset.do==="item:"+selected?.id;
   b.setAttribute("aria-pressed",String(active));b.parentElement.classList.toggle("current",active);
  }
 }else list.innerHTML=group("fav","Favorites",shown.filter(i=>isFavorite(a,i)))+[...new Set(shown.map(i=>i.system.level))].map(n=>group(String(n),n?"Level "+n:"Cantrips",shown.filter(i=>i.system.level===n))).join("")||"<p>No spells found.</p>";
 list.scrollTop=scroll;
 const i=selected,rev=w.rev=(w.rev??0)+1;
 if(!i){detail.innerHTML="<p>Select another filter to see spells.</p>";return;}
 const t=i.system,act=t.activities?.find(v=>v.canUse)??t.activities?.contents?.[0],labels=act?.labels??{},base=i.labels??{};
 const school=label(CONFIG.DND5E.spellSchools?.[t.school]??t.school);
 const stats=[["hourglass-half",labels.activation||base.activation],["crosshairs",labels.range||base.range],["clock",labels.duration||base.duration]].map(([ic,v])=>'<span>'+icon(ic)+' '+esc(v||"—")+'</span>').join("");
 const slots=(t.activities?.filter(v=>v.canUse)?.length??0)>1?[]:spellSlots(i,a.system.spells);
 const key=slots.find(([k,v])=>k===w.castKey&&v.value>0)?.[0]??slots.find(([k,v])=>v.value>0&&k===(t.method==="pact"?"pact":"spell"+t.level))?.[0];
 w.castKey=key;
 const pool=spellOwner(i,w.pools),ritual=pool?.key==="wizard"&&t.properties?.has("ritual")&&t.level<=pool.max;
 const warning=restriction(i,pool,true);
 const blocked=warning&&!ritual;
 const pick=slots.length&&!warning?'<div class="codex-level"><div>Cast at Level</div><nav>'+slots.map(([k,v])=>btn("slotchoice:"+k,"Use "+k,k==="pact"?"Pact "+v.level:k.slice(5),'aria-pressed="'+(key===k)+'" '+(key===k?'class="active" ':"")+(v.value>0?"":"disabled"))).join("")+'</nav></div>':"";
 const fav=isFavorite(a,i),art=schools.includes(t.school)?t.school:"evo";
 const top=detail.querySelector(".codex-copy")?.scrollTop??0;
 detail.innerHTML='<div class="codex-art" style="background-image:linear-gradient(transparent 25%,#071423 99%),url(modules/the-system/assets/spellbook/'+art+'.webp)"><h2>'+esc(i.name)+'</h2><em>'+esc([t.level?"Level "+t.level:"Cantrip",school,t.properties?.has("ritual")?"Ritual":"",t.properties?.has("concentration")?"Concentration":""].filter(Boolean).join(" · "))+'</em></div>'+
 '<div class="codex-stats">'+stats+'</div><div class="codex-copy">'+details(i,act,esc)+'<div class="codex-description"></div></div>'+(blocked?'<div class="codex-warning">'+esc(warning)+'</div>':pick)+
 '<footer>'+btn("codexfav:"+i.id,fav?"Remove favorite":"Favorite",icon("star"),fav?'class="active"':"")+btn("item:"+i.id,"Spell description",icon("book-open"))+
 btn("useitem:"+i.id,"Cast "+i.name,'<span>'+(warning&&ritual?"Ritual":"Cast Spell")+'</span>','class="codex-cast" '+(blocked?"disabled":""))+btn("spellchat:"+i.id,"Display in chat",icon("comment"))+btn("deleteitem:"+i.id,"Remove spell",icon("trash"))+'</footer>';
 const copy=detail.querySelector(".codex-copy"),description=copy.querySelector(".codex-description");
 const html=t.description?.value||"<p>No description available.</p>";
 const render=async()=>{
  try{
   const enriched=await foundry.applications.ux.TextEditor.implementation.enrichHTML(html,{secrets:i.isOwner,relativeTo:i,rollData:i.getRollData()});
   if(rev===w.rev){description.innerHTML=enriched;copy.scrollTop=top;}
  }catch{description.textContent="Open the spell description for details.";}
 };
 void render();
}
