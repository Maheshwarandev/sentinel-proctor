import React, { useEffect, useLayoutEffect, useRef } from 'react';
import '../assets/login-intro.css';

export default function LoginIntro({ name, onFinish }) {
  const displayName = (typeof name === 'string' && name.trim()) ? name.trim() : 'Workspace';
  // Keep combining marks and emoji together. Connected scripts animate as one word.
  const units = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(displayName), part => part.segment)
    : Array.from(displayName);
  const letters = units.length > 24 ? [...units.slice(0, 23), '…'] : units;
  const greeting = letters.join('');
  const split = /^[\p{Script=Latin}\p{Number} .'-]+$/u.test(greeting);

  const title = useRef(null);

  // Measure the first glyph after font loading and on viewport changes.
  useLayoutEffect(() => {
    const node = title.current;
    const box = node.parentElement;
    const observer = new ResizeObserver(() => {
      const range = document.createRange();
      const first = node.querySelector("span")?.firstChild || node.firstChild;
      range.setStart(first, 0);
      range.setEnd(first, Array.from(greeting)[0].length);
      const glyph = range.getBoundingClientRect();
      const rect = node.getBoundingClientRect();
      if (!rect.width) return;
      const center = (glyph.left + glyph.width / 2 - rect.left) / rect.width;
      const x = Math.max(0, Math.min(1, center)) * box.offsetWidth;
      box.style.setProperty('--initial', x + 'px');
      box.style.setProperty('--pan', (box.offsetWidth / 2 - x) + 'px');
      box.style.setProperty('--rise', (innerHeight / 2 - box.offsetTop - box.offsetHeight / 2) + 'px');
    });
    observer.observe(box);
    observer.observe(box.parentElement);
    return () => observer.disconnect();
  }, [greeting]);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) {
      onFinish();
      return undefined;
    }
    const fallback = window.setTimeout(onFinish, 3500);
    window.addEventListener('keydown', onFinish);
    motion.addEventListener('change', onFinish);
    return () => {
      window.clearTimeout(fallback);
      window.removeEventListener('keydown', onFinish);
      motion.removeEventListener('change', onFinish);
    };
  }, [onFinish]);

  return (
    <div
      className="vc-stage"
      aria-hidden="true"
      onClick={onFinish}
      onAnimationEnd={event => {
        if (event.target === event.currentTarget) onFinish();
      }}
    >
      <div className="vc-scene">
        <div className="vc-spotlight" />
        <div className="vc-orbit" />
        <div className="vc-hero">
          <div className="vc-brand-row">
            <span className="vc-mark">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                <path d="M12 3l7 3v5c0 4.8-3 8.8-7 10-4-1.2-7-5.2-7-10V6l7-3z" />
                <path d="M9 12l2 2 4-4" />
              </svg>
            </span>
            <span className="vc-brand-name">Sentinel Proctor</span>
          </div>

          <div className="vc-mask">
            <span className="vc-eyebrow">Welcome back,</span>
          </div>
          <div className="vc-zoom">
            <h1 ref={title} className="vc-title" dir="auto">
              {split ? letters.map((letter, index) => (
                <span key={index} style={{animationDelay: (220 + index * Math.min(48, 490 / letters.length)) + 'ms'}}>
                  {letter}
                </span>
              )) : greeting}
            </h1>
          </div>

          <div className="vc-meta-row">
            <span className="vc-dot" />
            <span className="vc-meta-text">Workspace ready</span>
          </div>
        </div>

        <span className="vc-hint">Click or press any key to skip</span>
      </div>
    </div>
  );
}