import React,{useEffect,useState,useCallback,useRef} from 'react';
import {Keyboard,BookOpen,Code2,PenLine,RefreshCw,CheckCircle2} from 'lucide-react';
import {useForensics} from '../context/ForensicContext';

const action='crm-control crm-primary px-4 py-2 text-sm font-semibold disabled:opacity-50';
const secondary='crm-control crm-secondary border border-surface-border bg-surface-card px-3 py-2 text-sm';
const hint='text-xs text-content-secondary leading-relaxed';
const panel='rounded-xl bg-surface-elevated border border-surface-border p-4 space-y-3 min-w-0';
const when=at=>new Date(at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
const latest=history=>history[history.length-1];

function usePractice(){
  const {candidateId,account}=useForensics();
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const request=useCallback(async(path='',body)=>{
    setError('');
    setBusy(true);
    try{
      const response=await fetch('/api/learning'+path,{
        method:body?'POST':'GET',cache:'no-store',
        headers:{'Content-Type':'application/json','X-Candidate-Id':candidateId,'X-Account-Id':account.id},
        body:body?JSON.stringify(body):undefined
      });
      const result=await response.json();
      if(!response.ok)throw new Error(result.message||'Request failed. Try again.');
      if(!result.feedback)setData(result);
      return result;
    }catch(e){
      setError(e.message);
      return null;
    }finally{setBusy(false);}
  },[candidateId,account.id]);
  useEffect(()=>{request();},[request]);
  return {data,busy,error,request};
}

function StatusBar({request,busy,error}){
  return <div className="flex flex-wrap items-center gap-3">
    {error&&<span role="alert" className="text-status-danger text-xs">{error}</span>}
    <button type="button" disabled={busy} onClick={()=>request()} className={secondary}>
      <RefreshCw size={14} className={'mr-1 inline '+(busy?'animate-spin':'')} /> Refresh practice
    </button>
  </div>;
}

function TypingResults({entries}){
  if(!entries.length)return <p className={hint}>Finish a copy drill to see accuracy, typing speed and letter frequency.</p>;
  const result=latest(entries);
  const peak=Math.max(1,...Object.values(result.counts));
  return <div className="space-y-3">
    <div className="grid grid-cols-3 gap-2">
      {[['Accuracy',result.accuracy+'%'],['Words/min',result.wpm],['Edits needed',result.errors]].map(([label,value])=>
        <div className={panel+' !p-3 !space-y-1'} key={label}><p className={hint}>{label}</p><b className="text-lg">{value}</b></div>)}
    </div>
    <p className={hint}>Letter frequency in the latest drill. Darker tiles mean more uses. Numbers show exact counts.</p>
    <div className="space-y-1">
      {['qwertyuiop','asdfghjkl','zxcvbnm'].map(row=><div className="flex justify-center gap-1" key={row}>
        {[...row].map(k=>{
          const count=result.counts[k]||0;
          return <span key={k} className="w-[9%] max-w-12 rounded-md text-center py-1 text-xs font-semibold"
            style={{backgroundColor:'color-mix(in srgb, var(--accent) '+Math.round(count/peak*25)+'%, var(--surface))'}}>
            {k.toUpperCase()}<span className="block text-[11px]">{count}</span>
          </span>;
        })}
      </div>)}
    </div>
    <p className={hint}>Accuracy counts missing, extra and substituted characters. Practice results use the learner’s device timer.</p>
    <details>
      <summary className="cursor-pointer text-sm font-semibold">Recent copy drills</summary>
      {entries.slice(-8).reverse().map(e=><div key={e.at} className="crm-row py-2 flex flex-wrap justify-between gap-2 text-xs">
        <span>{when(e.at)}</span><span>{e.accuracy}% · {e.wpm} WPM</span>
      </div>)}
    </details>
  </div>;
}

function CopyDrill({data,request,busy}){
  const [value,setValue]=useState('');
  const started=useRef(null);
  const index=((latest(data.typing)?.index??-1)+1)%data.passages.length;
  async function finish(){
    const seconds=Math.max(1,Math.round((performance.now()-started.current)/1000));
    if(seconds>3600){started.current=null;setValue('');return;}
    if(await request('/practice',{kind:'typing',index,value,seconds})){
      setValue('');
      started.current=null;
    }
  }
  return <div className="grid md:grid-cols-2 gap-5">
    <div className={panel}>
      <h3 className="font-semibold">Copy the passage</h3>
      <p className="leading-relaxed">{data.passages[index]}</p>
      <textarea className="crm-field w-full p-3 resize-y" rows={4} aria-label="Copy practice passage"
        maxLength={300} value={value} disabled={busy} onPaste={event=>event.preventDefault()}
        onChange={e=>{if(started.current===null)started.current=performance.now();setValue(e.target.value);}}/>
      <p className={hint}>The timer starts when you type. Your text is compared on this server. Only counts, scores and the drill number are saved.</p>
      <button className={action} disabled={busy||!value.trim()} onClick={finish}>Check typing</button>
    </div>
    <TypingResults entries={data.typing}/>
  </div>;
}

function VocabularySummary({entries}){
  const previous=new Map(entries.map(r=>[r.word,r]));
  const review=[...previous.values()].filter(r=>!r.correct);
  return <div className="space-y-2 min-w-0">
    <h3 className="font-semibold">Vocabulary notebook</h3>
    <p className={hint}>{previous.size-review.length} correct on the latest attempt · {review.length} to revisit</p>
    {review.map(item=><div className="crm-row rounded-lg bg-surface-elevated p-3" key={item.word}>
      <p><strong>{item.word}</strong> · {item.answer}</p><p className={hint}>{item.example}</p>
    </div>)}
    {previous.size>0&&!review.length&&<p className="text-sm text-status-success">All attempted words are up to date.</p>}
  </div>;
}

function Vocabulary({data,request,busy}){
  const {word,sentence,options,level}=data.word;
  const last=latest(data.words);
  return <div className="grid md:grid-cols-2 gap-5">
    <div className={panel}>
      <span className="crm-badge crm-info">Level {level} of 3</span>
      <h3 className="font-semibold">What does “{word}” mean here?</h3>
      <p>{sentence.replace('___',word)}</p>
      <div className="grid sm:grid-cols-2 gap-2">
        {options.map(value=><button className={secondary} key={value} disabled={busy}
          onClick={()=>request('/practice',{kind:'words',word,value})}>{value}</button>)}
      </div>
      {last&&<p role="status" className={last.correct?'text-status-success':'text-status-warning'}>
        {last.correct?'Correct':'Review'} · {last.word} means {last.answer}.
      </p>}
      <p className={hint}>The last five answers set the level. Missed words return sooner when their level is active.</p>
    </div>
    <VocabularySummary entries={data.words}/>
  </div>;
}

function CodeSummary({data}){
  const solved=new Set(data.coding.filter(r=>r.correct).map(r=>r.index));
  return <div className="space-y-2"><p className="font-semibold">{solved.size} of {data.puzzles.length} challenges solved</p>
    {data.puzzles.map(p=><div key={p.id} className="crm-row flex gap-2 py-1 text-sm">
      <CheckCircle2 size={17} className={solved.has(p.id)?'text-status-success':'text-content-subtle'}/>
      <span>{p.title} · {solved.has(p.id)?'Solved':'Open'}</span>
    </div>)}
  </div>;
}

function CodeLab({data,request,busy}){
  const [index,setIndex]=useState(()=>data.puzzles.find(p=>!data.coding.some(r=>r.correct&&r.index===p.id))?.id??0);
  const [value,setValue]=useState('');
  const [result,setResult]=useState(null);
  const p=data.puzzles[index];
  function change(next){setIndex(next);setValue('');setResult(null);}
  async function submit(e){
    e.preventDefault();
    const response=await request('/practice',{kind:'coding',index,value});
    if(response)setResult(latest(response.coding));
  }
  return <div className="grid md:grid-cols-2 gap-5">
    <form className={panel} onSubmit={submit}>
      <select className="crm-field p-2 w-full" aria-label="Choose coding challenge" value={index} disabled={busy}
        onChange={e=>change(Number(e.target.value))}>
        {data.puzzles.map(item=><option key={item.id} value={item.id}>{item.id+1}. {item.title}</option>)}
      </select>
      <p>{p.hint}</p>
      <code className="p-4 rounded-lg block bg-surface-inset whitespace-pre-wrap break-all">{p.code.replace('___',()=>value||'___')}</code>
      <label className="block text-xs font-semibold">Missing JavaScript token
        <input className="block mt-2 w-full crm-field font-mono text-sm p-3" value={value} disabled={busy} maxLength={40}
          autoComplete="off" onChange={e=>{setValue(e.target.value);setResult(null);}} />
      </label>
      <button className={action} disabled={busy||!value.trim()}>Check code</button>
      {result&&<p role="status" className={result.correct?'text-status-success':'text-status-warning'}>
        {result.correct?'Correct':'Try again'} · {result.detail}
      </p>}
      {result?.correct&&<button className={secondary} type="button" onClick={()=>change((index+1)%data.puzzles.length)}>Next challenge</button>}
    </form>
    <CodeSummary data={data}/>
  </div>;
}

function PageReview({page,task,data,busy,request,admin}){
  const [pin,setPin]=useState({x:50,y:50});
  const [note,setNote]=useState('');
  const [text,setText]=useState(()=>page.ocr?.extractedText?.slice(0,1600)||'');
  const [consent,setConsent]=useState(false);
  const [feedback,setFeedback]=useState(null);
  const notes=data.annotations.filter(entry=>entry.submission===task.submittedAt&&entry.page===page.id);
  const keys={submission:task.submittedAt,page:page.id};
  async function publish(){
    if(await request('/annotations',{...keys,...pin,note}))setNote('');
  }
  function place(e){
    const box=e.currentTarget.getBoundingClientRect();
    setPin({x:Math.round((e.clientX-box.left)*100/box.width),y:Math.round((e.clientY-box.top)*100/box.height)});
  }
  async function suggest(){
    const response=await request('/feedback',{...keys,text,consent});
    setConsent(false);
    if(response)setFeedback(response.feedback);
  }
  return <div className="grid md:grid-cols-2 gap-4">
    <div className="min-w-0">
      <div className="relative w-full">
        <img loading="lazy" src={page.dataUrl} alt={'Annotated page '+page.pageNumber} className="w-full rounded-xl"/>
        {admin&&<button type="button" className="absolute inset-0 w-full h-full cursor-crosshair"
          aria-label="Place annotation on page" onClick={e=>e.detail?place(e):setPin({x:50,y:50})} />}
        {[...notes,...(admin?[pin]:[])].map((pt,i)=>
          <span key={i} className={'absolute pointer-events-none grid place-items-center w-6 h-6 rounded-full font-bold text-xs border-2 border-white shadow-card '+(i===notes.length?'crm-destructive':'crm-primary')}
            style={{left:'clamp(12px,'+pt.x+'%,100% - 12px)',top:'clamp(12px,'+pt.y+'%,100% - 12px)',transform:'translate(-50%, -50%)'}}>
            {i===notes.length?'+':i+1}
          </span>)}
      </div>
      {admin&&<div className="mt-3 space-y-2">
        <p className={hint}>Click or tap the page, or adjust the pin with these sliders.</p>
        {['x','y'].map((axis,i)=><label className="flex items-center gap-2 text-xs" key={axis}>{i?'Vertical':'Horizontal'}
          <input type="range" min="0" max="100" value={pin[axis]} className="flex-1" onChange={e=>setPin({...pin,[axis]:Number(e.target.value)})}/>
          {pin[axis]}%
        </label>)}
      </div>}
    </div>
    <div className="space-y-3 min-w-0">
      {!notes.length&&<p className={hint}>No annotations on this page yet.</p>}
      {notes.map((item,i)=><p className="text-sm break-words" key={item.at}><b className="text-accent">{i+1}. </b>{item.note}</p>)}
      {admin&&<>
        <label className="block text-sm font-semibold">Feedback visible to the learner
          <textarea className="block crm-field mt-1 p-3 w-full" rows={3} maxLength={500} value={note}
            onChange={e=>setNote(e.target.value)} disabled={busy}/>
        </label>
        <button onClick={publish} disabled={busy||!note.trim()} className={action}>Publish annotation</button>
        <details className={panel}>
          <summary className="font-semibold cursor-pointer text-sm">Writing coach</summary>
          <p className={hint}>Check the extracted words against the original. Remove personal information before requesting feedback. Only the edited text goes to Gemini. Visual legibility needs human review.</p>
          <label className="block text-xs">Text to review
            <textarea className="block crm-field w-full p-2 mt-1" rows={4} maxLength={1600} value={text}
              onChange={e=>{setText(e.target.value);setConsent(false);setFeedback(null);}}/>
          </label>
          <p className={hint}>{text.trim().split(/\s+/).filter(Boolean).length} words · {text.length}/1600 characters</p>
          {data.feedbackEnabled?<><label className="block text-xs"><input type="checkbox" checked={consent}
            onChange={e=>setConsent(e.target.checked)}/> I have permission to send the text above to Gemini.</label>
            <button disabled={busy||!consent||text.trim().length<10} onClick={suggest} className={secondary}>Suggest feedback</button></>:
            <p className={hint}>Gemini suggestions require a configured standard server. You can publish manual feedback here.</p>}
          {feedback&&<div className="space-y-1 text-sm">
            <p><b>Strength</b> · {feedback.strength}</p>
            <p><b>Revision</b> · {feedback.revision}</p>
            <p><b>Exercise</b> · {feedback.exercise}</p>
            <button onClick={()=>setNote(feedback.revision.slice(0,500))} disabled={!!note} className={secondary}>Use revision as draft</button>
          </div>}
        </details>
      </>}
    </div>
  </div>;
}

function Annotations(props){
  const {tasks}=useForensics();
  const task=tasks.find(t=>t.moduleId===3);
  const [index,setIndex]=useState(0);
  const page=task?.images?.[index]||task?.images?.[0];
  const previous=props.data.annotations.filter(a=>a.submission!==task?.submittedAt);
  return <div className="space-y-4">
    {!page?<p className={hint}>Submit handwriting to receive page-specific feedback.</p>:<>
      <div className="flex flex-wrap gap-2">
        {task.images.map((item,i)=><button key={item.id} className={item.id===page.id?action:secondary}
          onClick={()=>setIndex(i)} disabled={props.busy}>Page {i+1}</button>)}
      </div>
      <PageReview key={task.submittedAt+page.id} page={page} task={task} {...props}/>
    </>}
    {previous.length>0&&<details><summary className="cursor-pointer font-semibold">Previous annotations</summary>
      {previous.slice().reverse().map(n=><p key={n.at} className="py-1 text-sm">{when(n.at)} · {n.note}</p>)}
    </details>}
  </div>;
}

function Timeline({data}){
  const {alarmHistory=[]}=useForensics();
  const events=[...data.camera.map(e=>({at:e.at,description:e.event==='sharing'?'Candidate enabled camera sharing':'Candidate stopped camera sharing'})),
    ...alarmHistory.map(e=>({at:e.timestamp,description:e.reason||'Assessment alert'}))]
    .sort((a,b)=>new Date(b.at)-new Date(a.at));
  return <div className="space-y-3">
    <h3 className="font-semibold">Camera and incident timeline</h3>
    <p className={hint}>Camera changes are reported by the browser. A lost connection may leave the last event incomplete. These events contain no frames or audio.</p>
    {!events.length&&<p className={hint}>No recorded events yet.</p>}
    <ol className="max-h-52 overflow-auto">{events.map((e,i)=><li key={i} className="crm-row border-l-2 border-accent-border pl-3 py-2 text-sm">
      <time className="block text-xs text-content-secondary">{when(e.at)}</time>{e.description}
    </li>)}</ol>
  </div>;
}

const tabs=[
  {title:'Copy drills',icon:Keyboard},
  {title:'Vocabulary',icon:BookOpen},
  {title:'Page feedback',icon:PenLine},
  {title:'Code lab',icon:Code2}
];

export default function PracticeStudio({moduleId}){
  const state=usePractice();
  const {data}=state;
  const [selected,select]=useState(1);
  const current=moduleId||selected;
  return <section className="crm-card p-4 sm:p-5 mt-4 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold text-base">{moduleId?tabs[current-1].title:'Independent practice'}</h2>
        <p className={hint}>Practice is ungraded. Results are shared with the supervisor.</p></div>
      <StatusBar {...state}/>
    </div>
    {!moduleId&&<div className="flex flex-wrap gap-2">
      {tabs.map(({title,icon:Icon},i)=><button key={title} className={current===i+1?action:secondary}
        aria-pressed={current===i+1} onClick={()=>select(i+1)}><Icon className="inline mr-1" size={15}/> {title}</button>)}
    </div>}
    {data&&<>
      {current===1&&(moduleId?<TypingResults entries={data.typing}/>:<CopyDrill {...state}/>)}
      {current===2&&(moduleId?<div className="grid md:grid-cols-2 gap-5"><VocabularySummary entries={data.words}/><Timeline data={data}/></div>:<Vocabulary {...state}/>)}
      {current===3&&<Annotations {...state} admin={!!moduleId}/>}
      {current===4&&(moduleId?<CodeSummary data={data}/>:<CodeLab {...state}/>)}
    </>}
  </section>;
}
