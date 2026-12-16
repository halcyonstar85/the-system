import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={once(){}};
const {createActivityTracker,observePromise,trackedCall,wrapMethod,watchFetch,watchXHR}=await import("../scripts/background-loading.mjs");
test("concurrent operations, idempotent cleanup and priority",()=>{
 const t=createActivityTracker();assert.equal(t.snapshot().active,false);
 const a=t.begin("data"),b=t.begin("assets"),c=t.begin("scene");
 assert.deepEqual(t.snapshot(),{active:true,kind:"scene"});c();c();
 assert.deepEqual(t.snapshot(),{active:true,kind:"assets"});b();assert.equal(t.snapshot().kind,"data");a();assert.equal(t.snapshot().active,false);
});
test("original promise and receiver preserved; rejection and sync throws clear activity",async()=>{
 const t=createActivityTracker(),receiver={n:2};let resolve;
 const p=new Promise(r=>resolve=r);const fn=function(x){assert.equal(this,receiver);assert.equal(x,4);return p;};
 assert.equal(trackedCall(fn,receiver,[4],t.begin,"assets"),p);assert.equal(t.snapshot().active,true);resolve(5);assert.equal(await p,5);await Promise.resolve();assert.equal(t.snapshot().active,false);
 const e=Error("failure"),bad=Promise.reject(e);assert.equal(observePromise(bad,t.begin()),bad);await assert.rejects(bad,/failure/);assert.equal(t.snapshot().active,false);
 assert.throws(()=>trackedCall(()=>{throw e;},null,[],t.begin,"data"),/failure/);assert.equal(t.snapshot().active,false);
});
test("method wrapper does not stack and skips unavailable methods",async()=>{
 const t=createActivityTracker(),target={load(){return Promise.resolve(42);}};assert.equal(wrapMethod(target,"missing",t.begin,"assets"),false);assert.equal(wrapMethod(target,"load",t.begin,"assets"),true);const wrapped=target.load;assert.equal(wrapMethod(target,"load",t.begin,"assets"),true);assert.equal(target.load,wrapped);assert.equal(await target.load(),42);assert.equal(t.snapshot().active,false);
});
test("fetch and response body consumption remain independent, original responses unchanged",async()=>{
 const t=createActivityTracker();let resolveFetch,resolveBody;
 const body=new Promise(r=>resolveBody=r),response={json(){return body;}};
 const p=new Promise(r=>resolveFetch=r),target={fetch(){return p;}};
 assert.equal(watchFetch(target,t.begin),true);assert.equal(target.fetch(),p);assert.equal(t.snapshot().active,true);resolveFetch(response);assert.equal(await p,response);assert.equal(t.snapshot().active,false);
 assert.equal(response.json(),body);assert.equal(t.snapshot().active,true);resolveBody({ok:true});assert.deepEqual(await body,{ok:true});assert.equal(t.snapshot().active,false);
});
test("XHR completes on loadend, synchronous errors clean up",()=>{
 const t=createActivityTracker();const proto={send(){if(this.fail)throw Error("bad request");return 7;}};
 assert.equal(watchXHR(proto,t.begin),true);let listener;
 const xhr=Object.assign(Object.create(proto),{addEventListener(_,f){listener=f;},removeEventListener(){listener=null;}});
 assert.equal(xhr.send(),7);assert.equal(t.snapshot().active,true);listener();assert.equal(t.snapshot().active,false);xhr.fail=true;assert.throws(()=>xhr.send(),/bad request/);assert.equal(t.snapshot().active,false);
});
