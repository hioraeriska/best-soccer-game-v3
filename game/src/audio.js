// Floodlit Derby — synthesised sound. One job: whistle, kick, crowd.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSrc = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.15, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq || 900;
    f.Q.value = 0.6;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol || 0.2, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(f).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (muted) this.stopCrowd(); return muted; },
    isMuted() { return muted; },
    kick(power) {
      tone(140, 0.09, 'triangle', 0.12 + power * 0.15, 55);
      noiseBurst(0.06, 0.06 + power * 0.08, 500);
    },
    pass() { tone(220, 0.06, 'triangle', 0.08, 140); },
    bounce() { tone(95, 0.05, 'sine', 0.05, 60); },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.06);
      tone(2380, long ? 0.7 : 0.22, 'square', 0.05);
      if (long) setTimeout(() => tone(2350, 0.5, 'square', 0.06), 220);
    },
    cheer(big) {
      noiseBurst(big ? 2.2 : 1.1, big ? 0.3 : 0.16, 1000);
      if (big) setTimeout(() => noiseBurst(1.4, 0.2, 1200), 250);
    },
    groan() { noiseBurst(0.9, 0.12, 420); },
    startCrowd() {
      if (muted) return;
      const ac = ensure();
      if (!ac || crowdSrc) return;
      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      crowdSrc = ac.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 480;
      crowdGain = ac.createGain();
      crowdGain.gain.value = 0.035;
      crowdSrc.connect(f).connect(crowdGain).connect(ac.destination);
      crowdSrc.start();
    },
    stopCrowd() {
      if (crowdSrc) { try { crowdSrc.stop(); } catch (e) { /* already stopped */ } crowdSrc = null; }
    },
    swellCrowd(up) {
      if (crowdGain && ctx) crowdGain.gain.linearRampToValueAtTime(up ? 0.09 : 0.035, ctx.currentTime + 0.6);
    },
  };
}
