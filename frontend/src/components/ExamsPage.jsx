import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CalendarDays, ClipboardList, RefreshCw } from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import { Badge, Button, Card, EmptyState, PageHeader, SectionHeader } from './ui';

const sections = {
  bank: ['Question bank', 'Write and reuse multiple-choice questions. Your bank is private to your account.'],
  builder: ['Exam builder', 'Select questions, set a pass mark and assign the exam to the current candidate.'],
  results: ['Exam results', 'Review scheduled exams, scores and individual responses for the current candidate.'],
  assigned: ['Assigned exams', 'Each exam accepts one submission. Closing times use your device time zone.']
};
const field = 'crm-field block mt-1.5 w-full px-3 py-2 text-sm';
const panel = 'p-4 sm:p-6 space-y-4';
const dateLabel = value => new Date(value).toLocaleString(undefined, {dateStyle:'medium', timeStyle:'short'});
const localValue = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
const letters = ['A','B','C','D'];

function QuestionBank({questions, busy, run}) {
  const [edit, setEdit] = useState(null);
  const [search, setSearch] = useState('');
  const matches = questions.filter(q => (q.text+' '+q.category).toLowerCase().includes(search.trim().toLowerCase()));
  function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {
      category:data.get('category'), text:data.get('text'), options:data.getAll('option'),
      correctAnswerIndex:Number(data.get('correct')), explanation:data.get('explanation')
    };
    run(async request => {
      await request(edit ? '/bank/'+edit.id : '/bank', body, edit ? 'PUT' : 'POST');
      form.reset();
      setEdit(null);
      return 'Question saved.';
    });
  }
  return <div className="grid lg:grid-cols-2 items-start gap-5">
    <Card className={panel}>
      <SectionHeader title={edit ? 'Edit question' : 'New question'} subtitle="Editing a question leaves existing assignments unchanged." />
      <form className="space-y-4" key={edit?.id || 'create'} onSubmit={save}>
        <label className="block">Subject<input className={field} name="category" maxLength={80} defaultValue={edit?.category || 'General'} required /></label>
        <label className="block">Question<textarea rows={3} className={field} name="text" maxLength={1200} defaultValue={edit?.text} required /></label>
        <fieldset className="space-y-2">
          <legend className="text-secondary font-semibold">Select the correct answer</legend>
          {letters.map((letter,i) => <div key={letter} className="flex items-center gap-3">
            <input type="radio" className="w-4 h-4 shrink-0" aria-label={'Correct answer '+letter} name="correct" value={i} required defaultChecked={edit?.correctAnswerIndex===i}/>
            <input name="option" className={field} placeholder={'Option '+letter} aria-label={'Option '+letter} maxLength={500} defaultValue={edit?.options[i]} required />
          </div>)}
        </fieldset>
        <label className="block">Explanation (optional)<textarea rows={2} name="explanation" maxLength={1000} className={field} defaultValue={edit?.explanation}/></label>
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy} type="submit">{edit?'Save changes':'Save question'}</Button>
          {edit && <Button variant="secondary" type="button" disabled={busy} onClick={()=>setEdit(null)}>Cancel edit</Button>}
        </div>
      </form>
    </Card>
    <Card className={panel}>
      <SectionHeader title={'Saved questions ('+questions.length+')'}/>
      <input className="crm-search w-full py-3 px-4" type="search" aria-label="Search questions" placeholder="Search questions or subjects" value={search} onChange={e=>setSearch(e.target.value)}/>
      {!matches.length && <p className="text-content-secondary">{questions.length?'No matches.':'Save your first question to start building an exam.'}</p>}
      <div className="divide-y divide-surface-border">
        {matches.map(q=><article key={q.id} className="crm-row p-3 space-y-2">
          <Badge variant="info">{q.category}</Badge>
          <p className="font-semibold">{q.text}</p>
          <p className="text-status-success text-secondary">Correct answer · {q.options[q.correctAnswerIndex]}</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={busy} onClick={()=>{setEdit(q);window.scrollTo(0,0);}}>Edit</Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={()=>{
              if(window.confirm('Remove this question from your bank? Assigned exams keep their copy.'))
                run(async request=>{
                  await request('/bank/'+q.id,undefined,'DELETE');
                  if(edit?.id===q.id)setEdit(null);
                  return 'Question removed.';
                });
            }}>Remove</Button>
          </div>
        </article>)}
      </div>
    </Card>
  </div>;
}

