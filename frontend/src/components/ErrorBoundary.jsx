import React from 'react';
import { AlertOctagon, RotateCcw, ShieldAlert } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[Sentinel ErrorBoundary] Caught runtime exception:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('forensic_tasks_state');
      localStorage.removeItem('forensic_notifications_state');
      localStorage.removeItem('forensic_clean_empty_state_v3');
      localStorage.removeItem('forensic_clean_empty_state_v4');
    } catch (e) {}
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface-base text-content-primary flex flex-col items-center justify-center p-6 font-mono select-none">
          <div className="w-full max-w-lg p-6 sm:p-8 rounded-2xl border border-status-danger/25 bg-surface-elevated shadow-card text-center space-y-5">
            <div className="w-16 h-16 rounded-2xl bg-status-danger/10 border border-status-danger/25 text-status-danger flex items-center justify-center mx-auto shadow-inner">
              <ShieldAlert className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-status-danger/10 border border-status-danger/25 text-status-danger text-xs font-bold uppercase tracking-wider">
                <AlertOctagon className="w-3.5 h-3.5" />
                <span>Runtime Sentinel Interception</span>
              </div>
              <h2 className="text-lg font-bold text-content-primary tracking-tight">
                Workstation Display Recovered
              </h2>
              <p className="text-xs text-content-secondary leading-relaxed max-w-sm mx-auto">
                A client-side state discrepancy was intercepted. Click below to restore initial compliance modules and resume immediately.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3 rounded-xl bg-surface-card border border-surface-border text-[11px] text-status-danger text-left overflow-x-auto max-h-28">
                {this.state.error.toString()}
              </div>
            )}

            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="crm-control w-full py-3 px-5 crm-primary font-bold text-xs flex items-center justify-center space-x-2 shadow-card transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset State & Resume Workstation</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
