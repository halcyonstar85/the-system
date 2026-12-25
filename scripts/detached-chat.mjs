/** Reconcile only the detached log. Never repost or evaluate a roll. */
export function watchDetachedChat({root, messages, render, delay=350}) {
 const pending=new Map();
 function cancel(id){
  clearTimeout(pending.get(id)?.timer);
  pending.delete(id);
 }
 function rows(log,id){
  return Array.from(log.children).filter(row=>row.dataset.messageId===id);
 }
 function queue(message,refresh=false){
  const id=message?.id, el=root();
  if(!id||!el)return;
  const job={refresh:refresh||pending.get(id)?.refresh};
  cancel(id);
  pending.set(id,job);
  const active=()=>pending.get(id)===job&&root()===el;
  async function reconcile(){
   if(!active())return;
   const log=el.querySelector(".chat-log, #chat-log")??el.querySelector("[data-message-id]")?.parentElement;
   if(!log)return;
   const current=messages().get(id);
   const existing=rows(log,id);
   if(!current?.visible){
    for(const row of existing)row.remove();
    return;
   }
   for(const duplicate of existing.slice(1))duplicate.remove();
   const old=existing[0];
   if(old&&!job.refresh&&!current.rolls?.length)return;
   const card=await render(current);
   if(!card||!active()||!el.contains(log)||messages().get(id)!==current||!current.visible)return;
   const [live,...duplicates]=rows(log,id);
   for(const duplicate of duplicates)duplicate.remove();
   const content=row=>(row.querySelector(".message-content")??row).textContent.trim();
   if(live&&content(live)===content(card)&&!live.hidden&&live.style.display!=="none")return;
   const scroll=log.closest(".chat-scroll")??log;
   const pinned=scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<32;
   if(live)live.replaceWith(card);
   else {
    // A slower attack render can finish after its separate damage card.
    const order=messages().contents;
    const index=order.indexOf(current);
    if(index<0)return;
    const later=new Set(order.slice(index+1).map(m=>m.id));
    const next=Array.from(log.children).find(row=>later.has(row.dataset.messageId));
    log.insertBefore(card,next??null);
   }
   if(pinned)scroll.scrollTop=scroll.scrollHeight;
  }
  function run(last){
   reconcile().catch(error=>console.warn("the-system | Detached chat refresh failed",error)).finally(()=>{
    if(pending.get(id)!==job)return;
    if(last||!active())cancel(id);
    else job.timer=setTimeout(()=>run(true),delay*5);
   });
  }
  job.timer=setTimeout(()=>run(false),delay);
 }
 function remove({id}){
  cancel(id);
  const log=root()?.querySelector(".chat-log, #chat-log");
  if(log)for(const row of rows(log,id))row.remove();
 }
 return {queue,remove};
}
