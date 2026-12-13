import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createServer } from '../server.mjs';

async function run(fn){
 const app=createServer();app.listen(0,'127.0.0.1');await once(app,'listening');
 const url='http://127.0.0.1:'+app.address().port+'/api/draft/';
 const session=randomUUID();
 const call=async(action='',payload={},id=session)=>{
  const res=await fetch(url+id+(action?'/'+action:''),action?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:undefined);
  return [res.status,await res.json()];
 };
 try{await fn(call);}finally{app.closeAllConnections();app.close();await once(app,'close');}
}
async function waitReady(call){
 for(let i=0;i<80;i++){if((await call())[1].pending.length===2)return;await new Promise(r=>setTimeout(r,10));}
 throw new Error('writes not queued');
}
for (const mode of ['naive','protected'])for(const order of ['normal','reverse'])test(mode+' / '+order,()=>run(async call=>{
 assert.equal((await call('queue',{mode,order}))[0],201);
 const writes=[call('write',{version:1}),call('write',{version:2})];
 await waitReady(call);
 const [,first]=await call('release');
 assert.equal(first.version,order==='normal'?1:2);
 const [,second]=await call('release');
 const dirty=mode==='naive'&&order==='reverse';
 assert.equal(second.version,dirty?1:2);
 assert.equal(second.events[1].accepted,mode==='naive'||order==='normal');
 const results=await Promise.all(writes);
 assert.equal(results[0][0],mode==='protected'&&order==='reverse'?409:200);
 assert.equal(results[1][0],200);
 assert.equal((await call())[1].version,dirty?1:2);
 assert.equal((await call('',{},randomUUID()))[1].version,0);
}));
test('reject invalid scenario, version and premature release',()=>run(async call=>{
 assert.equal((await call('queue',{mode:'other',order:'reverse'}))[0],400);
 assert.equal((await call('write',{version:0}))[0],400);
 assert.equal((await call('queue',{mode:'protected',order:'normal'}))[0],201);
 assert.equal((await call('release'))[0],409);
 assert.equal((await call('reset'))[0],200);
 assert.equal((await call())[1].run,null);
}));
