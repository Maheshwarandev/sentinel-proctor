import React, { useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Calendar,
  Clock,
  Camera,
  CheckCircle2,
  Trash2,
  Copy,
  Check,
  Search,
  Maximize2,
  X,
  Download,
  RotateCcw,
  Sparkles,
  Activity,
  Trophy,
  ChevronDown,
  ChevronUp,
  Layers,
  Inbox,
  Terminal,
  Flame,
  FileCheck,
  Cpu
} from 'lucide-react';
import { PageHeader, Badge } from './ui';
import { StatusBadge } from './ui/Badge';
import { useForensics } from '../context/ForensicContext';

export const DailyArchivePage = () => {
  const navigate = useNavigate();
  const {
    archive,
    deleteArchivedItem,
    clearArchive,
    triggerRedLockdown
  } = useForensics();

  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedDateFilter, setSelectedDateFilter] = useState(() => {
    return searchParams.get('date') || 'ALL';
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('ALL'); // 'ALL', 'keyboard', 'image_ocr', 'image_exif'
  const [zoomImage, setZoomImage] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const todayKey = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Compute daily summaries and detect 3-module completion
  const dateSummaries = useMemo(() => {
    const map = {};
    archive.forEach(item => {
      const dKey = item.dateKey || item.formattedDate || 'Recent';
      if (!map[dKey]) {
        map[dKey] = {
          dateKey: dKey,
          displayDate: item.formattedDate || dKey,
          isToday: dKey === todayKey,
          taskIds: new Set(),
          types: new Set(),
          items: []
        };
      }
      if (item.taskId) map[dKey].taskIds.add(item.taskId);
      if (item.type) map[dKey].types.add(item.type);
      map[dKey].items.push(item);
    });

    return Object.values(map).map(day => {
      const hasKeyboard = day.taskIds.has('mod-1-keyboard') || day.types.has('keyboard');
      const hasDuolingo = day.taskIds.has('mod-2-duolingo') || day.types.has('image_ocr') || day.types.has('english_quiz');
      const hasWriting = day.taskIds.has('mod-3-writing') || day.types.has('image_exif');
      const hasTechHardware = day.taskIds.has('mod-4-techhardware') || day.types.has('tech_hardware');
      const uniqueCount = (hasKeyboard ? 1 : 0) + (hasDuolingo ? 1 : 0) + (hasWriting ? 1 : 0) + (hasTechHardware ? 1 : 0);
      const isAllDone = uniqueCount === 4;

      return {
        ...day,
        hasKeyboard,
        hasDuolingo,
        hasWriting,
        hasTechHardware,
        completedCount: uniqueCount,
        isAllThreeDone: isAllDone,
        isAllDone
      };
    });
  }, [archive, todayKey]);

  const todaySummary = useMemo(() => {
    return dateSummaries.find(d => d.isToday) || null;
  }, [dateSummaries]);

  // Track expanded dates (collapsed by default to bundle all 3 modules into 1 daily card)
  const [expandedDates, setExpandedDates] = useState(() => new Set());
  const [collapsedDates, setCollapsedDates] = useState(() => new Set());
  const [expandedQuestionsItemId, setExpandedQuestionsItemId] = useState(null);

  const isDateExpanded = (dateKey) => {
    if (collapsedDates.has(dateKey)) return false;
    if (expandedDates.has(dateKey)) return true;
    if (searchQuery.trim().length > 0) return true; // auto-expand while actively searching
    if (selectedDateFilter === dateKey) return true; // auto-expand if specifically filtered to this date
    return false; // clean, collapsed single card by default
  };

  const toggleDateExpanded = (dateKey) => {
    const currentlyExpanded = isDateExpanded(dateKey);
    if (currentlyExpanded) {
      setCollapsedDates(prev => new Set(prev).add(dateKey));
      setExpandedDates(prev => {
        const next = new Set(prev);
        next.delete(dateKey);
        return next;
      });
    } else {
      setCollapsedDates(prev => {
        const next = new Set(prev);
        next.delete(dateKey);
        return next;
      });
      setExpandedDates(prev => new Set(prev).add(dateKey));
    }
  };

  const handleExpandAll = () => {
    const allKeys = Object.keys(groupedByDate);
    setExpandedDates(new Set(allKeys));
    setCollapsedDates(new Set());
  };

  const handleCollapseAll = () => {
    const allKeys = Object.keys(groupedByDate);
    setCollapsedDates(new Set(allKeys));
    setExpandedDates(new Set());
  };

  const handleSelectDate = (dateKey) => {
    setSelectedDateFilter(dateKey);
    if (dateKey !== 'ALL') {
      // Automatically expand selected date so modules are visible immediately
      setCollapsedDates(prev => {
        const next = new Set(prev);
        next.delete(dateKey);
        return next;
      });
      setExpandedDates(prev => new Set(prev).add(dateKey));
    }
    const newParams = new URLSearchParams(searchParams);
    if (dateKey === 'ALL') {
      newParams.delete('date');
    } else {
      newParams.set('date', dateKey);
    }
    setSearchParams(newParams);
  };

  const handleCopyText = (id, text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleDeleteItem = (id) => {
    deleteArchivedItem(id);
  };

  const handleClearAll = () => {
    clearArchive();
    setShowClearConfirm(false);
  };

  const handleExportJSON = () => {
    if (archive.length === 0) {
      return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(archive, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `brother_compliance_archive_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Filter and search items
  const filteredArchive = useMemo(() => {
    return archive.filter(item => {
      // Date filter
      if (selectedDateFilter !== 'ALL') {
        const itemDateKey = item.dateKey || item.formattedDate;
        if (itemDateKey !== selectedDateFilter && item.formattedDate !== selectedDateFilter) {
          return false;
        }
      }
      // Type filter
      if (filterType !== 'ALL') {
        if (filterType === 'image_ocr' || filterType === 'english_quiz') {
          if (item.type !== 'image_ocr' && item.type !== 'english_quiz' && item.taskId !== 'mod-2-duolingo') {
            return false;
          }
        } else if (filterType === 'tech_hardware') {
          if (item.type !== 'tech_hardware' && item.taskId !== 'mod-4-techhardware') {
            return false;
          }
        } else if (filterType === 'image_exif') {
          if (item.type !== 'image_exif' && item.taskId !== 'mod-3-writing') {
            return false;
          }
        } else if (filterType === 'keyboard') {
          if (item.type !== 'keyboard' && item.taskId !== 'mod-1-keyboard') {
            return false;
          }
        } else if (item.type !== filterType) {
          return false;
        }
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const textMatch = item.submissionText?.toLowerCase().includes(query) || item.ocrData?.text?.toLowerCase().includes(query);
        const titleMatch = item.taskTitle?.toLowerCase().includes(query);
        const notesMatch = item.auditorNotes?.toLowerCase().includes(query);
        const dateMatch = item.formattedDate?.toLowerCase().includes(query);
        const streakMatch = (item.streakDetected || item.ocrData?.streakDetected || '').toLowerCase().includes(query);
        const deviceMatch = item.exifData?.deviceModel?.toLowerCase().includes(query);
        const quizMatch = (item.type === 'english_quiz' || item.quizScore !== undefined) && ('english'.includes(query) || 'quiz'.includes(query) || 'assessment'.includes(query));
        const techMatch = (item.type === 'tech_hardware' || item.taskId === 'mod-4-techhardware') && ('developer'.includes(query) || 'terminal'.includes(query) || 'git'.includes(query) || 'hardware'.includes(query));
        return textMatch || titleMatch || notesMatch || dateMatch || streakMatch || deviceMatch || quizMatch || techMatch;
      }
      return true;
    });
  }, [archive, selectedDateFilter, filterType, searchQuery]);

  // Group by date
  const groupedByDate = useMemo(() => {
    const groups = {};
    filteredArchive.forEach(item => {
      const dateKey = item.dateKey || item.formattedDate || 'Recent';
      if (!groups[dateKey]) {
        groups[dateKey] = {
          displayDate: item.formattedDate || dateKey,
          items: []
        };
      }
      groups[dateKey].items.push(item);
    });
    return groups;
  }, [filteredArchive]);

  // Statistics
  const totalDaysCount = useMemo(() => {
    const dates = new Set(archive.map(a => a.dateKey));
    return dates.size;
  }, [archive]);

  const keyboardCount = useMemo(() => archive.filter(a => a.type === 'keyboard' || a.taskId === 'mod-1-keyboard').length, [archive]);
  const duolingoCount = useMemo(() => archive.filter(a => a.type === 'image_ocr' || a.type === 'english_quiz' || a.taskId === 'mod-2-duolingo').length, [archive]);
  const writingCount = useMemo(() => archive.filter(a => a.type === 'image_exif' || a.taskId === 'mod-3-writing').length, [archive]);
  const techHardwareCount = useMemo(() => archive.filter(a => a.type === 'tech_hardware' || a.taskId === 'mod-4-techhardware').length, [archive]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 font-sans">

      <PageHeader
        title="Daily Submission Archive"
        subtitle="Search approved work, scores, uploaded pages, and supervisor feedback."
        badge={
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="success"><Archive className="w-3 h-3 mr-1" />Approved work Ledger</Badge>
            <span className="text-xs text-content-secondary">Subject: Brother</span>
          </div>
        }
        actions={
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center shrink-0">
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <div className="text-[11px] uppercase text-content-muted font-semibold">Total Approved</div>
              <div className="text-xl font-bold text-status-success mt-0.5">{archive.length}</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <div className="text-[11px] uppercase text-content-muted font-semibold">Days Logged</div>
              <div className="text-xl font-bold text-accent mt-0.5">{totalDaysCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <div className="text-[11px] uppercase text-content-muted font-semibold">Keyboard</div>
              <div className="text-xl font-bold text-accent mt-0.5">{keyboardCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <div className="text-[11px] uppercase text-content-muted font-semibold">English Quest</div>
              <div className="text-xl font-bold text-status-warning mt-0.5">{duolingoCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-card border border-surface-border">
              <div className="text-[11px] uppercase text-content-muted font-semibold">Writing &amp; OS</div>
              <div className="text-xl font-bold text-status-review mt-0.5">{writingCount + techHardwareCount}</div>
            </div>
          </div>
        }
      />

      {/* ============================================================= */}
      {/* TODAY'S 4-MODULES COMPLETE HERO BUTTON BANNER                 */}
      {/* ============================================================= */}
      {todaySummary && (todaySummary.isAllDone || todaySummary.isAllThreeDone) && (
        <div className="p-5 rounded-2xl border border-status-success/25 bg-gradient-to-r from-status-success/10 via-surface-card to-status-success/10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-2xl bg-status-success/10 border border-status-success/25 flex items-center justify-center text-status-success shrink-0 shadow-card">
              <Trophy className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider crm-approve flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3 text-accent-on" />
                  <span>ALL 4 DISCIPLINES COMPLETE TODAY</span>
                </span>
                <span className="text-xs text-content-secondary font-mono">{todaySummary.displayDate}</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-content-primary tracking-tight">
                All 4 Modules Verified &amp; Preserved in Compliance Ledger
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-content-secondary">
                <span className="text-accent font-medium">✓ Module 1: Keyboard</span>
                <span>•</span>
                <span className="text-status-warning font-medium">✓ Module 2: English</span>
                <span>•</span>
                <span className="text-status-success font-medium">✓ Module 3: Writing</span>
                <span>•</span>
                <span className="text-status-review font-medium">✓ Module 4: Developer OS</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectDate(todayKey)}
            className={`crm-control px-5 py-3 font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-card shrink-0 cursor-pointer ${
              selectedDateFilter === todayKey
                ? 'crm-approve ring-2 ring-emerald-300 shadow-card'
                : 'bg-status-success/10 hover:bg-emerald-700 text-status-success hover:text-accent-on border border-status-success/25'
            }`}
            title="Click to view all modules completed today"
          >
            <Calendar className="w-4 h-4" />
            <span>{selectedDateFilter === todayKey ? "Viewing Today's Modules ✓" : "View Today's Modules (Find Easily) →"}</span>
          </button>
        </div>
      )}

      {/* ============================================================= */}
      {/* FIND BY DATE BUTTONS TOOLBAR (1-CLICK PER RECORDED DAY)       */}
      {/* ============================================================= */}
      {dateSummaries.length > 0 && (
        <div className="p-4 rounded-2xl bg-surface-card border border-surface-border space-y-2.5 shadow-card ">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs font-bold text-content-primary">
              <Calendar className="w-4 h-4 text-accent" />
              <span>Find By Date</span>
              <span className="text-[11px] text-content-secondary font-normal">
                ({dateSummaries.length} {dateSummaries.length === 1 ? 'date recorded' : 'dates recorded'} • click any date to filter)
              </span>
            </div>

            {selectedDateFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => handleSelectDate('ALL')}
                className="crm-control text-xs text-accent hover:text-accent flex items-center space-x-1 font-semibold transition-colors"
              >
                <span>Clear Date Filter</span>
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {/* All Dates Button */}
            <button
              type="button"
              onClick={() => handleSelectDate('ALL')}
              className={`crm-control px-3 py-1.5 text-xs font-semibold flex items-center space-x-1.5 transition-all border ${
                selectedDateFilter === 'ALL'
                  ? 'crm-primary border-accent shadow-sm'
                  : 'bg-surface-elevated text-content-secondary border-surface-border hover:text-content-primary hover:bg-accent-muted'
              }`}
            >
              <span>All Dates</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                selectedDateFilter === 'ALL' ? 'bg-surface-elevated text-accent' : 'bg-surface-inset text-content-secondary'
              }`}>
                {archive.length}
              </span>
            </button>

            {/* Each Recorded Day Button */}
            {dateSummaries.map(day => {
              const isSelected = selectedDateFilter === day.dateKey;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => handleSelectDate(day.dateKey)}
                  className={`crm-control px-3.5 py-1.5 text-xs font-semibold flex items-center space-x-2 transition-all border ${
                    isSelected
                      ? day.isAllThreeDone
                        ? 'crm-approve border-emerald-400 ring-2 ring-emerald-300 shadow-card'
                        : 'crm-primary border-accent ring-2 ring-accent shadow-card'
                      : day.isAllThreeDone
                      ? 'bg-status-success/10 hover:bg-status-success/15 text-status-success border-status-success/25 shadow-sm'
                      : 'bg-surface-elevated hover:bg-surface-card text-content-secondary border-surface-border'
                  }`}
                  title={`Filter directly to ${day.displayDate}`}
                >
                  <div className="flex items-center space-x-1.5">
                    {day.isAllThreeDone && (
                      <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-accent-on' : 'text-status-success'}`} />
                    )}
                    <span>{day.isToday ? 'Today' : day.displayDate}</span>
                  </div>

                  <span className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                    isSelected
                      ? 'bg-white/20 text-accent-on'
                      : (day.isAllDone || day.isAllThreeDone)
                      ? 'crm-approve'
                      : 'bg-surface-inset text-content-secondary'
                  }`}>
                    {(day.isAllDone || day.isAllThreeDone) ? '4/4 DONE ✓' : `${day.completedCount}/4`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-card p-4 rounded-2xl border border-surface-border">

        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-content-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by date, typed text, streak, camera, or notes..."
            className="crm-search w-full border border-surface-border pl-9 pr-3.5 py-2 text-xs text-content-primary placeholder:text-content-secondary focus-visible:outline-accent focus:border-accent transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="crm-control absolute right-3 top-1/2 -translate-y-1/2 text-content-muted hover:text-content-primary text-xs"
            >
              ✕
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { key: 'ALL', label: `All (${archive.length})` },
            { key: 'keyboard', label: `Keyboard (${keyboardCount})` },
            { key: 'image_ocr', label: `Duolingo / English (${duolingoCount})` },
            { key: 'image_exif', label: `Writing (${writingCount})` },
            { key: 'tech_hardware', label: `Developer OS (${techHardwareCount})` }
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setFilterType(tab.key)}
              className={`crm-control px-3 py-1.5 font-medium transition-all ${
                filterType === tab.key
                  ? 'bg-accent/10 text-accent border border-accent-border'
                  : 'text-content-secondary hover:text-content-primary hover:bg-accent-muted'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Action Buttons: Export & Clear */}
        <div className="flex items-center space-x-2 shrink-0">
          {Object.keys(groupedByDate).length > 1 && (
            <button
              onClick={() => {
                const anyCollapsed = Object.keys(groupedByDate).some(k => !isDateExpanded(k));
                if (anyCollapsed) {
                  handleExpandAll();
                } else {
                  handleCollapseAll();
                }
              }}
              title="Expand or collapse all recorded days"
              className="crm-control flex items-center space-x-1.5 px-3 py-2 bg-surface-elevated hover:bg-accent-muted border border-surface-border text-xs font-semibold text-content-secondary hover:text-content-primary transition-all shadow-sm"
            >
              <Layers className="w-3.5 h-3.5 text-accent" />
              <span>{Object.keys(groupedByDate).some(k => !isDateExpanded(k)) ? 'Expand All' : 'Collapse All'}</span>
            </button>
          )}

          <button
            onClick={handleExportJSON}
            title="Download complete archive as JSON report"
            className="crm-control flex items-center space-x-1.5 px-3 py-2 bg-surface-elevated hover:bg-accent-muted border border-surface-border text-xs font-semibold text-content-secondary hover:text-content-primary transition-all shadow-sm"
          >
            <Download className="w-3.5 h-3.5 text-accent" />
            <span>Export JSON</span>
          </button>

          {archive.length > 0 && (
            showClearConfirm ? (
              <div className="flex items-center space-x-1.5 animate-in fade-in">
                <button
                  onClick={handleClearAll}
                  className="crm-control px-2.5 py-1.5 crm-destructive text-xs font-bold shadow-sm"
                >
                  Yes, Clear
                </button>
                <button
                  onClick={() => setShowClearConfirm(false)}
                  className="crm-control px-2.5 py-1.5 bg-surface-inset hover:bg-accent-muted text-content-secondary text-xs font-medium border border-surface-border"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setShowClearConfirm(true)}
                title="Permanently clear all archive entries"
                className="crm-control flex items-center space-x-1 px-3 py-2 bg-status-danger/10 hover:bg-status-danger/15 border border-status-danger/25 text-status-danger text-xs font-semibold transition-all"
              >
                <Trash2 className="w-3.5 h-3.5 text-status-danger" />
                <span>Clear</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Main Archive Content: Grouped by Date */}
      {archive.length === 0 ? (
        /* Empty State */
        <div className="p-12 text-center rounded-2xl border border-surface-border bg-surface-card text-content-secondary space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-surface-inset border border-surface-border flex items-center justify-center mx-auto text-content-muted">
            <Archive className="w-8 h-8 text-content-secondary" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base font-bold text-content-primary">Your Daily Archive is Empty</h3>
            <p className="text-xs text-content-secondary leading-relaxed">
              When your brother submits his daily tasks and you click <strong className="text-accent">"Approve"</strong> in the Submissions Box, a permanent copy with all telemetry and photos is saved here automatically.
            </p>
          </div>
          <button
            onClick={() => navigate('/admin/submissions')}
            className="crm-control inline-flex items-center space-x-2 px-4 py-2.5 crm-primary font-bold text-xs shadow-card transition-all"
          >
            <Inbox className="w-4 h-4" />
            <span>Go to Submissions Box</span>
          </button>
        </div>
      ) : Object.keys(groupedByDate).length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-surface-border bg-surface-card text-content-secondary">
          <Search className="w-8 h-8 text-content-secondary mx-auto mb-2" />
          <p className="text-sm font-medium text-content-secondary">No archived submissions match your filter or search query.</p>
          <button
            onClick={() => { setSearchQuery(''); setFilterType('ALL'); handleSelectDate('ALL'); }}
            className="crm-control mt-3 text-xs text-accent hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedByDate).map(([dateKey, group]) => {
            const dayMeta = dateSummaries.find(d => d.dateKey === dateKey);
            const isComplete = dayMeta?.isAllDone || dayMeta?.isAllThreeDone;
            const isExpanded = isDateExpanded(dateKey);

            // Group and organize items for this date
            const keyboardItem = group.items.find(i => i.type === 'keyboard' || i.taskId === 'mod-1-keyboard');
            const duolingoItem = group.items.find(i => i.type === 'image_ocr' || i.type === 'english_quiz' || i.taskId === 'mod-2-duolingo');
            const writingItem = group.items.find(i => i.type === 'image_exif' || i.taskId === 'mod-3-writing');
            const techHardwareItem = group.items.find(i => i.type === 'tech_hardware' || i.taskId === 'mod-4-techhardware');
            const otherItems = group.items.filter(i => i !== keyboardItem && i !== duolingoItem && i !== writingItem && i !== techHardwareItem);
            const orderedItems = [keyboardItem, duolingoItem, writingItem, techHardwareItem, ...otherItems].filter(Boolean);

            return (
              <div
                key={dateKey}
                className={`crm-card overflow-hidden ${
                  isComplete
                    ? 'border-status-success/25 bg-surface-card hover:border-status-success/25'
                    : 'border-surface-border bg-surface-card hover:border-surface-border'
                }`}
              >
                {/* Consolidated Daily Card Header */}
                <div className="p-5 sm:p-6 bg-gradient-to-r from-surface-card via-surface-card to-surface-card border-b border-surface-border">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">

                    {/* Left: Date info & Completion Status */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center space-x-2 text-accent font-bold text-base sm:text-lg tracking-tight">
                          <Calendar className="w-5 h-5 text-accent shrink-0" />
                          <span>{group.displayDate}</span>
                        </div>

                        <span className="px-2.5 py-0.5 rounded-full bg-surface-inset text-content-secondary text-xs font-mono font-semibold">
                          {group.items.length} {group.items.length === 1 ? 'module' : 'modules'}
                        </span>

                        {dayMeta?.isToday && (
                          <span className="px-2.5 py-0.5 rounded-md bg-accent/10 text-accent text-[11px] font-bold tracking-wider border border-accent-border">
                            TODAY
                          </span>
                        )}

                        {isComplete ? (
                          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-status-success/10 border border-status-success/25 text-status-success text-xs font-bold shadow-sm">
                            <Trophy className="w-3.5 h-3.5 text-status-success shrink-0" />
                            <span>ALL 4 MODULES VERIFIED ✓</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-status-warning/10 border border-status-warning/25 text-status-warning text-xs font-semibold">
                            <span>{dayMeta?.completedCount || group.items.length} of 4 Modules Done</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-content-secondary">
                        {isComplete
                          ? `All 4 required modules verified and preserved in compliance archive for ${group.displayDate}.`
                          : `Partial daily submission recorded for ${group.displayDate}.`}
                      </p>
                    </div>

                    {/* Right: Explicit Date-Mentioned Action Toggle Button */}
                    <div className="flex items-center space-x-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleDateExpanded(dateKey)}
                        className={`crm-control px-4 py-2.5 font-bold text-xs flex items-center space-x-2 transition-all shadow-card active:scale-[0.98] ${
                          isExpanded
                            ? 'bg-surface-inset hover:bg-accent-muted text-content-primary border border-surface-border'
                            : isComplete
                            ? 'crm-approve ring-2 ring-emerald-300/30 shadow-card'
                            : 'crm-primary shadow-card'
                        }`}
                        title={isExpanded ? `Hide ${group.displayDate} Submissions` : `View ${group.displayDate} Submissions`}
                      >
                        <Calendar className="w-4 h-4 shrink-0" />
                        <span>
                          {isExpanded
                            ? `Hide ${group.displayDate} Submissions ▴`
                            : `View ${group.displayDate} Submissions (${group.items.length} ${group.items.length === 1 ? 'Module' : 'Modules'}) ▾`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                    </div>

                  </div>

                  {/* Quick Glance Summary Strip (Visible Even While Collapsed) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-surface-border text-xs">
                    {/* Module 1 Glance */}
                    {keyboardItem ? (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border">
                        <div className="p-1.5 rounded-lg bg-accent/10 text-accent shrink-0">
                          <Terminal className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-content-secondary truncate">Module 1: Keyboard</span>
                            <span className="text-[11px] text-status-success font-bold ml-1">DONE ✓</span>
                          </div>
                          <p className="text-[11px] text-accent font-mono truncate">
                            {keyboardItem.telemetry?.wpm ? `${keyboardItem.telemetry.wpm} WPM` : 'Verified'} • {keyboardItem.submissionText ? `${keyboardItem.submissionText.trim().split(/\s+/).length} words` : 'Attested'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border opacity-50">
                        <Terminal className="w-4 h-4 text-content-secondary shrink-0" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] text-content-muted">Module 1: Keyboard</span>
                          <p className="text-[11px] text-content-secondary font-mono">Not yet archived</p>
                        </div>
                      </div>
                    )}

                    {/* Module 2 Glance */}
                    {duolingoItem ? (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border">
                        <div className="p-1.5 rounded-lg bg-status-warning/10 text-status-warning shrink-0">
                          <Flame className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-content-secondary truncate">
                              {duolingoItem.type === 'english_quiz' || duolingoItem.quizScore !== undefined ? 'Module 2: English Assessment' : 'Module 2: Duolingo'}
                            </span>
                            <span className="text-[11px] text-status-success font-bold ml-1">DONE ✓</span>
                          </div>
                          <p className="text-[11px] text-status-warning font-mono truncate">
                            {duolingoItem.quizScore !== undefined
                              ? `Score: ${duolingoItem.quizScore}/${duolingoItem.totalQuestions || duolingoItem.results?.length || '?'} (${duolingoItem.percentage}%) • ${duolingoItem.xpEarned ?? '0 XP'}`
                              : `${duolingoItem.ocrData?.streakDetected || 'No streak recorded'} • ${duolingoItem.ocrData?.xpEarned || 'XP Logged'}`}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border opacity-50">
                        <Flame className="w-4 h-4 text-content-secondary shrink-0" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] text-content-muted">Module 2: Duolingo / English</span>
                          <p className="text-[11px] text-content-secondary font-mono">Not yet archived</p>
                        </div>
                      </div>
                    )}

                    {/* Module 3 Glance */}
                    {writingItem ? (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border">
                        <div className="p-1.5 rounded-lg bg-status-success/10 text-status-success shrink-0">
                          <Camera className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-content-secondary truncate">Module 3: Writing</span>
                            <span className="text-[11px] text-status-success font-bold ml-1">DONE ✓</span>
                          </div>
                          <p className="text-[11px] text-status-success font-mono truncate">
                            {writingItem.exifData?.deviceModel ? `${writingItem.exifData.deviceModel}` : 'Camera unknown'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border opacity-50">
                        <Camera className="w-4 h-4 text-content-secondary shrink-0" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] text-content-muted">Module 3: Writing</span>
                          <p className="text-[11px] text-content-secondary font-mono">Not yet archived</p>
                        </div>
                      </div>
                    )}

                    {/* Module 4 Glance */}
                    {techHardwareItem ? (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border">
                        <div className="p-1.5 rounded-lg bg-status-review/10 text-status-review shrink-0">
                          <Cpu className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-content-secondary truncate">Module 4: Developer OS</span>
                            <span className="text-[11px] text-status-success font-bold ml-1">DONE ✓</span>
                          </div>
                          <p className="text-[11px] text-status-review font-mono truncate">
                            {techHardwareItem.tracksCleared ?? 0}/5 tracks · {techHardwareItem.score ?? 'Unknown'}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2.5 p-2.5 rounded-xl bg-surface-elevated border border-surface-border opacity-50">
                        <Cpu className="w-4 h-4 text-content-secondary shrink-0" />
                        <div className="min-w-0 flex-1">
                          <span className="text-[11px] text-content-muted">Module 4: Developer OS</span>
                          <p className="text-[11px] text-content-secondary font-mono">Not yet archived</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Expanded Module Details Section: Revealed upon clicking Date Button */}
                {isExpanded && (
                  <div className="p-5 sm:p-6 space-y-6 bg-surface-elevated border-t border-surface-border animate-in fade-in duration-200">
                    <div className="flex items-center justify-between text-xs text-content-secondary pb-2 border-b border-surface-border">
                      <span className="font-bold text-content-primary flex items-center space-x-2">
                        <span>Detailed Submissions for</span>
                        <span className="text-accent">{group.displayDate}</span>
                      </span>
                      <span className="text-[11px] font-mono text-content-muted">
                        Showing {orderedItems.length} verified {orderedItems.length === 1 ? 'module' : 'modules'}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {orderedItems.map((item) => (
                        <div
                          key={item.id}
                          className="crm-row rounded-xl border border-surface-border bg-surface-card p-4 sm:p-5 space-y-4 shadow-card hover:border-surface-border transition-all"
                        >
                          {/* Module Header */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border pb-3">
                            <div className="flex items-center space-x-3">
                              <div className={`p-2.5 rounded-xl border shrink-0 ${
                                item.type === 'keyboard'
                                  ? 'bg-accent/10 border-accent-border text-accent'
                                  : (item.type === 'image_ocr' || item.type === 'english_quiz' || item.taskId === 'mod-2-duolingo')
                                  ? 'bg-status-warning/10 border-status-warning/25 text-status-warning'
                                  : (item.type === 'tech_hardware' || item.taskId === 'mod-4-techhardware')
                                  ? 'bg-status-review/10 border-status-review/25 text-status-review'
                                  : 'bg-status-success/10 border-status-success/25 text-status-success'
                              }`}>
                                {item.type === 'keyboard' && <Terminal className="w-4 h-4" />}
                                {(item.type === 'image_ocr' || item.type === 'english_quiz' || item.taskId === 'mod-2-duolingo') && <Flame className="w-4 h-4" />}
                                {item.type === 'image_exif' && <Camera className="w-4 h-4" />}
                                {(item.type === 'tech_hardware' || item.taskId === 'mod-4-techhardware') && <Cpu className="w-4 h-4" />}
                              </div>

                              <div>
                                <div className="flex items-center space-x-2">
                                  <h3 className="text-sm sm:text-base font-bold text-content-primary tracking-tight">
                                    {item.taskTitle}
                                  </h3>
                                  <span className="text-[11px] text-content-secondary bg-surface-inset px-2 py-0.5 rounded font-mono">
                                    {item.moduleName}
                                  </span>
                                </div>
                                <p className="text-xs text-content-secondary mt-0.5">
                                  Approved at {new Date(item.approvedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • Submitted at {new Date(item.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </p>
                              </div>
                            </div>

                            {/* Badges & Delete */}
                            <div className="flex items-center space-x-2 shrink-0">
                              <StatusBadge status="VERIFIED" />

                              <button
                                onClick={() => handleDeleteItem(item.id)}
                                title="Delete this archive record"
                                className="crm-control p-1.5 text-content-muted hover:text-status-danger hover:bg-status-danger/15 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Content Section */}
                          <div>
                            {/* MODULE 1: KEYBOARD PRACTICE ARCHIVED CONTENT */}
                            {item.type === 'keyboard' && (
                              <div className="space-y-3">
                                {/* Metrics row */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Typing Speed</span>
                                    <span className="text-accent font-bold text-sm">
                                      {item.telemetry?.wpm ? `${item.telemetry.wpm} WPM` : '--'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Total Words</span>
                                    <span className="text-content-primary font-bold text-sm">
                                      {item.submissionText ? `${item.submissionText.trim().split(/\s+/).length} words` : '0'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Active Writing Time</span>
                                    <span className="text-status-success font-bold text-sm">
                                      {item.telemetry?.durationSec ? `${Math.floor(item.telemetry.durationSec / 60)}m ${item.telemetry.durationSec % 60}s` : '--'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Total Keystrokes</span>
                                    <span className="text-content-secondary font-bold text-sm">
                                      {item.telemetry?.totalKeystrokes ?? '—'}
                                    </span>
                                  </div>
                                </div>

                                {/* Typed text */}
                                <div className="bg-surface-elevated rounded-xl p-4 border border-surface-border space-y-2">
                                  <div className="flex items-center justify-between text-xs text-content-secondary border-b border-surface-border pb-2">
                                    <span>Submitted text</span>
                                    <button
                                      onClick={() => handleCopyText(item.id, item.submissionText)}
                                      className="crm-control text-accent hover:text-accent flex items-center space-x-1 transition-colors font-medium"
                                    >
                                      {copiedId === item.id ? (
                                        <>
                                          <Check className="w-3.5 h-3.5 text-status-success" />
                                          <span className="text-status-success">Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy className="w-3.5 h-3.5" />
                                          <span>Copy Text</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                  <p className="text-xs sm:text-sm text-content-primary leading-relaxed font-mono whitespace-pre-wrap max-h-56 overflow-y-auto select-text">
                                    {item.submissionText}
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* MODULE 2: ENGLISH ASSESSMENT (WINDOWS 11 ENGINE) OR LEGACY SCREENSHOT */}
                            {(item.type === 'english_quiz' || item.quizScore !== undefined) && (
                              <div className="space-y-3">
                                {/* Metric pills row */}
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Assessment Score</span>
                                    <span className="text-content-primary font-bold text-sm">
                                      {item.quizScore !== undefined ? `${item.quizScore} / ${item.totalQuestions || item.results?.length || '?'}` : '--'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Accuracy</span>
                                    <span className="text-status-success font-bold text-sm">
                                      {item.percentage !== undefined ? `${item.percentage}%` : '--'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">XP Awarded</span>
                                    <span className="text-status-warning font-bold text-sm">
                                      {item.xpEarned ?? '0 XP'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Avg Speed / Q</span>
                                    <span className="text-accent font-bold text-sm">
                                      {item.avgTimePerQuestionSec ? `${item.avgTimePerQuestionSec}s` : '--'}
                                    </span>
                                  </div>
                                  <div className="bg-surface-elevated p-2.5 rounded-xl border border-surface-border">
                                    <span className="text-content-muted text-[11px] block">Cadence Integrity</span>
                                    <span className="text-status-success font-bold text-sm">
                                      {item.integrityScore !== undefined ? `${item.integrityScore}%` : 'Unknown'}
                                    </span>
                                  </div>
                                </div>

                                {/* Assessment details box */}
                                <div className="p-4 rounded-xl bg-surface-elevated border border-surface-border text-xs space-y-2.5">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-border pb-2.5">
                                    <div className="flex items-center space-x-2">
                                      <span className="px-2 py-0.5 rounded-md bg-accent/10 text-accent font-mono font-bold text-[11px] border border-accent-border">
                                        WINDOWS 11 ASSESSMENT ENGINE
                                      </span>
                                      <span className="px-2 py-0.5 rounded-md bg-status-success/10 text-status-success font-mono font-bold text-[11px] border border-status-success/25">
                                        ⚡ INFINITE AI ENGINE
                                      </span>
                                      <span className="text-content-secondary font-semibold">{item.ocrData?.lessonTitle || 'Beginner English & Computer Programming'}</span>
                                    </div>
                                    <span className="text-status-success font-mono text-[11px] font-bold">
                                      {item.streakDetected || 'No streak recorded'}
                                    </span>
                                  </div>

                                  {/* Violations notice if any */}
                                  {item.violations?.length > 0 && (
                                    <div className="p-2.5 rounded-lg bg-status-warning/10 border border-status-warning/25 text-status-warning text-[11px] space-y-1">
                                      <span className="font-bold block">Cadence Telemetry Alerts:</span>
                                      {item.violations.map((v, i) => (
                                        <p key={i} className="text-content-secondary font-mono">• {v}</p>
                                      ))}
                                    </div>
                                  )}

                                  {/* Expand/Collapse Questions Breakdown Toggle */}
                                  {item.results?.length > 0 && (
                                    <div>
                                      <button
                                        type="button"
                                        onClick={() => setExpandedQuestionsItemId(prev => prev === item.id ? null : item.id)}
                                        className="crm-control text-xs text-accent hover:text-accent font-semibold flex items-center space-x-1.5 transition-colors pt-1"
                                      >
                                        <span>{expandedQuestionsItemId === item.id ? 'Hide Question Breakdown' : `View ${item.results.length} Archived Questions & Answers Breakdown`}</span>
                                        {expandedQuestionsItemId === item.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                      </button>

                                      {expandedQuestionsItemId === item.id && (
                                        <div className="mt-3 space-y-2.5 border-t border-surface-border pt-3 animate-in fade-in">
                                          {item.results.map((q, idx) => (
                                            <div key={idx} className="p-3 rounded-lg bg-surface-card border border-surface-border text-xs space-y-1.5">
                                              <div className="flex items-center justify-between">
                                                <span className="text-content-secondary font-mono font-bold text-[11px]">
                                                  Question #{idx + 1} • {q.category}
                                                </span>
                                                <div className="flex items-center space-x-2">
                                                  <span className="text-[11px] text-content-muted font-mono">{q.timeSpentSec}s response</span>
                                                  <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                                                    q.isCorrect ? 'bg-status-success/10 text-status-success' : 'bg-status-danger/10 text-status-danger'
                                                  }`}>
                                                    {q.isCorrect ? 'CORRECT ✓' : 'INCORRECT ✕'}
                                                  </span>
                                                </div>
                                              </div>

                                              <p className="text-content-primary font-medium">"{q.questionText}"</p>

                                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1">
                                                <div className="p-2 rounded bg-surface-elevated border border-surface-border">
                                                  <span className="text-content-muted block text-[11px]">CANDIDATE ANSWER:</span>
                                                  <span className={q.isCorrect ? 'text-status-success font-semibold' : 'text-status-danger font-semibold'}>
                                                    {q.userSelectedText || '--'}
                                                  </span>
                                                </div>
                                                <div className="p-2 rounded bg-surface-elevated border border-surface-border">
                                                  <span className="text-content-muted block text-[11px]">TRUE SERVER KEY:</span>
                                                  <span className="text-status-success font-semibold">
                                                    {q.correctAnswerText || '--'}
                                                  </span>
                                                </div>
                                              </div>

                                              {q.explanation && (
                                                <p className="text-[11px] text-content-secondary italic pt-0.5">
                                                  Explanation: {q.explanation}
                                                </p>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Archived Real-Time Proctoring Camera Surveillance Dossier */}
                                {item.proctorSnapshots?.length > 0 ? (
                                  <div className="p-4 rounded-xl bg-surface-elevated border border-surface-border text-xs space-y-3">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-border pb-2.5">
                                      <div className="flex items-center space-x-2">
                                        <Camera className="w-4 h-4 text-status-danger" />
                                        <span className="font-bold text-content-primary">
                                          Archived Proctor Surveillance Dossier ({item.proctorSnapshots.length} Frames Captured)
                                        </span>
                                      </div>

                                      <div className="flex items-center space-x-2">
                                        {item.cameraDevice && (
                                          <span className="text-[11px] text-content-secondary font-mono bg-surface-card px-2 py-0.5 rounded border border-surface-border">
                                            {item.cameraDevice}
                                          </span>
                                        )}
                                        <span className="text-[11px] text-status-success font-mono font-bold bg-status-success/10 px-2.5 py-0.5 rounded-full border border-status-success/25">
                                          SURVEILLANCE ARCHIVED ✓
                                        </span>
                                      </div>
                                    </div>

                                    <p className="text-[11px] text-content-secondary">
                                      Select a previously saved frame to enlarge it.
                                    </p>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-1">
                                      {item.proctorSnapshots.map((snap, idx) => (
                                        <div
                                          key={snap.id || idx}
                                          onClick={() => setZoomImage(snap.image)}
                                          className="group relative rounded-xl border border-surface-border bg-surface-card overflow-hidden cursor-pointer hover:border-accent-border transition-all hover:scale-[1.03] shadow-sm"
                                          title={`Click to zoom archived frame captured at ${snap.timeStr}`}
                                        >
                                          <img
                                            src={snap.image}
                                            alt={`Archived proctor frame ${idx + 1}`}
                                            className="w-full h-20 object-cover group-hover:opacity-90 transition-opacity"
                                          />

                                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-accent-on">
                                            <Maximize2 className="w-4 h-4" />
                                          </div>

                                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-1.5 text-[11px] font-mono text-accent-on flex items-center justify-between">
                                            <span>{snap.timeStr}</span>
                                            <span className="text-[11px] text-content-secondary">Q{snap.questionIndex || idx + 1}</span>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="p-3 rounded-xl bg-surface-elevated border border-surface-border text-xs text-content-muted flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                      <Camera className="w-3.5 h-3.5 text-content-secondary" />
                                      <span>No camera frames stored for this assessment.</span>
                                    </div>
                                    <span className="text-[11px] font-mono text-content-secondary"></span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* MODULE 2: LEGACY DUOLINGO SCREENSHOT ARCHIVED CONTENT */}
                            {item.type === 'image_ocr' && !item.quizScore && (
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                <div
                                  className="md:col-span-4 relative rounded-xl border border-surface-border bg-surface-elevated overflow-hidden group cursor-pointer min-h-[160px] flex items-center justify-center"
                                  onClick={() => item.image && setZoomImage(item.image)}
                                >
                                  {item.image ? (
                                    <>
                                      <img
                                        src={item.image}
                                        alt="Duolingo streak"
                                        className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300"
                                      />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 text-xs text-accent-on font-medium">
                                        <Maximize2 className="w-4 h-4" />
                                        <span>View Full Image</span>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="p-6 text-center text-content-secondary text-xs">No Image Available</div>
                                  )}
                                </div>

                                <div className="md:col-span-8 bg-surface-elevated p-4 rounded-xl border border-surface-border text-xs space-y-2.5">
                                  <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                    <span className="text-content-secondary">Detected Streak:</span>
                                    <span className="text-status-warning font-bold text-sm">{item.ocrData?.streakDetected || '--'}</span>
                                  </div>
                                  <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                    <span className="text-content-secondary">XP Verified:</span>
                                    <span className="text-content-primary font-semibold">{item.ocrData?.xpEarned || '--'}</span>
                                  </div>
                                  <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                    <span className="text-content-secondary">Lesson Topic:</span>
                                    <span className="text-content-secondary">{item.ocrData?.lessonTitle || '--'}</span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-content-secondary">Duplicate Check:</span>
                                    <span className="text-status-success font-semibold">{item.hash?.matchStatus || 'Unknown'}</span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* MODULE 3: WRITING PRACTICE ARCHIVED CONTENT */}
                            {item.type === 'image_exif' && (
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                {item.images && Array.isArray(item.images) && item.images.length > 1 ? (
                                  <div className="md:col-span-5 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs text-content-secondary font-semibold flex items-center space-x-1.5">
                                        <Camera className="w-3.5 h-3.5 text-status-success" />
                                        <span>Archived Pages ({item.images.length})</span>
                                      </span>
                                      <span className="text-[11px] font-mono text-status-success bg-status-success/10 px-2 py-0.5 rounded border border-status-success/25">
                                        {item.fileSize || `${item.images.length} Pages`}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      {item.images.map((slot, sIdx) => {
                                        const slotImg = typeof slot === 'string' ? slot : (slot.dataUrl || slot.image);
                                        const pageNum = slot.pageNumber || (sIdx + 1);
                                        return (
                                          <div
                                            key={slot.id || sIdx}
                                            onClick={() => slotImg && setZoomImage(slotImg)}
                                            className="group relative rounded-xl border border-surface-border bg-surface-elevated overflow-hidden cursor-pointer h-24 hover:border-status-success/25 transition-all hover:scale-[1.02] shadow-sm flex flex-col justify-end"
                                            title={`Click to zoom Page ${pageNum}`}
                                          >
                                            {slotImg ? (
                                              <>
                                                <img
                                                  src={slotImg}
                                                  alt={`Page ${pageNum}`}
                                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 absolute inset-0"
                                                />
                                                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-accent-on">
                                                  <Maximize2 className="w-4 h-4" />
                                                </div>
                                                <div className="relative z-10 bg-black/80 px-2 py-0.5 flex items-center justify-between text-[11px] font-mono text-accent-on border-t border-surface-border">
                                                  <span>Page {pageNum}</span>
                                                </div>
                                              </>
                                            ) : (
                                              <div className="p-2 text-center text-content-secondary text-[11px]">Empty Slot</div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                    <p className="text-[11px] text-content-muted italic">Click any page to zoom.</p>
                                  </div>
                                ) : (
                                  <div
                                    className="md:col-span-4 relative rounded-xl border border-surface-border bg-surface-elevated overflow-hidden group cursor-pointer min-h-[160px] flex items-center justify-center"
                                    onClick={() => item.image && setZoomImage(item.image)}
                                  >
                                    {item.image ? (
                                      <>
                                        <img
                                          src={item.image}
                                          alt="Handwritten notes"
                                          className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 text-xs text-accent-on font-medium">
                                          <Maximize2 className="w-4 h-4" />
                                          <span>View Full Image</span>
                                        </div>
                                      </>
                                    ) : (
                                      <div className="p-6 text-center text-content-secondary text-xs">No Photo Available</div>
                                    )}
                                  </div>
                                )}

                                <div className={`${item.images && Array.isArray(item.images) && item.images.length > 1 ? 'md:col-span-7' : 'md:col-span-8'} bg-surface-elevated p-4 rounded-xl border border-surface-border text-xs space-y-2.5`}>
                                  {item.images && Array.isArray(item.images) && item.images.length > 1 && (
                                    <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                      <span className="text-content-secondary">Total Uploaded Pages:</span>
                                      <span className="text-status-success font-bold font-mono">
                                        {item.images.length} pages ({item.fileSize || 'Unknown size'})
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                    <span className="text-content-secondary">Camera Model:</span>
                                    <span className="text-status-success font-semibold">
                                      {item.exifData?.deviceModel ? `${item.exifData.deviceMake || ''} ${item.exifData.deviceModel}` : '--'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                    <span className="text-content-secondary">Date & Time Taken:</span>
                                    <span className="text-content-primary font-medium">{item.exifData?.dateTimeOriginal || '--'}</span>
                                  </div>
                                  <div className="flex items-center justify-between border-b border-surface-border pb-2">
                                    <span className="text-content-secondary">Sensor / Lens:</span>
                                    <span className="text-content-secondary">{item.exifData?.lens || '--'}</span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-content-secondary">Hash Match:</span>
                                    <span className="text-status-success font-semibold">{item.hash?.matchStatus || 'Unknown'}</span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* MODULE 4: DEVELOPER & OS SURVIVAL ARCHIVED CONTENT */}
                            {(item.type === 'tech_hardware' || item.taskId === 'mod-4-techhardware') && (
                              <div className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                  <div className="bg-surface-elevated p-3 rounded-xl border border-surface-border">
                                    <div className="text-[11px] uppercase font-semibold text-content-muted">Tracks Cleared</div>
                                    <div className="text-lg font-bold text-status-review mt-0.5">
                                      {item.tracksCleared ?? 0} / 5 Mastered
                                    </div>
                                  </div>
                                  <div className="bg-surface-elevated p-3 rounded-xl border border-surface-border">
                                    <div className="text-[11px] uppercase font-semibold text-content-muted">Curriculum Score</div>
                                    <div className="text-lg font-bold text-status-success mt-0.5">
                                      {item.score ?? 'Unknown'}
                                    </div>
                                  </div>
                                  <div className="bg-surface-elevated p-3 rounded-xl border border-surface-border">
                                    <div className="text-[11px] uppercase font-semibold text-content-muted">Status</div>
                                    <div className="text-lg font-bold text-accent mt-0.5">
                                      {item.auditorVerdict || 'Unknown'}
                                    </div>
                                  </div>
                                  <div className="bg-surface-elevated p-3 rounded-xl border border-surface-border">
                                    <div className="text-[11px] uppercase font-semibold text-content-muted">Target Track</div>
                                    <div className="text-lg font-bold text-status-warning mt-0.5 truncate">
                                      {item.trackName || 'Unknown'}
                                    </div>
                                  </div>
                                </div>

                                <div className="bg-surface-elevated p-4 rounded-xl border border-surface-border space-y-3">
                                  <div className="text-xs font-bold text-content-secondary flex items-center space-x-2">
                                    <Cpu className="w-4 h-4 text-status-review" />
                                    <span>OS &amp; Hardware Survival Verification Matrix</span>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                                    {[
                                      { name: '1. Keyboard Ninja', key: 'track1' },
                                      { name: '2. Terminal Rookie', key: 'track2' },
                                      { name: '3. File Architect', key: 'track3' },
                                      { name: '4. Crash Doctor', key: 'track4' },
                                      { name: '5. Git Factory', key: 'track5' },
                                    ].map((tr, idx) => (
                                      <div key={idx} className="p-2.5 rounded-lg bg-surface-card border border-status-review/25 text-center">
                                        <div className="text-[11px] text-content-secondary truncate">{tr.name}</div>
                                        <div className="text-xs font-bold text-status-success mt-1 flex items-center justify-center space-x-1">
                                          <CheckCircle2 className="w-3 h-3" />
                                          <span>PASSED</span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                  {item.submissionText && (
                                    <div className="mt-2 pt-2 border-t border-surface-border text-xs text-content-secondary font-mono">
                                      {item.submissionText}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Auditor Evaluation Note Footer */}
                          <div className="pt-3 border-t border-surface-border flex items-center justify-between text-xs">
                            <div className="flex items-center space-x-2 text-content-secondary">
                              <FileCheck className="w-3.5 h-3.5 text-status-success" />
                              <span>Auditor Evaluation: <strong className="text-content-primary">{item.auditorNotes}</strong></span>
                            </div>
                            <span className="text-[11px] text-content-muted font-mono">
                              Archive ID: {item.id}
                            </span>
                          </div>

                        </div>
                      ))}
                    </div>

                    {/* Bottom Collapse Button */}
                    <div className="pt-2 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => toggleDateExpanded(dateKey)}
                        className="crm-control px-4 py-2 bg-surface-card hover:bg-accent-muted border border-surface-border text-content-secondary hover:text-content-primary text-xs font-semibold flex items-center space-x-1.5 transition-all"
                      >
                        <ChevronUp className="w-4 h-4" />
                        <span>Hide {group.displayDate} Submissions ▴</span>
                      </button>
                    </div>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Image Lightbox Modal */}
      {zoomImage && (
        <div
          onClick={() => setZoomImage(null)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 animate-in fade-in"
        >
          <div className="relative max-w-5xl w-full bg-surface-card border border-surface-border rounded-2xl overflow-hidden shadow-sm">
            <div className="flex items-center justify-between p-3.5 border-b border-surface-border text-xs text-content-secondary">
              <span className="font-medium">Archived Artifact Preview</span>
              <button
                onClick={() => setZoomImage(null)}
                className="crm-control p-1 hover:bg-accent-muted text-content-secondary hover:text-accent transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-2 max-h-[80vh] overflow-auto flex items-center justify-center bg-black/50">
              <img src={zoomImage} alt="Zoom preview" className="max-w-full max-h-[75vh] object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default DailyArchivePage;
