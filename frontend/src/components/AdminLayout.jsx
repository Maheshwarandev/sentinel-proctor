import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Search, ChevronRight } from 'lucide-react';
import { AdminSidebar, NAV_ITEMS } from './AdminSidebar';
import { RedLockdownBanner } from './RedLockdownBanner';
import { useForensics } from '../context/ForensicContext';

export const AdminLayout = ({ children, controls }) => {
  const location = useLocation();
  const page = NAV_ITEMS.flatMap(group => group.items).find(item => item.path === location.pathname);
  const mainRef = useRef(null);

  const filterRef = useRef(null);
  const menuButton = useRef(null);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [pinned, setPinned] = useState(() => localStorage.getItem('admin_sidebar_open') !== 'false');
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarOpen = desktop ? pinned : mobileOpen;
  const { isRedLockdownActive } = useForensics();

  // Reset scroll to top whenever route changes
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const showSidebar = open => {
    if (desktop) {
      setPinned(open);
      localStorage.setItem('admin_sidebar_open', String(open));
    } else {
      setMobileOpen(open);
    }
  };

  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 1024px)');
    const resize = () => {
      setDesktop(breakpoint.matches);
      setMobileOpen(false);
    };
    breakpoint.addEventListener('change', resize);
    return () => breakpoint.removeEventListener('change', resize);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const close = event => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [mobileOpen]);

  function findPage() {
    showSidebar(true);
    requestAnimationFrame(() => filterRef.current?.focus());
  }

  return (
    <div className="admin-layout font-sans bg-surface-base text-content-primary">
      {/* Emergency lockdown border overlay */}
      {isRedLockdownActive && (
        <div className="fixed inset-0 pointer-events-none z-40 border-[5px] border-rose-600/70 shadow-[inset_0_0_120px_rgba(244,63,94,0.4)] animate-pulse" />
      )}

      {/* Sidebar */}
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => showSidebar(false)}
        filterRef={filterRef}
      />

      {/* Main content area */}
      <div className={`admin-main flex flex-col min-h-screen ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {/* Lockdown banner — sticky at top of main column */}
        <RedLockdownBanner />

        {/* Top bar (visible on all screens, adjusting for mobile) */}
        <header className="sticky top-0 z-20 flex items-center gap-2 sm:gap-4 px-3 sm:px-6 h-16 bg-surface-card border-b border-surface-border">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              ref={menuButton} aria-controls="supervisor-navigation" aria-expanded={sidebarOpen}
              onClick={() => showSidebar(!sidebarOpen)}
              className="crm-icon-btn p-2 shrink-0"
              title={sidebarOpen ? "Slide sidebar closed" : "Slide sidebar open"}
              aria-label="Toggle Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-secondary min-w-0">
              <span className="text-content-muted hidden md:block">Workspace</span>
              <ChevronRight size={14} className="hidden md:block shrink-0 text-content-subtle" />
              <span className="font-semibold truncate">{page?.label || 'Dashboard'}</span>
            </div>
            <button type="button" onClick={findPage} aria-label="Search supervisor pages"
              className="crm-search ml-auto flex shrink-0 items-center gap-2 px-3 py-2 border border-transparent text-content-secondary hover:text-accent lg:w-56">
              <Search className="w-4 h-4" />
              <span className="whitespace-nowrap">Find a page</span>
            </button>
          </div>
          <div className="min-w-0">{controls}</div>
        </header>

        {/* Page content */}
        <main ref={mainRef} className="flex-1 overflow-auto bg-surface-base">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
