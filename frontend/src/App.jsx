import React, {useState,useEffect} from 'react';
import { ShieldCheck } from 'lucide-react';
import ThemeSwitch from './components/ThemeSwitch';
import Access from './components/Access';
import LoginIntro from './components/LoginIntro';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ForensicProvider, useForensics } from './context/ForensicContext';
import { AdminLayout } from './components/AdminLayout';
import { SubjectHub } from './components/SubjectHub';
import { AdminGate } from './components/AdminGate';
import { EnglishQuizModal } from './components/EnglishQuizModal';

function WorkspaceHeader({controls}) {
  return (
    <header className="flex items-center gap-2 px-3 sm:px-6 py-3">
      <div className="mr-auto flex items-center gap-2 font-semibold">
        <span data-workspace-logo="" className="crm-primary grid h-8 w-8 shrink-0 place-items-center rounded-[10px]">
          <ShieldCheck size={18} aria-hidden="true" />
        </span>
        <span className="hidden sm:inline">Sentinel Proctor</span>
      </div>
      <ThemeSwitch />
      {controls}
    </header>
  );
}

function AppLayout({controls}) {
  const location = useLocation();
  const {account}=useForensics();

  // Candidate routes — distraction-free, no admin chrome
  const candidateRoutes = ['/candidate', '/test', '/brother', '/quiz', '/exercise', '/subject', '/module4'];
  const isCandidateRoute = candidateRoutes.some(path =>
    location.pathname === path || location.pathname.startsWith(`${path}/`)
  );

  if (isCandidateRoute && account.role==='admin')return <Navigate to="/admin" replace/>;
  if (isCandidateRoute) {
    // Candidate: themed shell, no sidebar or admin chrome
    return (
      <div className="min-h-screen w-full flex flex-col font-sans bg-surface-base text-content-primary">
        <WorkspaceHeader controls={controls} />
        <Routes>
          <Route path="/test" element={<SubjectHub />} />
          <Route path="/candidate" element={<SubjectHub />} />
          <Route path="/brother" element={<SubjectHub />} />
          <Route path="/subject" element={<SubjectHub />} />
          <Route path="/exercise" element={<SubjectHub />} />
          <Route path="/exercise/english" element={<EnglishQuizModal isOpen={true} onClose={() => window.location.href = '/test'} />} />
          <Route path="/module4" element={<SubjectHub startDrills/>} />
          <Route path="/quiz" element={<EnglishQuizModal isOpen={true} onClose={() => window.location.href = '/test'} />} />
        </Routes>
      </div>
    );
  }

  if(account.role!=='admin')return <Navigate to="/test" replace/>;
  // Admin routes — wrapped in AdminLayout (sidebar + lockdown banner + mobile bar)
  return (
    <AdminLayout controls={controls}><AdminGate /></AdminLayout>
  );
}

export function App() {
  const [welcomeName, setWelcomeName] = useState('');
  const dismiss = React.useCallback(() => setWelcomeName(''), []);
  return (
    <>
      <div className={welcomeName ? "workspace-opening" : undefined} style={{display:"contents"}}>
        <Session onSignIn={setWelcomeName} />
      </div>
      {welcomeName && <LoginIntro name={welcomeName} onFinish={dismiss} />}
    </>
  );
}

function Session({onSignIn}) {
  const [account,setAccount]=useState();
  const [candidates,setCandidates]=useState([]);
  const [selected,setSelected]=useState('');
  const [loadError,setLoadError]=useState('');
  async function refreshCandidates(){
    try{
      const response=await fetch('/api/sync/candidates');
      if(!response.ok)throw new Error();
      const {users}=await response.json();
      setCandidates(users);
      setLoadError('');
    }catch{setLoadError('Cannot load candidates. Refresh to retry.')}
  }
  useEffect(()=>{
    if(account?.role==='admin')refreshCandidates();
  },[account]);
  useEffect(()=>{
    fetch('/api/auth/me').then(r=>r.json()).then(data=>setAccount(data.user||null)).catch(()=>setAccount(null));
  },[]);
  async function signOut(){
    await fetch('/api/auth/logout',{method:'POST'});
    setAccount(null);setSelected('');setCandidates([]);
  }
  if(account===undefined)return <p>Checking session…</p>;
  if(!account)return <Access onLogin={user => {
    setAccount(user);
    if (user && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onSignIn(user.name?.trim() || 'Sentinel Proctor');
    }
  }}/>;
  if(account.role!=='admin'&&!/^\/(test|brother|candidate|subject|exercise|quiz)(\/|$)/.test(location.pathname)){
    return <main className="bg-surface-base min-h-screen"><WorkspaceHeader /><div className="p-6"><a className="crm-control crm-primary inline-block px-4 py-3" href="/test">Continue to candidate workspace</a>
      <button className="ml-4" onClick={signOut}>Sign out</button></div></main>;
  }
  const candidateId=account.role==='admin'?selected:account.id;
  const controls=<Access account={account} signOut={signOut} selected={selected} candidates={candidates}
    onSelect={setSelected} refresh={refreshCandidates} error={loadError}/>;
  if(!candidateId)return <>
    <WorkspaceHeader controls={controls} />
    <main className="max-w-5xl mx-auto p-5 sm:p-10">
    <h1 className="text-2xl font-semibold mb-4">Choose an assessment</h1>
    <p className="mb-6">Select a candidate to review their work or open your account menu to add one.</p>
    {loadError&&<p role="alert">{loadError}</p>}
    <button className="crm-control crm-secondary text-accent font-semibold" onClick={refreshCandidates}>Refresh candidates</button>
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {candidates.map(user=><button key={user._id} onClick={()=>setSelected(user._id)} className="crm-card crm-row text-left p-5 text-base font-semibold">
        {user.name}<span className="block mt-1 text-secondary text-content-secondary">{user.email}</span>
      </button>)}
    </div>
    </main>
  </>;
  return (
    <ForensicProvider key={candidateId} account={account} candidateId={candidateId} signOut={signOut}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AppLayout controls={controls} />
      </BrowserRouter>
    </ForensicProvider>
  );
}

export default App;
