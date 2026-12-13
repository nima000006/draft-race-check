import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dist=fileURLToPath(new URL('./dist/',import.meta.url));
const fileType={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const fixtures={1:'A — early draft',2:'B — newest draft'};
const schedule={normal:[1,2],reverse:[2,1]};
const modes=['naive','protected'];
const clean=()=>({version:0,text:'',events:[],pending:[],waiters:new Map(),cursor:0,run:null});
const MAX=128;
function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));}
function state(doc){return {version:doc.version,text:doc.text,events:doc.events,pending:doc.pending.map(x=>x.version),complete:doc.cursor===2,run:doc.run};}
async function body(req){ if(!req.headers['content-type']?.startsWith('application/json')) throw new Error('Expected JSON'); const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>4096)throw new Error('Body too large');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
export function createServer(){
const docs=new Map();
return http.createServer(async (req,res)=>{
try{
const u=new URL(req.url??'/','http://localhost');const parts=u.pathname.match(/^\/api\/draft\/([a-f0-9-]{36})(?:\/(reset|queue|release|write))?$/);
if(parts){
 const [,id,action]=parts;
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))return send(res,400,{error:'Invalid session identifier'});
 let doc=docs.get(id);
 if(!doc){if(docs.size>=MAX){const oldest=docs.keys().next().value;for(const waiter of docs.get(oldest).waiters.values())send(waiter,409,{error:'Session expired'});docs.delete(oldest);}doc=clean();docs.set(id,doc);}
 if(req.method==='GET'&&!action)return send(res,200,state(doc));
 if(req.method!=='POST'||!action)return send(res,405,{error:'Method not allowed'});
 const data=await body(req);
 if(!data||typeof data!=='object'||Array.isArray(data))return send(res,400,{error:'Invalid body'});
 if(action==='reset'){for(const waiter of doc.waiters.values())send(waiter,409,{error:'Run reset'});docs.set(id,clean());return send(res,200,state(docs.get(id)));}
 if(action==='queue'){
 if(!modes.includes(data.mode)||!Object.hasOwn(schedule,data.order))return send(res,400,{error:'Invalid scenario'});
 if(doc.run)return send(res,409,{error:'Reset before starting another run'});
 doc.run={mode:data.mode,order:data.order};
 return send(res,201,state(doc));
 }
 if(action==='write'){
  const version=data.version;
  if(version!==1&&version!==2)return send(res,400,{error:'Invalid draft version'});
  if(!doc.run||doc.events.some(x=>x.version===version)||doc.pending.some(x=>x.version===version))return send(res,409,{error:'No matching queued draft write'});
  doc.pending.push({version,text:fixtures[version]});
  doc.waiters.set(version,res);
  res.on('close',()=>{if(doc.waiters.get(version)===res)doc.waiters.delete(version);});
  return;
 }
 if(!doc.run||doc.cursor>=2)return send(res,409,{error:'No request to release'});
 const version=schedule[doc.run.order][doc.cursor];
 const write=doc.pending.find(p=>p.version===version);
 if(!write)return send(res,409,{error:'The next write has not arrived'});
 doc.cursor++;
 doc.pending=doc.pending.filter(p=>p.version!==version);
 const accepted=doc.run.mode==='naive'||version>doc.version;
 if(accepted){doc.version=version;doc.text=write.text;}
 doc.events.push({version,accepted,storedVersion:doc.version});
 const waiter=doc.waiters.get(version);
 if(waiter){doc.waiters.delete(version);send(waiter,accepted?200:409,{accepted,version,text:write.text,storedVersion:doc.version});}
 return send(res,200,state(doc));
}
if (u.pathname.startsWith('/api/')) return send(res,404,{error:'Unknown endpoint'});
if(req.method!=='GET')return send(res,405,{error:'Method not allowed'});
const filename=u.pathname==='/'?'index.html':u.pathname.match(/^\/assets\/([\w.-]+\.(?:js|css))$/)?.[1];
if(!filename)return send(res,404,{error:'Not found'});
const path=filename==='index.html'?join(dist,filename):join(dist,'assets',filename);
const ext=filename.slice(filename.lastIndexOf('.'));const content=await readFile(path);
res.writeHead(200,{'Content-Type':fileType[ext],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(content);
}catch(e){if(!res.headersSent)send(res,e.code==='ENOENT'?404:400,{error:e.code==='ENOENT'?'Run npm run build first.':'Invalid request'});else res.end();}
});
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const p=Number(process.env.PORT??4186);createServer().listen(p,'127.0.0.1',()=>console.log('Draft Race Check: http://127.0.0.1:'+p));}
