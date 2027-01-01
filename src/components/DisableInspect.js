'use client';

import { useEffect } from 'react';

const RESTRICT_HTML =
  '<body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;background:#0f172a;color:#fff;"><div style="text-align:center;padding:24px;"><h1 style="margin:0 0 8px;font-size:22px;">Access restricted</h1><p style="margin:0;opacity:.8;">Developer tools are not allowed on this site.</p></div></body>';

const isZoomShortcut = (event) => {
  const key = String(event.key || '').toLowerCase();
  const code = String(event.code || '').toLowerCase();
  const ctrlOrMeta = event.ctrlKey || event.metaKey;
  if (!ctrlOrMeta) return false;

  if (['+', '-', '=', '_', '0'].includes(key)) return true;
  if (['equal', 'minus', 'numpadadd', 'numpadsubtract', 'digit0', 'numpad0'].includes(code)) {
    return true;
  }
  return false;
};

const isDevToolsShortcut = (event) => {
  if (isZoomShortcut(event)) return false;

  const key = String(event.key || '').toLowerCase();
  const code = String(event.code || '').toLowerCase();
  const ctrlOrMeta = event.ctrlKey || event.metaKey;

  if (key === 'f12' || code === 'f12') return true;
  if (ctrlOrMeta && event.shiftKey && ['i', 'j', 'c'].includes(key)) return true;
  if (ctrlOrMeta && key === 'u') return true;
  if (ctrlOrMeta && key === 's') return true;
  if (event.metaKey && event.altKey && ['i', 'j', 'c'].includes(key)) return true;

  return false;
};

const isDevToolsOpenBySize = () => {
  // Side-docked DevTools grow width gap; bottom/top dock grows height gap.
  // Thresholds sit above normal browser chrome so zoom / UI alone rarely trips this.
  const widthGap = window.outerWidth - window.innerWidth;
  const heightGap = window.outerHeight - window.innerHeight;
  return widthGap > 180 || heightGap > 180;
};

export default function DisableInspect() {
  useEffect(() => {
    let restricted = false;
    let zoomGraceUntil = 0;
    let lastDpr = window.devicePixelRatio || 1;

    const restrictPage = () => {
      if (restricted) return;
      restricted = true;
      try {
        document.documentElement.innerHTML = RESTRICT_HTML;
      } catch {
        // ignore
      }
    };

    const blockEvent = (event) => {
      event.preventDefault();
      event.stopPropagation();
      return false;
    };

    const markZoomGrace = () => {
      zoomGraceUntil = Date.now() + 1800;
      lastDpr = window.devicePixelRatio || 1;
    };

    const checkDevTools = () => {
      if (restricted) return;
      if (Date.now() < zoomGraceUntil) return;

      const dpr = window.devicePixelRatio || 1;
      // Browser zoom changes DPR — skip detection briefly so Ctrl+scroll still works
      if (Math.abs(dpr - lastDpr) > 0.01) {
        lastDpr = dpr;
        markZoomGrace();
        return;
      }

      if (isDevToolsOpenBySize()) {
        restrictPage();
      }
    };

    // If DevTools is already open when URL loads, catch it (incl. Network tab)
    const checkDebuggerTrap = () => {
      if (restricted) return;
      if (Date.now() < zoomGraceUntil) return;
      const start = performance.now();
      // Pauses only when DevTools is open; no-op when closed
      // eslint-disable-next-line no-debugger
      debugger;
      if (performance.now() - start > 80) {
        restrictPage();
      }
    };

    const onKeyDown = (event) => {
      if (isZoomShortcut(event)) {
        markZoomGrace();
        return;
      }
      if (isDevToolsShortcut(event)) {
        blockEvent(event);
      }
    };

    const onWheel = (event) => {
      if (event.ctrlKey || event.metaKey) {
        markZoomGrace();
      }
    };

    const onContextMenu = (event) => blockEvent(event);

    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: true });
    window.addEventListener('resize', checkDevTools);

    // Run ASAP on load — covers "open Network, then open URL"
    checkDevTools();
    const immediateId = window.setTimeout(checkDevTools, 0);
    const earlyId = window.setTimeout(checkDevTools, 300);
    const debuggerId = window.setTimeout(checkDebuggerTrap, 500);

    const intervalId = window.setInterval(() => {
      checkDevTools();
    }, 800);

    const debuggerIntervalId = window.setInterval(() => {
      checkDebuggerTrap();
    }, 2500);

    return () => {
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('wheel', onWheel, true);
      window.removeEventListener('resize', checkDevTools);
      window.clearTimeout(immediateId);
      window.clearTimeout(earlyId);
      window.clearTimeout(debuggerId);
      window.clearInterval(intervalId);
      window.clearInterval(debuggerIntervalId);
    };
  }, []);

  return null;
}