function Builder({questions, busy, run}) {
  const [selected,setSelected] = useState([]);
  const [closing] = useState(()=>localValue(new Date(Date.now()+7*86400000)));
  if(!questions.length)return <EmptyState icon={<BookOpen/>} title="Your question bank is empty" description="Open Question bank and save a question to start building an exam."/>;
  function assign(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const data=new FormData(form);
    run(async request=>{
      const result=await request('', {
        title:data.get('title'), questionIds:selected, passMark:Number(data.get('passMark')),
        opensAt:data.get('opensAt') ? new Date(data.get('opensAt')).toISOString() : null,
        closesAt:new Date(data.get('closesAt')).toISOString()
      });
      form.reset();
      setSelected([]);
      return 'Assigned “'+result.exam.title+'”. Check Exam results to track progress.';
    });
  }
  return <form className="grid lg:grid-cols-2 items-start gap-5" onSubmit={assign}>
    <Card className={panel}>
      <SectionHeader title="Exam settings"/>
      <label className="block">Exam title<input className={field} name="title" maxLength={120} required /></label>
      <label className="block">Pass mark (%)<input type="number" className={field} name="passMark" min={1} max={100} defaultValue={70} required /></label>
      <label className="block">Opens (leave blank for now)<input type="datetime-local" name="opensAt" className={field}/></label>
      <label className="block">Closes<input type="datetime-local" name="closesAt" className={field} defaultValue={closing} required /></label>
      <p className="text-secondary text-content-secondary">Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}. Candidates get one attempt.</p>
      <Button type="submit" disabled={busy||!selected.length}>Assign exam</Button>
    </Card>
    <Card className={panel}>
      <SectionHeader title={'Choose questions ('+selected.length+'/50)'} subtitle="Questions appear in the order you select them."/>
      {questions.map(q=><label key={q.id} className="crm-row flex items-start gap-3 px-3 py-2 cursor-pointer">
        <input type="checkbox" className="mt-1 shrink-0" checked={selected.includes(q.id)} disabled={!selected.includes(q.id)&&selected.length>=50}
          onChange={e=>setSelected(e.target.checked?[...selected,q.id]:selected.filter(id=>id!==q.id))}/>
        <span className="min-w-0"><span className="block text-caption text-accent">{q.category}</span>{q.text}</span>
        {selected.includes(q.id)&&<Badge variant="info">{selected.indexOf(q.id)+1}</Badge>}
      </label>)}
    </Card>
  </form>;
}

function ExamDetails({exam, learner, busy, run, close}) {
  const taking=learner && exam.status==='open';
  const [answers,setAnswers]=useState(()=>Array(exam.questions.length).fill(null));
  const remaining=answers.filter(a=>a===null).length;
  function submit(event) {
    event.preventDefault();
    if(!taking||remaining || !window.confirm('Submit this exam for grading? You cannot change your answers afterwards.'))return;
    run(async request=>{
      const {result}=await request('/'+exam.id+'/submit',{answers});
      close();
      return 'Graded · '+result.score+' / '+result.total+' · '+result.percent+'% · '+(result.passed?'Passed':'Below pass mark');
    });
  }
  return <form className="space-y-4" onSubmit={submit}>
    <SectionHeader title={exam.title} subtitle={'Closes '+dateLabel(exam.closesAt)+' · Pass mark '+exam.passMark+'%'}
      actions={<Button type="button" variant="secondary" disabled={busy} onClick={()=>{
        if(remaining===answers.length || window.confirm('Leave and discard your unsent answers?'))close();
      }}>Back to exams</Button>}/>
    {exam.questions.map((q,i)=><Card key={i} className={panel}>
      <fieldset className="space-y-2">
        <legend className="font-semibold">{i+1}. {q.text}</legend>
        {q.options.map((option,j)=><label key={j} className="crm-row flex flex-wrap items-center gap-2 rounded-lg p-3 border border-surface-border">
          {taking&&<input type="radio" name={'question-'+i} required disabled={busy} checked={answers[i]===j}
            onChange={()=>setAnswers(previous=>previous.map((a,index)=>index===i?j:a))}/>}
          <span className="flex-1 min-w-0">{letters[j]}. {option}</span>
          {q.selected===j&&<Badge variant="info">Selected</Badge>}
          {q.correctAnswerIndex===j&&<Badge variant="success">Correct</Badge>}
        </label>)}
      </fieldset>
      {q.explanation&&<p className="text-content-secondary text-secondary">{q.explanation}</p>}
    </Card>)}
    {taking&&<div className="flex items-center flex-wrap gap-3">
      <Button type="submit" disabled={busy||remaining>0}>Submit exam</Button>
      <span className="text-secondary text-content-secondary">{remaining} unanswered</span>
    </div>}
  </form>;
}

const badge={scheduled:'pending',open:'info',cancelled:'danger',graded:'success',closed:'neutral'};

