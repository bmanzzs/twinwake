// Music is embedded so a saved copy works offline. Water sounds are short synth effects.
const Soundscape = (() => {
  let ac,
    grain,
    bus,
    muted = false,
    track = 'moon',
    audio,
    current = '',
    dimmer = false,
    active = false;
  const limits = {};
  function music() {
    if (!active) return;
    if (track !== current) {
      current = track;
      const old = audio;
      audio = new Audio(asset[track]);
      audio.volume = 0;
      audio.loop = true;
      if (old) {
        let fade = setInterval(() => {
          old.volume = Math.max(0, old.volume - 0.014);
          if (!old.volume) {
            clearInterval(fade);
            old.pause();
            old.removeAttribute('src');
          }
        }, 30);
      }
      // Fade the last bar at the loop boundary, including when a tab resumes.
      let a = audio,
        fade = setInterval(() => {
          if (a !== audio) {
            clearInterval(fade);
            return;
          }
          const base = muted ? 0 : dimmer ? 0.125 : track === 'eclipse' ? 0.245 : 0.3;
          const edge = Number.isFinite(a.duration)
            ? Math.max(0, Math.min(1, a.currentTime * 1.8, (a.duration - a.currentTime) / 1.45))
            : 0;
          a.volume = Math.max(0, Math.min(base * edge, a.volume + 0.018));
        }, 45);
    }
    if (muted) {
      audio.volume = 0;
      audio.pause();
    } else if (audio.paused) audio.play().catch(() => {});
  }
  function activate() {
    if (!active) {
      active = true;
      music();
      try {
        ac = new AudioContext();
        bus = ac.createGain();
        bus.gain.value = muted ? 0 : 0.55;
        bus.connect(ac.destination);
        grain = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
        let a = grain.getChannelData(0);
        for (let i = 0; i < a.length; i++) a[i] = 2 * Math.random() - 1;
      } catch {}
    }
    if (ac?.state === 'suspended') ac.resume().catch(() => {});
    if (audio?.paused && !muted) music();
  }
  function note(x, y, d, v, noisy = false, delay = 0) {
    if (!ac || !bus || muted) return;
    const now = ac.currentTime + delay,
      s = noisy ? ac.createBufferSource() : ac.createOscillator(),
      g = ac.createGain();
    let f;
    if (noisy) {
      s.buffer = grain;
      f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 0.94;
      s.connect(f);
      f.connect(g);
    } else {
      s.type = 'sine';
      s.connect(g);
    }
    let hz = (f || s).frequency;
    hz.setValueAtTime(x, now);
    hz.exponentialRampToValueAtTime(y, now + d);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(v, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    g.connect(bus);
    s.start(now);
    s.stop(now + d + 0.02);
  }
  function play(k) {
    if (!active || muted || !ac) return;
    const t = ac.currentTime;
    if (limits[k] > t) return;
    limits[k] = t + (k === 'fire' ? 0.17 : k === 'catch' ? 0.14 : 0.065);
    switch (k) {
      case 'fire':
        note(940, 360, 0.13, 0.042);
        break;
      case 'pop':
        note(185 + Math.random() * 80, 490, 0.15, 0.21);
        note(1300, 230, 0.23, 0.26, true);
        break;
      case 'cut':
        note(3550, 740, 0.13, 0.08, true);
        break;
      case 'catch':
        note(580, 1180, 0.16, 0.095);
        break;
      case 'dash':
        note(520, 2100, 0.42, 0.48, true);
        note(240, 94, 0.34, 0.19);
        break;
      case 'link':
        note(120, 1280, 0.54, 0.19);
        note(2400, 630, 0.89, 0.32, true);
        break;
      case 'ouch':
      case 'down':
        note(240, 43, 0.5, 0.48);
        note(990, 170, 0.32, 0.5, true);
        break;
      case 'armor':
      case 'blast':
        note(1600, 80, 0.7, 0.6, true);
        note(146, 53, 0.6, 0.39);
        break;
      case 'wave':
      case 'burst':
        note(260, 2600, 1.45, 0.9, true);
        note(113, 38, 1.4, 0.49);
        note(1100, 190, 1.4, 0.5, true, 0.27);
        break;
      case 'point':
      case 'heal':
      case 'ready':
      case 'cleared':
        note(440, 870, 0.22, 0.14);
        note(1200, 1180, 0.79, 0.085, false, 0.09);
        note(2500, 2350, 0.52, 0.039, false, 0.095);
        break;
      case 'click':
        note(630, 860, 0.14, 0.12);
        note(900, 1120, 0.24, 0.065, false, 0.04);
    }
  }
  return {
    activate,
    play,
    select(k, dim = false) {
      track = k;
      dimmer = dim;
      music();
    },
    mute(x) {
      muted = x;
      if (bus) bus.gain.value = x ? 0 : 0.55;
      music();
    },
  };
})();
