export function createDebrief(root, restart) {
  const panel = document.createElement('section'); panel.className = 'debrief'; panel.hidden = true;
  panel.setAttribute('aria-label', 'Flight debrief'); root.append(panel);
  return {
    hide() { panel.hidden = true; },
    show(m, s, preview = false) {
      const success = m.finished && m.coverage === 100 && !s.crashed;
      panel.hidden = false;
      panel.innerHTML = `<div class="eyebrow">PORT HALCYON / FLIGHT OPERATIONS</div>
        <div class="debrief-seal">${success ? '✓' : preview ? '◇' : '!'}</div>
        <div class="eyebrow">${preview ? 'SCREENSHOT PREVIEW · NO FLIGHT RECORD' : success ? 'FLIGHT RECORD SECURED' : 'FLIGHT TERMINATED'}</div>
        <h1>${success ? 'Survey complete.' : preview ? 'Survey debrief.' : 'Signal lost.'}</h1>
        <p>${preview ? 'Complete a live survey to secure your flight record.' : success ? 'Meridian Trench mapped. Your telemetry is home.' : s.reason}</p>
        <div class="debrief-stats"><div><b>${m.coverage.toFixed(1)}<small>%</small></b><span>COVERAGE</span></div>
        <div><b>${m.score.toLocaleString('en-US')}</b><span>FLIGHT SCORE</span></div>
        <div><b>${m.accuracy.toFixed(1)}<small>%</small></b><span>SCAN PRECISION</span></div></div>
        <div class="debrief-meta">FIRST LIGHT SURVEY · AX-9 HALCYON<br>${Math.floor(m.elapsed / 60)}m ${Math.floor(m.elapsed % 60)}s FLIGHT TIME · ${s.fuel.toFixed(0)}% FUEL REMAINING</div>
        <button type="button">${preview ? 'BEGIN A LIVE FLIGHT' : 'FLY AGAIN'} <span>↗</span></button><div class="hint">R TO RESTART</div>`;
      panel.querySelector('button').addEventListener('click', restart);
    },
  };
}
