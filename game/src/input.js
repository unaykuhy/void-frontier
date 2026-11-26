export function createInput() {
  const held = new Set(), pressed = new Set();
  const keys = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
    'ShiftLeft','ShiftRight','Space','KeyC','KeyG','KeyF','KeyR','KeyM','KeyQ','KeyE','Enter','Escape']);
  window.addEventListener('keydown', e => {
    if (!keys.has(e.code) || e.target instanceof HTMLButtonElement && e.code === 'Enter') return;
    e.preventDefault(); if (!e.repeat) pressed.add(e.code); held.add(e.code);
  });
  window.addEventListener('keyup', e => { held.delete(e.code); if (keys.has(e.code)) e.preventDefault(); });
  window.addEventListener('blur', () => { held.clear(); pressed.clear(); });
  const down = (...codes) => codes.some(c => held.has(c));
  return {
    sample: () => ({ pitch: Number(down('KeyS','ArrowUp')) - Number(down('KeyW','ArrowDown')),
      roll: Number(down('KeyD','ArrowRight')) - Number(down('KeyA','ArrowLeft')),
      throttle: Number(down('KeyE')) - Number(down('KeyQ')),
      boost: down('ShiftLeft','ShiftRight'), brake: down('Space') }),
    take(code) { const result = pressed.has(code); pressed.delete(code); return result; },
    clear() { held.clear(); pressed.clear(); },
  };
}
