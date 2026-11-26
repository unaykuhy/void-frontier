export function createAudio() {
  let context, master, engine, engineGain, windGain, filter, muted = false, lastBeep = 0;
  function start() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio(); master = context.createGain(); master.gain.value = .25; master.connect(context.destination);
      engine = context.createOscillator(); engine.type = 'sawtooth'; engineGain = context.createGain();
      filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 230;
      engine.connect(filter); filter.connect(engineGain); engineGain.connect(master); engineGain.gain.value = 0; engine.start();
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0); let smooth = 0;
      for (let i = 0; i < data.length; i++) { smooth = smooth * .88 + (Math.random() * 2 - 1) * .12; data[i] = smooth; }
      const wind = context.createBufferSource(); wind.buffer = buffer; wind.loop = true;
      windGain = context.createGain(); windGain.gain.value = 0; wind.connect(windGain); windGain.connect(master); wind.start();
    }
    context.resume().catch(() => {});
  }
  return {
    start,
    toggle() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : .25, context.currentTime, .08); return muted; },
    update(s, m, active) {
      if (!context) return;
      const now = context.currentTime;
      engine.frequency.setTargetAtTime(36 + s.speed * .38 + s.throttle * 24 + (s.boost ? 22 : 0), now, .08);
      engineGain.gain.setTargetAtTime(active && s.fuel > 0 ? .09 + s.throttle * .13 : 0, now, .2);
      windGain.gain.setTargetAtTime(active ? Math.min(.8, s.speed * .002 + m.storm * .3) : 0, now, .25);
      if (active && m.scanning && now - lastBeep > .8) {
        const beep = context.createOscillator(), gain = context.createGain();
        beep.frequency.value = 880 + m.coverage * 3; gain.gain.setValueAtTime(.08, now);
        gain.gain.exponentialRampToValueAtTime(.0001, now + .12);
        beep.connect(gain); gain.connect(master); beep.start(now); beep.stop(now + .13); lastBeep = now;
        beep.onended = () => { beep.disconnect(); gain.disconnect(); };
      }
    },
    suspend() { if (context) context.suspend().catch(() => {}); },
    get muted() { return muted; },
  };
}
