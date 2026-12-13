import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
type Mode = 'naive'|'protected';
type Order = 'reverse'|'normal';
type Data={version:number;text:string;pending:number[];events:{version:number;accepted:boolean;storedVersion:number}[];complete:boolean;run:{mode:Mode;order:Order}|null};
const A='A — early draft', B='B — newest draft';
function readSession(){try{const key='draft-race-check-session';const prev=sessionStorage.getItem(key);if(prev&&/^[a-f0-9-]{36}$/.test(prev))return prev;const id=crypto.randomUUID();sessionStorage.setItem(key,id);return id;}catch{return crypto.randomUUID();}}
const session=readSession();
async function request(action?:string,data:object={}):Promise<Data>{const res=await fetch('/api/draft/'+session+(action?'/'+action:''),action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:undefined);const output=await res.json();if(!res.ok)throw new Error(output.error||'Request failed');return output;}
function name(v:number){return v===1?'A':v===2?'B':'—';}
async function write(version:number):Promise<{version:number;text:string}|null>{const res=await fetch('/api/draft/'+session+'/write',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version})});if(res.status===409)return null;if(!res.ok)throw new Error('Save request failed');return res.json();}
function App(){
 const [server,setServer]=useState<Data|null>(null),[shown,setShown]=useState(''),[mode,setMode]=useState<Mode>('naive'),[order,setOrder]=useState<Order>('reverse'),[error,setError]=useState(''),[busy,setBusy]=useState(true),[reload,setReload]=useState(false);
 const generation=useRef(0);
 const canEdit=!!server&&!server.run&&!busy;
 useEffect(()=>{let active=true;request().then(d=>{if(!active)return;setServer(d);setShown(d.text);if(d.run){setMode(d.run.mode);setOrder(d.run.order);setReload(true);}}).catch(()=>{if(active)setError('Could not load the local API. Is the server running?');}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[]);
 async function act(action:'queue'|'release'|'reset'){
  if(action==='reset')generation.current++;
  setBusy(true);setError('');try{const d=await request(action,action==='queue'?{mode,order}:{});setServer(d);
  if(action==='queue'){
   setShown(B);setReload(false);
   // Both HTTP requests stay open until the user lets the server complete each one.
   const current=++generation.current;
   const latestIntent=2;
   const onWriteError=()=>{if(generation.current===current)setError('A save request could not connect to the local API.');};
   for(const version of [1,2])void write(version).then(saved=>{
    if(saved?.version===latestIntent&&generation.current===current)setShown(saved.text);
   }).catch(onWriteError);
   for(let i=0;i<80;i++){
    const snapshot=await request();
    if(snapshot.pending.length===2){setServer(snapshot);return;}
    await new Promise(resolve=>setTimeout(resolve,10));
   }
   setServer(await request());throw new Error('Not both requests arrived. Reset the run to try again.');
  }
  if(action==='reset'){setShown('');setReload(false);}
  }catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{setBusy(false);}
 }
 const status=server?.complete?(reload?'Reloaded from server':server.version===2?'Newest draft survived':'Stale write detected'):server?.run?'Requests in flight':'Ready for a run';
 return <main className="shell">
 <header><span className="brand"><i aria-hidden="true"/> Local test lab</span><span className="tag">REACT · NODE · PLAYWRIGHT</span></header>
 <section className="hero"><p className="eyebrow">01 / CONCURRENCY</p><h1>Draft Race <em>Check</em></h1><p>Two autosaves. One draft. Watch what happens when the oldest write reaches the server last.</p></section>
 <div className="grid">
 <section className="panel controls" aria-labelledby="setup"><h2 id="setup">Configure a run</h2><p className="muted">The lab pauses each synthetic save so you can release writes in a predictable order.</p>
 <fieldset disabled={!canEdit}><legend>Write strategy</legend><label><input type="radio" name="mode" checked={mode==='naive'} onChange={()=>setMode('naive')}/> UI ignores stale responses</label><label><input type="radio" name="mode" checked={mode==='protected'} onChange={()=>setMode('protected')}/> Server rejects stale versions</label></fieldset>
 <fieldset disabled={!canEdit}><legend>Server write order</legend><label><input type="radio" name="order" checked={order==='reverse'} onChange={()=>setOrder('reverse')}/> B first, then A</label><label><input type="radio" name="order" checked={order==='normal'} onChange={()=>setOrder('normal')}/> A first, then B</label></fieldset>
 <div className="actions"><button className="primary" disabled={!canEdit} onClick={()=>void act('queue')}>Queue both saves</button><button disabled={busy||!server?.pending.length} onClick={()=>void act('release')}>Release next write</button><button disabled={busy||!server?.run} onClick={()=>void act('reset')}>Reset</button></div>
 {error&&<p role="alert" className="error">{error}</p>}
 </section>
 <section className="panel results" aria-labelledby="result"><p className="eyebrow">CURRENT STATE</p><h2 id="result" aria-live="polite">{status}</h2><p className="muted">A = early draft · B = newest draft</p>
 <div className="values"><div><p>Browser draft</p><strong data-testid="browser-draft">{shown||'Empty'}</strong></div><div><p>Server draft</p><strong data-testid="server-draft">{server?.text||'Empty'}</strong></div></div>
 <h3>Server trace</h3><ol className="timeline" aria-label="Server trace" aria-live="polite">
 {server?.events.length?server.events.map((e,i)=><li key={e.version}><span className={e.accepted?'good':'blocked'}>{e.accepted?'Saved':'Rejected'}</span><span>{i+1}. {name(e.version)} → server {name(e.storedVersion)}</span></li>):<li>Nothing committed yet.</li>}
 </ol>
 <p className="muted pending">Waiting: {server?.pending.map(name).join(' + ')||'none'}.</p>
 <button disabled={busy||!server?.complete} onClick={()=>window.location.reload()}>Reload from server</button>
 </section>
 </div>
 <footer><span>Runs are isolated per tab. Refresh uses the same local API session.</span><code>{A} / {B}</code></footer>
 </main>
}
const root=document.getElementById('root');if(!root)throw new Error('Missing root');
createRoot(root).render(<App/>);
