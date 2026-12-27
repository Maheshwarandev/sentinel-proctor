import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

const key = 'sentinel-theme';

export default function ThemeSwitch() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  useEffect(() => {
    function sync(event) {
      if (event.key === key || event.key === null) setDark(event.newValue === 'dark');
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  function toggle() {
    setDark(!dark);
    try {
      localStorage.setItem(key, dark ? 'light' : 'dark');
    } catch { /* Keep the switch usable with storage disabled. */ }
  }

  const Icon = dark ? Sun : Moon;
  return (
    <button type="button" role="switch" aria-checked={dark} onClick={toggle}
      className="crm-control crm-secondary flex items-center gap-2.5 px-3 py-2.5 text-secondary font-medium text-content-secondary">
      <Icon size={16} aria-hidden="true" />
      Dark mode
      <span className={`ml-auto flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${dark ? 'bg-accent-fill' : 'bg-content-muted'}`}>
        <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${dark ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}
