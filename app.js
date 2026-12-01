(() => {
  'use strict';

  let ctx = null;
  let analyser = null;
  let master = null;
  let filter = null;
  let noiseBuffer = null;

  // Real stereo ping-pong delay network nodes
  let delaySend = null;
  let delayL = null;
  let delayR = null;
  let delayWet = null;

  let playing = false;
  let step = 0;
  let timer = null;
  let presetIdx = 0;
  let currentWave = 'sawtooth';
  let delayEnabled = false;
  let octaveShift = 0;

  const tracks = [
    { name: 'KICK', color: '', muted: false, steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0] },
    { name: 'SNARE', color: '', muted: false, steps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] },
    { name: 'HI-HAT', color: 'cyan', muted: false, steps: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0] },
    { name: 'BASS C-m', color: 'cyan', muted: false, steps: [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0] }
  ];

  // C-minor bassline frequencies (Hz)
  const bassNotes = [
    65.41, 65.41, 77.78, 65.41,
    65.41, 87.31, 77.78, 65.41,
    98.00, 98.00, 77.78, 87.31,
    58.27, 65.41, 77.78, 58.27
  ];

  const presets = [
    {
      name: 'MYSTIC 1864',
      bpm: 116,
      grid: [
        [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
        [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0],
        [1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0]
      ]
    },
    {
      name: 'DARKWAVE 80S',
      bpm: 114,
      grid: [
        [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0]
      ]
    },
    {
      name: 'RIPPER PULSE',
      bpm: 132,
      grid: [
        [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
        [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1],
        [0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1],
        [1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1]
      ]
    },
    {
      name: 'NEON RAIN',
      bpm: 104,
      grid: [
        [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0],
        [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1],
        [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0]
      ]
    }
  ];

  const btnPlay = document.getElementById('btn-play');
  const btnDelay = document.getElementById('btn-delay');
  const bpmInput = document.getElementById('bpm');
  const bpmVal = document.getElementById('bpm-val');
  const cutoffInput = document.getElementById('cutoff');
  const cutoffVal = document.getElementById('cutoff-val');
  const resInput = document.getElementById('resonance');
  const resVal = document.getElementById('res-val');
  const patchReadout = document.getElementById('patch-readout');
  const octLabel = document.getElementById('oct-label');

  function formatCutoff(hz) {
    return hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${hz}Hz`;
  }

  function updatePatchReadout() {
    const waveTag = currentWave === 'sawtooth' ? 'SAW' : currentWave === 'triangle' ? 'TRI' : 'SQUARE';
    const hz = Number(cutoffInput.value);
    const delayTag = delayEnabled ? 'PING-PONG ACTIVE' : 'BYPASS';
    patchReadout.textContent = `${waveTag} + SUB TRI • LPF ${hz}Hz • STEREO ECHO: ${delayTag}`;
  }

  function syncDelayTempo() {
    if (!ctx || !delayL || !delayR) return;
    const bpm = Number(bpmInput.value);
    const quarter = 60 / bpm;
    // Dotted 8th (L) + Quarter-note stereo offset (R) for lush darkwave ping-pong echo
    const tL = Math.min(1.4, quarter * 0.75);
    const tR = Math.min(1.4, quarter * 0.5);
    delayL.delayTime.setTargetAtTime(tL, ctx.currentTime, 0.04);
    delayR.delayTime.setTargetAtTime(tR, ctx.currentTime, 0.04);
  }

  function applyDelayState() {
    if (!ctx || !delaySend || !delayWet) return;
    const now = ctx.currentTime;
    delaySend.gain.setTargetAtTime(delayEnabled ? 0.52 : 0.0, now, 0.025);
    delayWet.gain.setTargetAtTime(delayEnabled ? 0.62 : 0.0, now, 0.025);
  }

  function ensureAudio() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();

      master = ctx.createGain();
      master.gain.value = 0.48;

      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = Number(cutoffInput.value);
      filter.Q.value = Number(resInput.value);

      // Dry path from synth filter to master
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.92;
      filter.connect(dryGain);
      dryGain.connect(master);

      // Stereo Ping-Pong Delay / Echo bus
      delaySend = ctx.createGain();
      delaySend.gain.value = delayEnabled ? 0.52 : 0.0;

      delayL = ctx.createDelay(2.0);
      delayR = ctx.createDelay(2.0);

      const fbL = ctx.createGain();
      const fbR = ctx.createGain();
      fbL.gain.value = 0.44;
      fbR.gain.value = 0.42;

      // Warm analog tape damping filter in the feedback loop
      const delayTone = ctx.createBiquadFilter();
      delayTone.type = 'lowpass';
      delayTone.frequency.value = 2350;

      delayWet = ctx.createGain();
      delayWet.gain.value = delayEnabled ? 0.62 : 0.0;

      filter.connect(delaySend);
      delaySend.connect(delayL);

      // Cross-feedback ping-pong: L -> R -> tone -> L
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayTone);
      delayTone.connect(delayL);

      if (typeof ctx.createStereoPanner === 'function') {
        const panL = ctx.createStereoPanner();
        const panR = ctx.createStereoPanner();
        panL.pan.value = -0.68;
        panR.pan.value = 0.68;
        delayL.connect(panL);
        delayR.connect(panR);
        panL.connect(delayWet);
        panR.connect(delayWet);
      } else {
        delayL.connect(delayWet);
        delayR.connect(delayWet);
      }

      delayWet.connect(master);

      // Reusable white noise buffer for snare synthesis
      noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.14), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      analyser = ctx.createAnalyser();
      analyser.fftSize = 512;

      master.connect(analyser);
      analyser.connect(ctx.destination);

      syncDelayTempo();
      applyDelayState();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function trigKick(t) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.14);
    g.gain.setValueAtTime(0.95, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  function trigSnare(t) {
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1150;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.46, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    noise.connect(hp);
    hp.connect(g);
    g.connect(master);
    noise.start(t);
    noise.stop(t + 0.14);
  }

  function trigHat(t) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400, t);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(hp);
    hp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.052);
  }

  function trigSynth(freq, dur = 0.28, vol = 0.34, isLead = false) {
    ensureAudio();
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();

    osc1.type = currentWave;
    osc1.frequency.setValueAtTime(freq, t);
    // Subtle analog detune on lead notes for darkwave width
    if (isLead) osc1.detune.setValueAtTime(5, t);

    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 0.5, t);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.65;

    g.gain.setValueAtTime(0.0008, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

    // Clean enveloped routing into the resonant lowpass filter (and stereo echo send)
    osc1.connect(g);
    osc2.connect(subGain);
    subGain.connect(g);
    g.connect(filter);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.03);
    osc2.stop(t + dur + 0.03);
  }

  // Step ruler (1-16)
  const rulerEl = document.getElementById('step-ruler');
  rulerEl.innerHTML = '<span></span>' + Array.from({ length: 16 }, (_, i) => {
    const beat = i % 4 === 0 ? ' beat' : '';
    return `<span class="ruler-num${beat}">${String(i + 1).padStart(2, '0')}</span>`;
  }).join('');

  // Build sequencer grid
  const gridEl = document.getElementById('seq-grid');
  function renderGrid() {
    gridEl.innerHTML = '';
    tracks.forEach((tr, ti) => {
      const row = document.createElement('div');
      row.className = `track-row${tr.muted ? ' muted' : ''}`;

      const meta = document.createElement('div');
      meta.className = 'track-meta';

      const label = document.createElement('span');
      label.className = 'track-name';
      label.textContent = tr.name;

      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.className = `mute-btn${tr.muted ? ' active' : ''}`;
      muteBtn.textContent = 'M';
      muteBtn.title = `Mute ${tr.name}`;
      muteBtn.addEventListener('click', () => {
        tr.muted = !tr.muted;
        row.classList.toggle('muted', tr.muted);
        muteBtn.classList.toggle('active', tr.muted);
      });

      meta.appendChild(label);
      meta.appendChild(muteBtn);
      row.appendChild(meta);

      tr.steps.forEach((on, si) => {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `step${si % 4 === 0 ? ' beat-start' : ''}${on ? ' on ' + tr.color : ''}`;
        cell.dataset.t = String(ti);
        cell.dataset.s = String(si);
        cell.setAttribute('aria-label', `${tr.name} step ${si + 1}`);
        cell.addEventListener('click', () => {
          tr.steps[si] = tr.steps[si] ? 0 : 1;
          cell.className = `step${si % 4 === 0 ? ' beat-start' : ''}${tr.steps[si] ? ' on ' + tr.color : ''}`;
        });
        row.appendChild(cell);
      });

      gridEl.appendChild(row);
    });
  }
  renderGrid();

  function tickStep() {
    ensureAudio();
    const t = ctx.currentTime;
    document.querySelectorAll('.step.now').forEach(el => el.classList.remove('now'));
    document.querySelectorAll(`.step[data-s="${step}"]`).forEach(el => el.classList.add('now'));

    if (!tracks[0].muted && tracks[0].steps[step]) trigKick(t);
    if (!tracks[1].muted && tracks[1].steps[step]) trigSnare(t);
    if (!tracks[2].muted && tracks[2].steps[step]) trigHat(t);
    if (!tracks[3].muted && tracks[3].steps[step]) trigSynth(bassNotes[step], 0.21, 0.28, false);

    step = (step + 1) % 16;
  }

  function restartClock() {
    if (timer) clearInterval(timer);
    if (!playing) return;
    const ms = (60 / Number(bpmInput.value) / 4) * 1000;
    timer = setInterval(tickStep, ms);
  }

  function togglePlay() {
    ensureAudio();
    playing = !playing;
    btnPlay.textContent = playing ? '■ STOP' : '▶ PLAY';
    btnPlay.classList.toggle('running', playing);
    if (playing) {
      step = 0;
      tickStep();
      restartClock();
    } else {
      clearInterval(timer);
      document.querySelectorAll('.step.now').forEach(e => e.classList.remove('now'));
    }
  }

  btnPlay.addEventListener('click', togglePlay);

  bpmInput.addEventListener('input', () => {
    bpmVal.textContent = bpmInput.value;
    syncDelayTempo();
    restartClock();
  });

  cutoffInput.addEventListener('input', (e) => {
    const hz = Number(e.target.value);
    cutoffVal.textContent = formatCutoff(hz);
    if (filter && ctx) filter.frequency.setTargetAtTime(hz, ctx.currentTime, 0.02);
    updatePatchReadout();
  });

  resInput.addEventListener('input', (e) => {
    const q = Number(e.target.value);
    resVal.textContent = q.toFixed(1);
    if (filter && ctx) filter.Q.setTargetAtTime(q, ctx.currentTime, 0.02);
  });

  // Wave selector (SAW / TRI / SQUARE)
  document.querySelectorAll('.seg-btn[data-wave]').forEach(btn => {
    btn.addEventListener('click', () => {
      currentWave = btn.dataset.wave;
      document.querySelectorAll('.seg-btn[data-wave]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-checked', String(active));
      });
      updatePatchReadout();
    });
  });

  // Stereo Delay / Echo toggle
  btnDelay.addEventListener('click', () => {
    ensureAudio();
    delayEnabled = !delayEnabled;
    btnDelay.classList.toggle('active', delayEnabled);
    btnDelay.setAttribute('aria-pressed', String(delayEnabled));
    btnDelay.innerHTML = `<span class="led"></span>ECHO / DELAY: ${delayEnabled ? 'ON' : 'OFF'}`;
    syncDelayTempo();
    applyDelayState();
    updatePatchReadout();
  });

  document.getElementById('btn-preset').addEventListener('click', (e) => {
    presetIdx = (presetIdx + 1) % presets.length;
    const p = presets[presetIdx];
    bpmInput.value = String(p.bpm);
    bpmVal.textContent = String(p.bpm);
    p.grid.forEach((arr, i) => {
      tracks[i].steps = [...arr];
    });
    e.target.textContent = `PRESET: ${p.name}`;
    renderGrid();
    syncDelayTempo();
    restartClock();
  });

  document.getElementById('btn-clear').addEventListener('click', () => {
    tracks.forEach(tr => tr.steps.fill(0));
    renderGrid();
  });

  // Playable C-Minor Keyboard with Octave Shift
  const baseScale = [
    { note: 'C', oct: 4, k: 'a', f: 261.63 },
    { note: 'D', oct: 4, k: 's', f: 293.66 },
    { note: 'Eb', oct: 4, k: 'd', f: 311.13 },
    { note: 'F', oct: 4, k: 'f', f: 349.23 },
    { note: 'G', oct: 4, k: 'g', f: 392.00 },
    { note: 'Ab', oct: 4, k: 'h', f: 415.30 },
    { note: 'Bb', oct: 4, k: 'j', f: 466.16 },
    { note: 'C', oct: 5, k: 'k', f: 523.25 }
  ];

  const kb = document.getElementById('keyboard');
  function renderKeyboard() {
    kb.innerHTML = '';
    const mult = Math.pow(2, octaveShift);
    octLabel.textContent = octaveShift === 0 ? 'OCT 0' : `OCT ${octaveShift > 0 ? '+' : ''}${octaveShift}`;

    baseScale.forEach(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.dataset.k = item.k;
      const labelNote = `${item.note}${item.oct + octaveShift}`;
      b.innerHTML = `<span>${labelNote}</span><small>[${item.k.toUpperCase()}]</small>`;
      b.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        trigSynth(item.f * mult, 0.46, 0.36, true);
        b.classList.add('active');
        setTimeout(() => b.classList.remove('active'), 170);
      });
      kb.appendChild(b);
    });
  }
  renderKeyboard();

  document.getElementById('btn-oct-down').addEventListener('click', () => {
    octaveShift = Math.max(-1, octaveShift - 1);
    renderKeyboard();
  });

  document.getElementById('btn-oct-up').addEventListener('click', () => {
    octaveShift = Math.min(1, octaveShift + 1);
    renderKeyboard();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
      return;
    }

    const found = baseScale.find(s => s.k === e.key.toLowerCase());
    if (found) {
      const mult = Math.pow(2, octaveShift);
      trigSynth(found.f * mult, 0.46, 0.36, true);
      const el = kb.querySelector(`[data-k="${found.k}"]`);
      if (el) {
        el.classList.add('active');
        setTimeout(() => el.classList.remove('active'), 170);
      }
    }
  });

  // Live Oscilloscope Renderer
  const scope = document.getElementById('scope');
  const sctx = scope.getContext('2d');
  const waveData = new Uint8Array(512);

  function drawScope() {
    requestAnimationFrame(drawScope);
    const w = scope.width;
    const h = scope.height;

    sctx.fillStyle = 'rgba(4, 1, 3, 0.36)';
    sctx.fillRect(0, 0, w, h);

    // Subtle center baseline
    sctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    sctx.lineWidth = 1;
    sctx.beginPath();
    sctx.moveTo(0, h / 2);
    sctx.lineTo(w, h / 2);
    sctx.stroke();

    const grad = sctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ff0a44');
    grad.addColorStop(0.5, delayEnabled ? '#38bdf8' : '#fb7185');
    grad.addColorStop(1, '#ff0a44');

    sctx.strokeStyle = grad;
    sctx.lineWidth = 2.2;
    sctx.beginPath();

    if (analyser) {
      analyser.getByteTimeDomainData(waveData);
      const stepX = w / waveData.length;
      for (let i = 0; i < waveData.length; i++) {
        const y = (waveData[i] / 255) * h;
        if (i === 0) sctx.moveTo(0, y);
        else sctx.lineTo(i * stepX, y);
      }
    } else {
      sctx.moveTo(0, h / 2);
      sctx.lineTo(w, h / 2);
    }
    sctx.stroke();
  }

  updatePatchReadout();
  drawScope();
})();
