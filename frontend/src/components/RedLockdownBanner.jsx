import React from 'react';
import { AlertOctagon, Volume2, VolumeX, ShieldAlert, Zap, Radio } from 'lucide-react';
import { useForensics } from '../context/ForensicContext';

export const RedLockdownBanner = () => {
  const {
    isRedLockdownActive,
    activeBreach,
    disarmRedLockdown,
    isSirenMuted,
    toggleSirenMute
  } = useForensics();

  if (!isRedLockdownActive) return null;

  return (
    <div className="sticky top-0 z-[100] w-full crm-danger border-b border-status-danger/25 shadow-card animate-in slide-in-from-top duration-300">

      {/* Top flashing emergency scanline */}
      <div className="h-1 w-full bg-status-danger" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row items-center justify-between gap-3">

        {/* Left: Siren & Breach Details */}
        <div className="flex items-center space-x-3 text-center md:text-left">
          <div className="relative shrink-0">
            <div className="w-10 h-10 rounded-xl bg-surface-card border border-status-danger/25 flex items-center justify-center shadow-sm">
              <AlertOctagon className="w-6 h-6 text-status-danger animate-pulse" />
            </div>
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-90" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 shadow-sm" />
            </span>
          </div>

          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="text-xs font-bold tracking-wider text-status-danger uppercase animate-pulse">
                🚨 SECURITY BREACH LOCKDOWN ACTIVE
              </span>
              <span className="text-[11px] crm-destructive font-bold px-2 py-0.5 rounded flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-on animate-ping" />
                <span>TSUNAMI SIREN ACTIVE</span>
              </span>
            </div>
            <p className="text-xs font-bold text-status-danger tracking-tight">
              {activeBreach?.reason || 'Subject cheating infraction detected in active task!'}
            </p>
            <p className="text-[11px] text-content-secondary">
              Time of Incident: {new Date(activeBreach?.timestamp || Date.now()).toLocaleTimeString()} • Manual Physical Disarm Required
            </p>
          </div>
        </div>

        {/* Right: Controls (Mute Siren + Physical Disarm Button) */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">

          {/* Mute Siren Button */}
          <button
            type="button"
            onClick={toggleSirenMute}
            className="crm-control px-3 py-2 bg-surface-card hover:bg-surface-elevated border border-status-danger/25 text-status-danger text-xs font-semibold flex items-center space-x-1.5 transition-colors"
            title={isSirenMuted ? "Unmute Tsunami Siren" : "Mute Tsunami Siren"}
          >
            {isSirenMuted ? (
              <>
                <VolumeX className="w-4 h-4 text-status-danger" />
                <span className="text-[11px]">Unmute</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-status-danger animate-pulse" />
                <span className="text-[11px]">Mute</span>
              </>
            )}
          </button>

          {/* THE PHYSICAL DISARM BUTTON */}
          <button
            type="button"
            onClick={disarmRedLockdown}
            className="crm-control crm-destructive px-4 py-2.5 font-semibold text-xs flex items-center gap-2 shadow-sm"
          >
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>🛑 PHYSICALLY DISARM ALARM</span>
          </button>

        </div>

      </div>
    </div>
  );
};

export default RedLockdownBanner;
