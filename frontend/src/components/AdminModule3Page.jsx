import {Link} from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import {
  Edit3,
  Clock,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  BookOpen,
  ShieldCheck,
  Layers,
  Image as ImageIcon,
  Check,
  XCircle,
  FileCheck2,
  Maximize2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import { PageHeader, StatCard, Card, CardHeader, CardBody, Badge, Button } from './ui';
import { WRITING_TOPICS } from '../data/writingTopics';

export const AdminModule3Page = () => {
  const {
    tasks,
    approveTask,
    flagTask,
    clearTask,
    submitWritingPractice,
    notifications,
    checkTaskFromNotification,
    getModule2TimeStatus
  } = useForensics();
  const {candidateStorage}=useForensics();

  const [toastMessage, setToastMessage] = useState(null);
  const [auditNote, setAuditNote] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const timeStatus = typeof getModule2TimeStatus === 'function' ? getModule2TimeStatus() : null;

  const handleResetWritingTask = async () => {
    if (clearTask) {
      if (!await clearTask('mod-3-writing')) return;
      showToast('Module 3 handwriting task reset to PENDING.');
    }
  };

  const handleApprove = async () => {
    if (approveTask) {
      if (!await approveTask('mod-3-writing', auditNote.trim() || 'Handwritten notes verified, legible, and compliance approved.')) return;
      showToast('Handwriting verified and approved!');
      setAuditNote('');
    }
  };

  const handleFlag = async () => {
    if (flagTask) {
      if (!await flagTask('mod-3-writing', auditNote.trim() || 'Handwriting illegible or incomplete notebook pages.')) return;
      showToast('Handwriting rejected. Candidate notified to rewrite.');
      setAuditNote('');
    }
  };

  const writingTask = tasks.find(t => t.id === 'mod-3-writing') || {
    id: 'mod-3-writing',
    title: 'Writing Practice',
    status: 'PENDING',
    photos: []
  };

  // Active topic management
  const [activeTopic, setActiveTopic] = useState(() => WRITING_TOPICS[0]);
  const [topicHistory, setTopicHistory] = useState(() => WRITING_TOPICS);
  const [isGenerating, setIsGenerating] = useState(false);
  const [topicFeedback, setTopicFeedback] = useState(null);
  const [zoomPhoto, setZoomPhoto] = useState(null);

  // Gemini Key status
  const [geminiStatus, setGeminiStatus] = useState(null);

  // Fetch active topic from backend on mount
  useEffect(() => {
    const fetchActiveTopic = async () => {
      try {
        const res = await fetch('/api/tasks/daily-writing-topic');
        const data = await res.json();
        if (data.success && data.topic) {
          setActiveTopic(data.topic);
          setTopicHistory(prev => {
            const exists = prev.some(t => t.title === data.topic.title);
            return exists ? prev : [data.topic, ...prev];
          });
        }
      } catch (err) {
        console.warn('[AdminModule3Page] Failed to fetch active topic:', err);
      }
    };

    const fetchGeminiStatus = async () => {
      try {
        const res = await fetch('/api/tasks/daily-writing-topic/status');
        const data = await res.json();
        if (data.success) {
          setGeminiStatus(data);
        }
      } catch (e) {}
    };

    fetchActiveTopic();
    fetchGeminiStatus();
  }, []);

  // Handler to generate a brand-new, unique topic via Gemini AI
  const handleGenerateFreshTopic = async () => {
    setIsGenerating(true);
    try {
      const res = await fetch('/api/tasks/daily-writing-topic/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success && data.topic) {
        setActiveTopic(data.topic);
        setTopicHistory(prev => {
          const filtered = prev.filter(t => t.id !== data.topic.id && t.title !== data.topic.title);
          return [data.topic, ...filtered];
        });
        candidateStorage.setItem('active_writing_topic_id', data.topic.id);
        candidateStorage.setItem('active_writing_topic_title', data.topic.title);

        setTopicFeedback(data.topic.source==='gemini-ai'?'New Gemini topic assigned to all candidates.':'Gemini unavailable. A local topic was assigned to all candidates.');
        fetch('/api/tasks/daily-writing-topic/status').then(r=>r.json()).then(setGeminiStatus).catch(()=>{});
        setTimeout(() => setTopicFeedback(null), 4500);
      }
    } catch (err) {
      setTopicFeedback('Failed to generate topic. Please try again.');
      setTimeout(() => setTopicFeedback(null), 3500);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectTopic = async topic=>{
    if(isGenerating||topic.title===activeTopic.title)return;
    setIsGenerating(true);
    try{
      const res=await fetch('/api/tasks/daily-writing-topic/select',{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(topic)});
      const data=await res.json();
      if(!res.ok)throw new Error(data.message);
      setActiveTopic(data.topic);
      setTopicFeedback('Assigned to all candidates for today.');
    }catch(error){setTopicFeedback(error.message||'Topic could not be assigned.');}
    finally{setIsGenerating(false);}
  };

  const photosList = writingTask.images?.map(page=>page.dataUrl) || writingTask.photos || [];

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto font-sans">

      {/* Floating Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-surface-card border border-status-success/25 text-status-success shadow-card animate-in slide-in-from-bottom-5">
          <Sparkles className="w-4 h-4 text-status-success shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
          onClick={() => setZoomPhoto(null)}
        >
          <div className="max-w-4xl max-h-[90vh] relative">
            <img
              src={zoomPhoto}
              alt="Handwriting zoom"
              className="max-h-[85vh] max-w-full object-contain rounded-2xl border border-surface-border shadow-card"
            />
            <p className="text-center text-xs text-content-secondary mt-2 font-mono">
              Click anywhere to close preview
            </p>
          </div>
        </div>
      )}

      {/* Page Header */}
      <PageHeader
        badge={
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25 text-xs font-mono font-bold">
              <Edit3 className="w-3.5 h-3.5 text-status-success" />
              <span>MODULE 03 CONTROL CONSOLE</span>
            </span>
            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent-border text-[11px] font-mono">
              <Sparkles className="w-3 h-3 text-accent" />
              <span>{activeTopic.source==='gemini-ai' ? 'GEMINI TOPIC' : 'LOCAL TOPIC'}</span>
            </span>
          </div>
        }
        title="Module 3: Handwritten Writing Practice"
        subtitle="Generate or select today’s assignment for all candidates. Check the selected candidate’s pages and record a verdict."
        actions={
          <div className="flex items-center space-x-2">
            <Button
              variant="secondary"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetWritingTask}
            >
              Reset Task
            </Button>
            <button
              type="button"
              onClick={handleGenerateFreshTopic}
              disabled={isGenerating}
              className="crm-control px-4 py-2 crm-primary text-xs font-bold flex items-center space-x-1.5 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Synthesizing Topic...' : 'Generate a new topic'}</span>
            </button>
          </div>
        }
      />

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Daily Topic"
          value={
            <span className="text-lg font-bold truncate block text-content-primary" title={activeTopic.title}>
              {activeTopic.title.split(':')[0]}
            </span>
          }
          subtext={activeTopic.category || 'Backend Development'}
          icon={<BookOpen className="w-4 h-4 text-status-success" />}
        />
        <StatCard
          label="Time Window (Module 2 Synced)"
          value={timeStatus?.isActive ? 'Active (7–10 PM)' : 'Locked'}
          subtext={timeStatus?.isActive ? 'Evening handwriting window open' : `Opens in (${timeStatus?.countdownOpen || 'Off-Hours'})`}
          variant={timeStatus?.isActive ? 'success' : 'warning'}
          icon={<Clock className="w-4 h-4 text-status-warning" />}
        />
        <StatCard
          label="Submitted Photo Sheets"
          value={`${photosList.length} Uploaded`}
          subtext={photosList.length > 0 ? 'Candidate uploaded photos' : 'Awaiting physical sheets'}
          icon={<ImageIcon className="w-4 h-4 text-accent" />}
          variant={photosList.length > 0 ? 'success' : 'default'}
        />
        <StatCard
          label="Module Compliance Status"
          value={writingTask.status === 'VERIFIED' ? 'Verified' : writingTask.auditorVerdict === 'REJECTED' ? 'Flagged' : photosList.length > 0 ? 'Under Review' : 'Pending'}
          subtext={writingTask.auditorVerdict ? `Verdict: ${writingTask.auditorVerdict}` : photosList.length > 0 ? 'Photos ready for audit' : 'Pending candidate submission'}
          variant={writingTask.status === 'VERIFIED' ? 'success' : writingTask.auditorVerdict === 'REJECTED' ? 'danger' : photosList.length > 0 ? 'warning' : 'default'}
          icon={<ShieldCheck className="w-4 h-4" />}
        />
      </div>

      {/* Main Grid: Topic Manager & Handwriting Inspection */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* Left Column: Topic Selector & Points (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">

          {/* Generator Command Card */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-status-success" />
                <h3 className="text-sm font-bold text-content-primary">Dynamic AI Topic Generator</h3>
              </div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-status-success/10 text-status-success border border-status-success/25">
                Never Repeats
              </span>
            </CardHeader>
<CardBody className="space-y-4">


            <p className="text-xs text-content-secondary leading-relaxed">
              Every click produces a <span className="text-status-success font-semibold">brand-new, completely different topic</span> and 10 bullet points. Topics are generated in simple English tailored for handwriting in a physical paper notebook.
            </p>

            <button
              type="button"
              onClick={handleGenerateFreshTopic}
              disabled={isGenerating}
              className="crm-control w-full py-2.5 px-4 crm-primary font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>{isGenerating ? 'Generating topic…' : '✨ Generate Brand-New Different Topic'}</span>
            </button>

            {topicFeedback && (
              <div className="p-3 rounded-xl bg-status-success/10 border text-status-success text-xs font-mono flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-status-success shrink-0 mt-0.5" />
                <span className="leading-snug">{topicFeedback}</span>
              </div>
            )}

</CardBody></Card>

          {/* Points Preview Card for Current Active Topic */}
          <Card>
<CardHeader className="border-b border-surface-border pb-3 flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-status-success/10 text-status-success">
                    {activeTopic.category}
                  </span>
                  <span className="text-[11px] font-mono text-content-secondary">
                    {activeTopic.source === 'gemini-ai' ? '✨ Gemini AI' : 'Local generator'}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-content-primary mt-1 leading-snug">
                  "{activeTopic.title}"
                </h4>
                <p className="text-xs text-content-secondary mt-1 leading-relaxed">
                  {activeTopic.description}
                </p>
              </div>
              <Badge variant="success">Active</Badge>
            </CardHeader>
<CardBody className="space-y-4">


            <div className="space-y-1">
              <span className="text-[11px] font-mono font-semibold text-content-secondary uppercase tracking-wider">
                10 Handwriting Points (Physical Notebook Assignment):
              </span>
              <ol className="space-y-2 text-xs text-content-secondary list-decimal list-inside leading-relaxed max-h-[300px] overflow-y-auto pr-1 pt-1">
                {activeTopic.points.map((pt, idx) => (
                  <li key={idx} className="p-1.5 rounded-lg bg-surface-elevated border border-surface-border">
                    <span className="text-content-primary">{pt}</span>
                  </li>
                ))}
              </ol>
            </div>

</CardBody></Card>

          {/* Topic Catalog / History */}
          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div className="flex items-center space-x-2">
                <Layers className="w-4 h-4 text-content-secondary" />
                <h3 className="text-sm font-bold text-content-primary">Topic Catalog & History</h3>
              </div>
              <span className="text-xs text-content-secondary font-mono">{topicHistory.length} available</span>
            </CardHeader>
<CardBody className="space-y-4">


            <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
              {topicHistory.map((topic, idx) => {
                const isSelected = topic.title === activeTopic.title;
                return (
                  <button
                    key={topic.id || idx}
                    type="button"
                    onClick={() => handleSelectTopic(topic)}
                    className={`crm-control w-full text-left p-3 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-status-success/10 border-status-success/25 text-status-success ring-1 ring-teal-500/30 shadow-sm'
                        : 'crm-row bg-surface-elevated border-surface-border text-content-secondary'
                    }`}
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface-elevated text-content-secondary">
                          {topic.category}
                        </span>
                        {isSelected && (
                          <span className="text-[11px] font-bold text-status-success flex items-center space-x-1">
                            <Check className="w-3 h-3" />
                            <span>ACTIVE</span>
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-semibold text-content-primary mt-1 leading-snug line-clamp-1">
                        {topic.title}
                      </h4>
                    </div>

                    <span className="text-[11px] text-content-secondary font-mono shrink-0">
                      10 Pts
                    </span>
                  </button>
                );
              })}
            </div>

</CardBody></Card>

        </div>

        {/* Right Column: Submitted Handwritten Photo Inspection (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">

          <Card>
<CardHeader className="flex items-center justify-between border-b border-surface-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-content-primary">Submitted Notebook Photos</h3>
                <p className="text-xs text-content-secondary mt-0.5">Physical handwritten answer sheets photographed by candidate</p>
              </div>
              <Badge variant={photosList.length > 0 ? "success" : "neutral"}>
                {photosList.length} Photos Uploaded
              </Badge>
            </CardHeader>
<CardBody className="space-y-4">


            {/* Photos Grid */}
            {photosList.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {photosList.map((photoUri, index) => (
                  <div
                    key={index}
                    className="relative group rounded-xl overflow-hidden border border-surface-border bg-surface-card border-surface-border shadow-sm aspect-[4/3] flex items-center justify-center shadow-card cursor-pointer"
                    onClick={() => setZoomPhoto(photoUri)}
                  >
                    <img
                      src={photoUri}
                      alt={`Handwriting Page ${index + 1}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    <div className="absolute inset-0 bg-surface-card/95 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-3 text-center">
                      <Maximize2 className="w-6 h-6 text-content-primary mb-1" />
                      <span className="text-xs font-bold text-content-primary">Click to Enlarge Page {index + 1}</span>
                    </div>

                    <div className="absolute top-2 left-2 bg-surface-elevated border-surface-border px-2 py-0.5 rounded-md border border-surface-border text-[11px] font-mono text-accent font-bold">
                      Page {index + 1}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-surface-elevated border border-surface-border p-8 text-center text-content-secondary py-12 flex flex-col items-center justify-center">
                <ImageIcon className="w-10 h-10 text-content-secondary mb-2" />
                <p className="font-semibold text-content-secondary">No handwritten photos uploaded yet</p>
                <p className="text-[11px] text-content-secondary mt-1 max-w-xs">
                  When the candidate photographs and uploads their handwritten notebook pages, they will appear here for visual audit.
                </p>

              </div>
            )}

            {writingTask.images?.map(page => (
              <details key={page.id} className="rounded-xl border border-surface-border p-3 text-sm break-words">
                <summary className="cursor-pointer font-semibold">Page {page.pageNumber} · {page.fileName} · {page.fileSize} · {page.duplicate ? 'Previously uploaded' : 'First upload'}</summary>
                <p className="mt-2">{page.exifData?.resolution} · {page.device || 'Camera unknown'} · {page.exifData?.dateTimeOriginal || 'Capture time unknown'}</p>
                <p className="font-mono text-xs break-all">SHA-256 {page.sha256}</p>
                <p>OCR {page.ocr?.confidence != null ? Math.round(page.ocr.confidence*100)+'%' : 'unavailable'}</p>
                <p className="whitespace-pre-wrap">{page.ocr?.extractedText || 'No readable text detected'}</p>
              </details>
            ))}
            {/* Auditor Verdict Action Bar */}
            <div className="pt-4 border-t border-surface-border space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <input
                  type="text"
                  placeholder="Supervisor audit notes / legibility feedback..."
                  value={auditNote}
                  onChange={(e) => setAuditNote(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-xl bg-surface-elevated border border-surface-border text-content-primary placeholder:text-content-secondary focus-visible:outline-accent focus:border-accent"
                />

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleFlag}
                    disabled={writingTask.status!=='SUBMITTED'}
                    className="crm-control px-3.5 py-2 bg-status-danger/10 hover:bg-status-danger/15 disabled:opacity-40 disabled:cursor-not-allowed text-status-danger border border-status-danger/25 text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Request Rewrite</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={writingTask.status!=='SUBMITTED'}
                    className="crm-control px-4 py-2 crm-approve disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve Handwriting</span>
                  </button>
                </div>
              </div>
            </div>


</CardBody></Card>

          <Card className="p-4 space-y-3">
            <h3 className="font-semibold text-content-primary">Writing topic source</h3>
            <p className="text-sm text-content-secondary">{activeTopic.source==='gemini-ai'?'Generated by Gemini':activeTopic.source==='supervisor'?'Assigned by supervisor':'Local topic bank'}</p>
            <p className="text-sm text-content-secondary">{geminiStatus?.lastCheck?.message || 'Check the Gemini connection under Integrations.'}</p>
            <Link className="inline-block text-sm text-accent underline" to="/admin/integrations">Manage integrations</Link>
          </Card>

        </div>

      </div>

      <PracticeStudio moduleId={3} />
    </div>
  );
};

export default AdminModule3Page;
import PracticeStudio from './PracticeStudio';
