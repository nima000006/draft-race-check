(() => {
  const fixtures = {1:'A — early draft',2:'B — newest draft'};
  const waiters = new Map();
  const base = () => ({text:'',version:0,pending:[],events:[],complete:false,run:null});
  const storageKey='draft-race-preview-v1';
  const reply=(status,data)=>Promise.resolve(new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}}));
  window.fetch=(url,options)=>{
    const match=String(url).match(/^\/api\/draft\/[a-f0-9-]+(?:\/(queue|write|release|reset))?$/);
    if(!match)return reply(404,{error:'This preview cannot access the network.'});
    const action=match[1];
    let d=JSON.parse(sessionStorage.getItem(storageKey)||'null')||base();
    const save=()=>sessionStorage.setItem(storageKey,JSON.stringify(d));
    if(!action)return reply(200,d);
    const data=JSON.parse(options?.body||'{}');
    if(action==='reset'){for(const resolver of waiters.values())resolver(new Response('{}',{status:409}));waiters.clear();d=base();save();return reply(200,d);}
    if(action==='queue'){d.run=data;save();return reply(201,d);}
    if(action==='write'){d.pending.push(data.version);save();return new Promise(resolve=>waiters.set(data.version,resolve));}
    const version=(d.run.order==='reverse'?[2,1]:[1,2])[d.events.length];
    if(!d.pending.includes(version))return reply(409,{error:'The next write has not arrived'});
    d.pending=d.pending.filter(v=>v!==version);
    const accepted=d.run.mode==='naive'||version>d.version;
    if(accepted){d.version=version;d.text=fixtures[version];}
    d.events.push({version,accepted,storedVersion:d.version});
    d.complete=d.events.length===2;save();
    if(waiters.has(version)){waiters.get(version)(new Response(JSON.stringify({version,text:fixtures[version]}),{status:accepted?200:409}));waiters.delete(version);}
    return reply(200,d);
  };
})();
