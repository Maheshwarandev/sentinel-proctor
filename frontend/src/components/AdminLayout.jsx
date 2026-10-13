import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { AdminSidebar } from './AdminSidebar';
import { RedLockdownBanner } from './RedLockdownBanner';
import { useForensics } from '../context/ForensicContext';

export const AdminLayout = ({ children }) => {
  const location = useLocation();
  const mainRef = useRef(null);

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    const saved = localStorage.getItem('admin_sidebar_open');
    if (saved !== null) return saved === 'true';
    return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
  });
  const { isRedLockdownActive } = useForensics();

  // Reset scroll to top whenever route changes
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const toggleSidebar = () => {
    setSidebarOpen(prev => {
      const next = !prev;
      localStorage.setItem('admin_sidebar_open', String(next));
      return next;
    });
  };

  return (
    <div className={`admin-layout font-sans ${
      isRedLockdownActive
        ? 'bg-[#150205] text-rose-100 selection:bg-rose-600 selection:text-white'
        : 'bg-surface-base text-content-primary selection:bg-accent selection:text-surface-base'
    }`}>
      {/* Emergency lockdown border overlay */}
      {isRedLockdownActive && (
        <div className="fixed inset-0 pointer-events-none z-40 border-[5px] border-rose-600/70 shadow-[inset_0_0_120px_rgba(244,63,94,0.4)] animate-pulse" />
      )}

      {/* Sidebar */}
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => {
          setSidebarOpen(false);
          localStorage.setItem('admin_sidebar_open', 'false');
        }}
      />

      {/* Main content area */}
      <div className={`admin-main flex flex-col min-h-screen ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
        {/* Lockdown banner — sticky at top of main column */}
        <RedLockdownBanner />

        {/* Top bar (visible on all screens, adjusting for mobile) */}
        <header className="sticky top-0 z-20 flex items-center justify-between px-4 h-16 bg-surface-base border-b border-surface-border">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSidebar}
              className="p-2 rounded-xl text-content-muted hover:text-content-primary hover:bg-surface-raised transition-colors cursor-pointer"
              title={sidebarOpen ? "Slide sidebar closed" : "Slide sidebar open"}
              aria-label="Toggle Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-raised border border-surface-border">
              <span className="text-sm text-content-muted">Search...</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-medium text-emerald-400">System Online</span>
            </div>
            <div className="flex items-center gap-2 pl-2 border-l border-surface-border">
              <div className="w-8 h-8 rounded-full bg-surface-raised border border-surface-border flex items-center justify-center text-sm font-medium text-content-primary">
                A
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-content-primary">Admin</p>
                <p className="text-xs text-content-muted">Supervisor</p>
              </div>
            </div>
          </div>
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
