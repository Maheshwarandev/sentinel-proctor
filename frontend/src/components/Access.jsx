import React,{useState} from 'react';
import { ShieldCheck, ChevronDown, CircleUserRound } from 'lucide-react';
import ThemeSwitch from './ThemeSwitch';

export default function Access({account,onLogin,signOut,candidates,selected,onSelect,refresh,error}){
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function review(id){
    setBusy(true);
    try {
      const result=await fetch('/review-login/'+id,{method:'POST'});
      if(!result.ok)throw Error();
      const {user}=await result.json();
      onLogin(user);
    }catch{setMessage('The local review server is unavailable.');}
    finally{setBusy(false);}
  }
  async function submit(event){
    event.preventDefault();
    const form=event.currentTarget;
    setBusy(true);
    try{
      const response=await fetch('/api/auth/'+(account?'register':'login'),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const data=await response.json();
      if(!response.ok||data.success===false)throw new Error(data.message||'Service unavailable');
      if(account){form.reset();setMessage('Account created.');refresh()}
      else onLogin(data.user);
    }catch(error){setMessage(error.message)}
    finally{setBusy(false)}
  }
  const form=<form className={`grid gap-4 w-full max-w-sm min-w-0 ${account ? "p-3" : "crm-card p-6 sm:p-8"}`} onSubmit={submit}>
    {!account && <span className="crm-primary w-11 h-11 grid place-items-center rounded-xl"><ShieldCheck size={24} /></span>}
    <h1 className={account?'text-base font-semibold':'text-page tracking-tight'}>{account?'Create account':'Sentinel Proctor'}</h1>
    {account&&<><input className="crm-field p-3" placeholder="Name" name="name" required/>
      <select className="crm-field p-3" name="role"><option value="brother">Candidate</option><option value="admin">Supervisor</option></select></>}
    <input className="crm-field p-3" type="email" placeholder="Email" name="email" required/>
    <input className="crm-field p-3" type="password" placeholder="Password" name="password" required/>
    <button disabled={busy} className="crm-primary crm-control p-3 font-semibold shadow-sm">{account?'Create':'Sign in'}</button>
    {message && <p role="status">{message}</p>}
    {!account && import.meta.env.VITE_RBC_REVIEW && (
      <section className="pt-4 border-t border-surface-border space-y-3">
        <p className="text-xs text-content-secondary">Local review · Sample accounts</p>
        <div className="flex flex-wrap gap-2">
          {['Supervisor','Anu','Bala'].map(label=><button type="button" key={label} disabled={busy}
            className="crm-control crm-secondary bg-accent-muted text-accent flex-1 px-3 py-2 text-secondary font-semibold" onClick={()=>review(label.toLowerCase())}>{label}</button>)}
        </div>
        <p className="text-xs text-content-muted">Anu and Bala have separate candidate workspaces.</p>
      </section>
    )}
  </form>;
  if(!account)return <main className="min-h-screen bg-surface-base flex flex-col gap-4 px-4 py-8 items-center justify-center">{form}<ThemeSwitch /></main>;
  return <details className="relative w-fit max-w-[44vw] sm:max-w-[32vw] z-[25]">
    <summary className="crm-control flex items-center gap-2 cursor-pointer max-w-full text-secondary font-semibold p-1 hover:bg-accent-muted hover:text-accent" title="Account and sign out"><CircleUserRound size={25} className="shrink-0 text-accent"/><span className="truncate">{account.name}{selected?' · '+(candidates.find(u=>u._id===selected)?.name||'Candidate'):''}</span><ChevronDown size={14} className="shrink-0"/></summary>
    <div className="absolute top-full right-0 mt-2 w-80 max-w-[88vw] max-h-[76vh] overflow-auto rounded-2xl border border-surface-border bg-surface-card p-2 shadow-card-hover">
    {account.role==='admin'&&<label className="block p-3">Reviewing
      <select className="block crm-field mt-2 w-full p-2" value={selected} onChange={e=>{e.currentTarget.closest('details').open=false;onSelect(e.target.value);}}>
        <option value="">All candidates</option>
        {candidates.map(user=><option key={user._id} value={user._id}>{user.name} · {user.email}</option>)}
      </select>{error}
    </label>}
    {account.role==='admin'&&form}
    <button className="crm-control text-status-danger hover:bg-status-danger/10 font-semibold p-3 w-full text-left" onClick={signOut}>Sign out</button>
    </div>
  </details>;
}
