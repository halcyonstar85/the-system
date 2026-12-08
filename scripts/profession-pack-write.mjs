// Batch writes are fast on healthy packs. On failure, re-read before retrying
// individually so partial server success cannot create duplicate generated items.
export async function writeProfessionRows({pack,create,update,ItemClass,keyOf,patchOf,fail}){
 async function write(kind,rows){
  if(!rows.length)return;
  const method=kind==="create"?"createDocuments":"updateDocuments";
  try{
   const docs=await ItemClass[method](rows.map(r=>r.data),{pack:pack.collection});
   if(!Array.isArray(docs)||docs.length!==rows.length)throw Error("Foundry returned "+(docs?.length??0)+" of "+rows.length+" items.");
   return;
  }catch(batchError){
   let existing;
   try{existing=await pack.getDocuments();}
   catch(error){fail(kind+" — unable to re-read after batch failure",error,rows.map(r=>r.name));return;}
   const byKey=new Map(existing.filter(d=>keyOf(d.toObject())).map(d=>[keyOf(d.toObject()),d]));
   const byId=new Map(existing.map(d=>[d.id,d]));
   for(const row of rows){
    try{
     const old=byKey.get(keyOf(row.desired))??(row.data._id?byId.get(row.data._id):null);
     const data=old?patchOf({...old.toObject(),_id:old.id},row.desired):row.desired;
     if(!data)continue;
     if(!old&&kind==="update")throw Error("Existing item disappeared after batch failure.");
     const docs=await ItemClass[old?"updateDocuments":"createDocuments"]([data],{pack:pack.collection});
     if(!Array.isArray(docs)||docs.length!==1)throw Error("Foundry did not confirm the item write.");
    }catch(error){fail(kind+" "+row.name,error,[row.name]);}
   }
  }
 }
 await write("create",create.map(data=>({data,desired:data,name:data.name})));
 await write("update",update);
}
