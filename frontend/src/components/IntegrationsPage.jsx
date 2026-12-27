import React,{useEffect,useState} from 'react';
import {Bot,CheckCircle2,Clock,RefreshCw,Send,Sparkles} from 'lucide-react';
import {useForensics} from '../context/ForensicContext';

const primary='crm-control crm-primary shadow-sm px-4 py-2.5 text-sm font-semibold disabled:opacity-50';
const secondary='crm-control crm-secondary bg-surface-elevated border border-surface-border text-content-primary px-3 py-2.5 text-sm font-medium disabled:opacity-50';
const field='crm-field min-w-0 w-full px-3 py-2 text-sm';
const panel='crm-card p-4 sm:p-6 space-y-4';

function Status({ready,configured}){
  return <span className={'crm-badge '+(ready?'crm-success':configured?'crm-review':'')}>
    {ready?'Connected':configured?'Check required':'Setup required'}
  </span>;
}

export default function IntegrationsPage(){
  const {candidateId,account}=useForensics();
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState('');
  const [notice,setNotice]=useState(null);
  const [time,setTime]=useState('21:00');
  const [confirmed,setConfirmed]=useState(false);
  const [topic,setTopic]=useState('');
  const [scenario,setScenario]=useState(null);

  async function request(path,body){
    const response=await fetch('/api/'+path,{method:body?'POST':'GET',cache:'no-store',
      headers:{'X-Candidate-Id':candidateId,'X-Account-Id':account.id,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.success)throw new Error(result.message||'Unable to complete this request.');
    return result;
  }
  async function load(){
    const next=await request('integrations');
    setData(next);
    setTime(next.telegram.time);
    setConfirmed(false);
  }
  async function run(action,work){
    if(busy)return;
    setBusy(action);setNotice(null);
    try{
      const message=await work();
      setNotice({action,message});
    }catch(error){setNotice({action,message:error.message,error:true});}
    finally{
      try{await load();}catch{setData(null);setNotice({action:'refresh',message:'Could not refresh integration status.',error:true});}
      setBusy('');
    }
  }
  useEffect(()=>{run('refresh',async()=>null);},[candidateId]);

  function feedback(action){
    if(busy===action)return <p role="status" className="text-sm text-accent">Working…</p>;
    if(!notice?.message || notice.action!==action)return null;
    return <p role="status" className={'text-sm '+(notice.error?'text-status-warning':'text-status-success')}>{notice.message}</p>;
  }
  const gemini=data?.gemini;
  const bot=data?.telegram;
  const canConfigure=!data?.review && window.isSecureContext;
  const canCheck=!data?.review || data?.simulated;
  const verified=bot?.lastCheck?.ok;
  const sent=bot?.delivery?.state==='sent';
  const blocked=bot?.delivery && bot.delivery.state!=='failed';

  function connect(event,provider){
    event.preventDefault();
    const form=event.currentTarget;
    const body=Object.fromEntries(new FormData(form));
    form.reset();
    run(provider,async()=>{
      await request('integrations/'+provider+'/check',body);
      return 'Verified for this server session.';
    });
  }

  return <div className="max-w-6xl mx-auto p-4 sm:p-7 space-y-5">
    <div className="flex items-start justify-between gap-4 flex-wrap">
      <div><h1 className="text-page">Integrations</h1>
        <p className="text-sm text-content-secondary mt-1">Manage learning content and the daily progress report.</p>
      </div>
      <button disabled={!!busy} className={secondary} onClick={()=>run('refresh',async()=> 'Status updated.')}>
        <RefreshCw className="inline mr-2 w-4 h-4"/>Refresh status
      </button>
    </div>
    {feedback('refresh')}
    {data?.review && <div className="rounded-xl bg-accent/10 text-accent p-4 text-sm" role="note">
      {data.simulated?'Provider simulation · Only local test responses are used.':'Local review · Gemini uses local exercises. Telegram is preview only.'} No credentials or messages leave this review server.
    </div>}
    {data && <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <section className={panel}>
        <header className="flex flex-wrap gap-3 items-center justify-between">
          <h2 className="font-bold text-lg"><Sparkles className="inline w-5 h-5 mr-2 text-accent"/>Google Gemini</h2>
          <Status ready={gemini.aiEngineAvailable} configured={gemini.keyConfigured}/>
        </header>
        <p className="text-sm text-content-secondary break-words">{gemini.model} · {gemini.runtimeOverride?'Session key':'Server configuration'}</p>
        <p className="text-sm text-content-secondary">Creates quiz questions, a shared writing topic and troubleshooting exercises. Local material stays available if a request fails.</p>
        {gemini.lastCheck && <p className="text-xs text-content-secondary">{gemini.lastCheck.message} · {new Date(gemini.lastCheck.at).toLocaleString()}</p>}
        {!gemini.keyConfigured && <p className="text-sm text-status-warning">Set GEMINI_API_KEY on the server to use live generation.</p>}
        <div className="flex flex-wrap gap-2">
          <button className={primary} disabled={!!busy||!gemini.keyConfigured||!canCheck} onClick={()=>run('gemini',async()=>{
            await request('integrations/gemini/check',{});return 'Gemini generation verified.';
          })}>Check Gemini</button>
          {canConfigure && <details className="w-full">
            <summary className="cursor-pointer py-2 text-sm text-accent">Use a temporary Gemini key</summary>
            <form onSubmit={e=>connect(e,'gemini')} className="space-y-3" autoComplete="off">
              <input type="password" name="apiKey" placeholder="Gemini API key" aria-label="Gemini API key" className={field} required/>
              <button className={secondary} disabled={!!busy}>Verify and use until restart</button>
            </form>
          </details>}
        </div>
        {feedback('gemini')}
        <div className="pt-4 border-t border-surface-border space-y-3">
          <h3 className="font-semibold">Content tools</h3>
          <div className="flex flex-wrap gap-2">
            <button disabled={!!busy||!gemini.keyConfigured} className={secondary} onClick={()=>run('content',async()=>{
              const result=await request('quiz/generate',{count:6});
              return result.generatedCount+' new Gemini questions prepared.';
            })}>Prepare six questions</button>
            <button disabled={!!busy} className={secondary} onClick={()=>run('content',async()=>{
              const result=await request('tasks/daily-writing-topic');
              setTopic(result.topic.title);
              return result.topic.source==='gemini-ai'?'Gemini writing topic loaded.':'Local or assigned writing topic loaded.';
            })}>View current topic</button>
            <button disabled={!!busy} className={secondary} onClick={()=>run('content',async()=>{
              const result=await request('tasks/module4/generate-case',{});
              setScenario(result.case);
              return result.case.source==='gemini-ai'?'Gemini scenario generated.':'Local scenario loaded.';
            })}>Try a scenario</button>
          </div>
          {feedback('content')}
          {topic && <p className="text-sm break-words">{topic}</p>}
          {scenario && <article className="rounded-xl border border-surface-border p-4 text-sm space-y-2 break-words">
            <h4 className="font-bold">{scenario.title}</h4><p>{scenario.scenario}</p>
            <p>{scenario.diagnosticQuestion}</p>
            <p className="text-status-success">{scenario.options[scenario.correctIndex]}</p>
            <p className="text-content-secondary">{scenario.explanation}</p>
          </article>}
        </div>
      </section>

      <section className={panel}>
        <header className="flex flex-wrap gap-3 items-center justify-between">
          <h2 className="font-bold text-lg"><Bot className="inline w-5 h-5 mr-2 text-accent"/>Telegram</h2>
          <Status ready={verified} configured={bot.configured}/>
        </header>
        <p className="text-sm text-content-secondary">One daily report for a selected candidate. Only the summary shown below goes to the destination chat.</p>
        {bot.configured?<p className="text-sm">{bot.lastCheck?.bot || 'Bot'} · Chat {bot.destination} {bot.temporary?'· Until restart':''}</p>:
          <p className="text-sm text-status-warning break-words">Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on the server to enable delivery.</p>}
        <button type="button" disabled={!!busy||!bot.configured||!canCheck} className={secondary} onClick={()=>run('telegram',async()=>{
          await request('integrations/telegram/check',{});return 'Bot and chat verified. No message sent.';
        })}>Check Telegram</button>
        {canConfigure && <details>
          <summary className="cursor-pointer text-sm text-accent">Use a temporary bot and chat</summary>
          <form onSubmit={event=>connect(event,'telegram')} className="space-y-2 mt-3" autoComplete="off">
            <input type="password" className={field} name="token" placeholder="Bot token" aria-label="Bot token" required/>
            <input type="text" className={field} name="chatId" placeholder="Chat ID or @channel" aria-label="Chat ID" required/>
            <button className={secondary} disabled={!!busy}>Verify and use until restart</button>
          </form>
        </details>}
        {!data.review && !window.isSecureContext && <p className="text-sm text-status-warning">Use HTTPS or localhost to enter temporary credentials.</p>}
        {feedback('telegram')}
        <div className="pt-4 border-t border-surface-border space-y-3">
          <h3 className="font-semibold"><Clock className="inline w-4 h-4 mr-2"/>Daily schedule</h3>
          <p className="text-xs text-content-secondary">{bot.enabled?'Enabled at '+bot.time:'Paused'} · {bot.timeZone}</p>
          {bot.scheduledFor && <p className="text-sm text-status-warning">This chat has a schedule for {bot.scheduledFor}. Pause it there before switching.</p>}
          <div className="flex flex-wrap items-center gap-2">
            <input type="time" aria-label="Digest time" value={time} onChange={e=>setTime(e.target.value)} className="crm-field p-2 text-sm"/>
            <button className={primary} disabled={!time||!!busy||!verified||!!bot.scheduledFor} onClick={()=>run('schedule',async()=>{
              await request('integrations/telegram/schedule',{time,enabled:true});return 'Daily schedule saved.';
            })}>{bot.enabled?'Save schedule':'Enable daily digest'}</button>
            {bot.enabled&&<button className={secondary} disabled={!!busy} onClick={()=>run('schedule',async()=>{
              await request('integrations/telegram/schedule',{time:bot.time,enabled:false});return 'Daily schedule paused.';
            })}>Pause schedule</button>}
          </div>
          {feedback('schedule')}
        </div>
        <div className="pt-4 border-t border-surface-border space-y-3">
          <h3 className="font-semibold">Today’s preview</h3>
          <p data-testid="digest" className="text-sm rounded-xl bg-surface-elevated border border-surface-border p-4 whitespace-pre-wrap break-words leading-6">{data.digest.text}</p>
          {bot.delivery && <p className="text-sm text-accent">{sent && <CheckCircle2 className="inline mr-1 w-4 h-4"/>}
            Delivery {bot.delivery.state} · {new Date(bot.delivery.at).toLocaleString()}</p>}
          {verified && bot.canSend && !blocked && <label className="text-sm block"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} className="mr-2"/>Send this preview to chat {bot.destination}</label>}
          <button type="button" className={primary} disabled={!!busy||!confirmed||!verified||!bot.canSend||!!blocked} onClick={()=>run('send',async()=>{
            await request('integrations/telegram/send',{confirm:true,preview:data.digest.text,verification:bot.lastCheck.at});
            return data.simulated?'Simulated delivery confirmed.':'Telegram confirmed delivery.';
          })}><Send className="inline mr-2 w-4 h-4"/>{sent?'Sent today':'Send digest now'}</button>
          <p className="text-xs text-content-secondary">Sending now uses today’s scheduled delivery. Refresh to check for updates.</p>
          {feedback('send')}
        </div>
      </section>
    </div>}
  </div>;
}
