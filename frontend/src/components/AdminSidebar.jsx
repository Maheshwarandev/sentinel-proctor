import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Plug, LayoutDashboard,
  Inbox,
  Archive,
  ShieldCheck,
  LogOut,
  Search,
  X,
  Terminal,
  Zap,
  Edit3,
  Cpu,
  ChevronLeft
} from 'lucide-react';
import { useForensics } from '../context/ForensicContext';
import ThemeSwitch from './ThemeSwitch';

export const NAV_ITEMS = [
  {
    group: 'Monitor',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
      { label: 'Integrations', icon: Plug, path: '/admin/integrations' },
    ]
  },
  {
    group: 'Module Controls',
    items: [
      { label: 'Module 1: Keyboard', icon: Terminal, path: '/admin/module-1' },
      { label: 'Module 2: English Quest', icon: Zap, path: '/admin/module-2' },
      { label: 'Module 3: Handwriting', icon: Edit3, path: '/admin/module-3' },
      { label: 'Module 4: Developer & OS', icon: Cpu, path: '/admin/module-4' },
    ]
  },
  {
    group: 'Review',
    items: [
      { label: 'Submissions Box', icon: Inbox, path: '/admin/submissions', badgeKey: 'pending' },
      { label: 'Archive', icon: Archive, path: '/admin/archive', badgeKey: 'archive' },
    ]
  },
];

export const AdminSidebar = ({ isOpen, onClose, filterRef }) => {
  const [filter, setFilter] = React.useState('');
  const term = filter.trim().toLowerCase();
  const groups = NAV_ITEMS.map(({ group, items }) => ({
    group,
    items: items.filter(item => (group + ' ' + item.label).toLowerCase().includes(term)),
  })).filter(group => group.items.length);
  const navigate = useNavigate();
  const location = useLocation();
  const { strikes, tasks, archive = [], logoutAdmin, isRedLockdownActive } = useForensics();

  const pendingCount = tasks.filter(t => t.status === 'SUBMITTED' && !t.auditorVerdict).length;

  const getBadge = (key) => {
    if (key === 'pending' && pendingCount > 0) return pendingCount;
    if (key === 'strikes' && strikes > 0) return strikes;
    if (key === 'archive' && archive.length > 0) return archive.length;
    return null;
  };

  const isActive = (path) => {
    if (path === '/admin') return location.pathname === '/admin' || location.pathname === '/';
    if (path === '/admin/anti-cheat') return location.pathname.startsWith('/admin/anti-cheat') || location.pathname.startsWith('/admin/telemetry');
    return location.pathname.startsWith(path);
  };

  const handleNav = (path) => {
    setFilter('');
    navigate(path);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onClose?.();
    }
  };

  return (
    <>
      {/* Backdrop for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden backdrop-blur-xs transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar panel */}
      <aside id="supervisor-navigation" aria-label="Supervisor navigation"
        className={`admin-sidebar ${isOpen ? 'open' : ''} flex flex-col bg-surface-base border-r border-surface-border shadow-2xl lg:shadow-none`}
      >
        {/* Logo & Collapse Header */}
        <div className="flex items-center justify-between px-4 h-16 border-b border-surface-border shrink-0">
          <button
            onClick={() => handleNav('/admin')}
            className="flex items-center gap-2.5 cursor-pointer group min-w-0"
          >
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 transition-all ${
              isRedLockdownActive
                ? 'bg-status-danger/10 border-status-danger/25 text-status-danger'
                : 'crm-primary border-transparent shadow-sm group-hover:bg-accent-hover'
            }`}>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-left min-w-0">
              <span className="text-sm font-bold text-content-primary whitespace-nowrap block">
                Sentinel<span className="text-accent">.</span>Proctor
              </span>
              <div className={`text-[10px] font-medium leading-none mt-0.5 whitespace-nowrap block ${
                isRedLockdownActive ? 'text-status-danger' : 'text-content-secondary'
              }`}>
                {isRedLockdownActive ? 'LOCKDOWN ACTIVE' : 'Supervisor Console'}
              </div>
            </div>
          </button>

          {/* Slide collapse button */}
          <button
            onClick={onClose}
            className="crm-icon-btn p-2 shrink-0"
            title="Slide sidebar closed" aria-label="Collapse sidebar"
          >
            <ChevronLeft className="w-4 h-4 hidden lg:block" />
            <X className="w-4 h-4 lg:hidden" />
          </button>
        </div>

        <form className="crm-search mx-3 mt-4 flex items-center gap-2 border border-surface-strong px-3 py-2.5"
          role="search" onSubmit={event => {
            event.preventDefault();
            if (groups.length) handleNav(groups[0].items[0].path);
          }}>
          <Search className="h-4 w-4 text-content-secondary" aria-hidden="true" />
          <input type="search" aria-label="Find supervisor pages" ref={filterRef} value={filter}
            onChange={event => setFilter(event.target.value)} placeholder="Filter modules"
            className="min-w-0 w-full bg-transparent text-sm text-content-primary placeholder:text-content-secondary outline-none" />
        </form>
        <nav aria-label="Supervisor pages" className="flex-1 min-h-0 overflow-y-auto py-5 px-3 space-y-6">
          {!groups.length && <p className="text-sm px-2 text-content-secondary" role="status">No matching pages.</p>}
          {groups.map(({ group, items }) => (
            <div key={group}>
              <p className="text-[11px] font-semibold text-content-secondary uppercase tracking-wider px-2 mb-1.5 whitespace-nowrap">
                {group}
              </p>
              <div className="space-y-0.5">
                {items.map(({ label, icon: Icon, path, badgeKey }) => {
                  const active = isActive(path);
                  const badge = badgeKey ? getBadge(badgeKey) : null;
                  const isDanger = badgeKey === 'strikes' && badge > 0;

                  return (
                    <button
                      key={`${path}-${label}`}
                      aria-current={active ? "page" : undefined}
                      onClick={() => handleNav(path)}
                      className="crm-nav-item flex w-full items-center justify-between gap-2 px-2.5 py-2.5 text-secondary font-medium text-left"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="tracking-tight">{label}</span>
                      </span>
                      {badge !== null && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center shrink-0 ${
                          isDanger
                            ? 'bg-rose-500/20 text-status-danger border border-rose-500/30'
                            : 'crm-info'
                        }`}>
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: user + logout */}
        <div className="shrink-0 grid gap-2 px-3 py-4 border-t border-surface-border">
          <ThemeSwitch />
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface-card border border-surface-border shadow-card">
            <div className="w-7 h-7 rounded-lg bg-accent-muted border border-accent-border flex items-center justify-center text-accent text-[11px] font-bold shrink-0">
              A
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-content-primary">Admin</p>
              <p className="text-[10px] text-content-secondary truncate">Supervisor</p>
            </div>
            <button
              onClick={logoutAdmin}
              title="Lock Admin Console"
              className="crm-icon-btn p-2"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
