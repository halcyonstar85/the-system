// Foundry may return [] for a no-op. Verify persisted documents before retrying.
export async function writeProfessionRows({pack,create,update,ItemClass,keyOf,patchOf,fail}){
 const options={pack:pack.collection};
 async function read(){
  const docs=await pack.getDocuments(),byId=new Map(),byKey=new Map();
  for(const doc of docs){const data={...doc.toObject(),_id:doc.id},key=keyOf(data);byId.set(doc.id,data);if(key)byKey.set(key,data);}
  return {byId,byKey};
 }
 function remaining(snapshot,row){const existing=(row.data._id?snapshot.byId.get(row.data._id):null)??snapshot.byKey.get(keyOf(row.desired));return {existing,patch:existing?patchOf(existing,row.desired):row.desired};}
 async function write(kind,rows){
  if(!rows.length)return;
  const method=kind==="create"?"createDocuments":"updateDocuments";
  let batchError;
  try{const docs=await ItemClass[method](rows.map(r=>r.data),options);if(Array.isArray(docs)&&docs.length===rows.length)return;batchError=Error("Foundry returned "+(docs?.length??0)+" of "+rows.length+" items.");}catch(error){batchError=error;}
  let snapshot;
  try{snapshot=await read();}catch(error){fail(kind+" — unable to re-read after batch write",error,rows.map(r=>r.name));return;}
  const retry=new Map();
  for(const row of rows){
   const {existing,patch}=remaining(snapshot,row);
   if(!patch)continue;
   if(!existing&&kind==="update"){fail(kind+" "+row.name,Error("Existing item disappeared after batch write."),[row.name]);continue;}
   try{
    // Bypass diff elimination, retaining recursive merging. No delete/recreate.
    const docs=await ItemClass[existing?"updateDocuments":"createDocuments"]([patch],existing?{...options,diff:false,recursive:true}:options);
    if(!Array.isArray(docs)||docs.length!==1)retry.set(row,Error("Foundry did not return a confirmation."));
   }catch(error){retry.set(row,error);}
  }
  if(!retry.size)return;
  try{snapshot=await read();}catch(error){for(const [row] of retry)fail(kind+" "+row.name,error,[row.name]);return;}
  for(const [row,error] of retry){
   const {existing,patch}=remaining(snapshot,row);
   if(!patch)continue;
   const fields=existing?Object.keys(patch).filter(k=>k!=="_id").join(", "):"item missing";
   fail(kind+" "+row.name,Error((error?.message??String(error))+" Unsaved fields: "+fields+". Initial batch: "+(batchError?.message??String(batchError))),[row.name]);
  }
 }
 await write("create",create.map(data=>({data,desired:data,name:data.name})));
 await write("update",update);
}