function ExamList({exams, learner, busy, run, show}) {
  if(!exams.length)return <EmptyState icon={<ClipboardList/>} title="No assigned exams" description={learner?'Your assigned exams will appear here.':'Assign an exam from Exam builder.'}/>;
  return <div className="space-y-4">
    {exams.map(exam=>{
      const {status,result}=exam;
      const start=learner&&status==='open';
      return <Card key={exam.id} className={panel}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-section mr-auto">{exam.title}</h2>
          <Badge variant={badge[status]} className="capitalize">{status}</Badge>
        </div>
        <p className="text-content-secondary text-secondary">{exam.count} {exam.count===1?'question':'questions'} · Pass mark {exam.passMark}%</p>
        <p className="text-content-secondary text-secondary"><CalendarDays size={15} className="inline mr-2"/>{dateLabel(exam.opensAt)} – {dateLabel(exam.closesAt)}</p>
        {result && <div className="flex items-center flex-wrap gap-3">
          <strong>{result.score} / {result.total} · {result.percent}%</strong>
          <Badge variant={result.passed?'success':'danger'}>{result.passed?'Passed':'Below pass mark'}</Badge>
          <span className="text-caption text-content-secondary">Submitted {dateLabel(result.submittedAt)}</span>
        </div>}
        <div className="flex flex-wrap gap-2">
          {(!learner||start||result)&&<Button disabled={busy} variant={start?'primary':'secondary'} onClick={()=>run(async request=>{
            const data=await request('/'+exam.id);
            show(data.exam);
            window.scrollTo(0,0);
          })}>{start?'Start exam':result?'Review answers':'Preview exam'}</Button>}
          {!learner&&['scheduled','open'].includes(status)&&<Button variant="ghost" disabled={busy} onClick={()=>{
            if(window.confirm('Cancel this assignment? The candidate will no longer be able to submit it.'))
              run(async request=>{
                await request('/'+exam.id+'/cancel',{});
                return 'Assignment cancelled.';
              });
          }}>Cancel assignment</Button>}
        </div>
      </Card>;
    })}
  </div>;
}

function ExamWorkspace({section,account,candidateId}) {
  const learner=section==='assigned';
  const bank=section==='bank'||section==='builder';
  const [data,setData]=useState(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState(null);
  const [detail,setDetail]=useState(null);
  const [version,setVersion]=useState(0);
  const request=useCallback(async(path='',body,method=body?'POST':'GET',signal)=>{
    const response=await fetch('/api/exams'+path,{
      method,signal,cache:'no-store',
      headers:{'X-Account-Id':account.id,'X-Candidate-Id':candidateId||'', 'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    const result=await response.json().catch(()=>({}));
    if(!response.ok||!result.success) throw new Error(result.message||'Could not load exams. Refresh to retry.');
    return result;
  },[account.id,candidateId]);

  useEffect(()=>{
    const controller=new AbortController();
    request(bank?'/bank':'',undefined,'GET',controller.signal).then(setData).catch(error=>{
      if(!controller.signal.aborted)setNotice({error:true,text:error.message});
    });
    return ()=>controller.abort();
  },[request,bank,version]);

  useEffect(()=>{
    if(!data?.exams||detail||busy)return;
    const now=Date.now();
    const upcoming=data.exams.flatMap(exam=>[Date.parse(exam.opensAt),Date.parse(exam.closesAt)]).filter(t=>t>now);
    const timer=setTimeout(()=>setVersion(v=>v+1),Math.min(60000,...upcoming.map(t=>t-now+250)));
    return ()=>clearTimeout(timer);
  },[data,detail,busy]);

  async function run(work) {
    if(busy)return;
    setBusy(true);
    setNotice(null);
    try {
      const text=await work(request);
      if(text){setNotice({text});setVersion(v=>v+1);}
    } catch(error) {
      setNotice({error:true,text:error.message});
    } finally { setBusy(false); }
  }

  const [title,subtitle]=sections[section];
  return <div className="max-w-6xl mx-auto p-4 sm:p-7 space-y-5 text-content-primary">
    <PageHeader title={title} subtitle={subtitle} actions={!detail&&<Button variant="secondary" disabled={busy} icon={<RefreshCw size={15}/>} onClick={()=>{setNotice(null);setVersion(v=>v+1);}}>Refresh exams</Button>}/>
    {notice&&<p role="status" className={'rounded-xl px-4 py-3 '+(notice.error?'crm-danger':'crm-success')}>{notice.text}</p>}
    {!data&&!notice&&<p role="status">Loading…</p>}
    {data&&section==='bank'&&<QuestionBank {...{questions:data.questions,busy,run}}/>}
    {data&&section==='builder'&&<Builder {...{questions:data.questions,busy,run}}/>}
    {detail?<ExamDetails key={detail.id} {...{exam:detail,learner,busy,run}} close={()=>{setDetail(null);setVersion(v=>v+1);window.scrollTo(0,0);}}/>
      :data&&!bank&&<ExamList {...{exams:data.exams,learner,busy,run,show:setDetail}}/>}
  </div>;
}

function SelectedExamView({section}) {
  const {candidateId,account}=useForensics();
  return <ExamsPage {...{section,candidateId,account}}/>;
}

export default function ExamsPage({section='assigned',account,candidateId}) {
  if(!account)return <SelectedExamView section={section}/>;
  if(section!=='bank'&&!candidateId)return <p className="p-5">Choose a candidate to work with exams.</p>;
  return <ExamWorkspace key={[section,account.id,candidateId].join('/')} {...{section,account,candidateId}}/>;
}
