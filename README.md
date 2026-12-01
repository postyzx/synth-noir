# SYNTH-NOIR

**Real-Time Web Audio Darkwave 16-Step Drum & Bass Sequencer + Playable C-Minor Lead Synth + Live Oscilloscope.**

> **Live Demo:** https://harmfuldz-netizen.github.io/synth-noir/

SYNTH-NOIR is a zero-sample, browser-native Web Audio API darkwave groovebox. Every kick drum, noise snare, metallic hi-hat, sub-layered C-minor bassline, lead synth note, and stereo ping-pong echo is synthesized live in real time using pure HTML5, CSS3, and ES6 JavaScript.

## Features

- **16-Step Drum & Bass Sequencer:** Four dedicated lanes (`KICK`, `SNARE`, `HI-HAT`, `BASS C-m`) with beat markers, per-track live Mute (`M`) switches, BPM tempo control (`88–144 BPM`), and 4 built-in darkwave presets (`MYSTIC 1864`, `DARKWAVE 80S`, `RIPPER PULSE`, `NEON RAIN`).
- **Selectable Oscillator Waveform (`SAW` / `TRI` / `SQUARE`):** Switch the dual-oscillator bass and lead voice between aggressive `SAW`, warm `TRI`, and hollow `SQUARE` waves on the fly, paired with a `-1` octave triangle sub-oscillator.
- **Real Web Audio Stereo Delay / Echo Engine:** Toggleable tempo-synced ping-pong stereo delay (`DelayNode` L/R + `StereoPannerNode` left/right spread + warm `2.35 kHz` lowpass feedback damping filter) that dynamically locks to your current BPM.
- **Resonant Lowpass Filter:** Real-time Cutoff (`260 Hz–4.6 kHz`) and Resonance (`Q 1.0–14.0`) sliders with click-free `setTargetAtTime` smoothing.
- **Playable C-Minor Lead Keyboard:** Perform live via pointer/touch or computer keys `A`–`K` with `-1 / 0 / +1` octave transpose and `Space` play/stop transport.
- **Live Master Oscilloscope:** Real-time `AnalyserNode` time-domain waveform canvas renderer.

## Architecture

```text
synth-noir/
├── index.html   # Hardware-rack layout, waveform switcher, delay toggle & keyboard
├── styles.css   # Nocturne crimson/cyan synth styling & responsive step matrix
├── app.js       # Web Audio synthesis engine, ping-pong stereo delay & canvas scope
├── README.md    # Documentation & usage instructions
└── LICENSE      # MIT License
```

## Run Locally

```bash
git clone https://github.com/harmfuldz-netizen/synth-noir.git
cd synth-noir

python -m http.server 8080
# or: npx serve .
```

Open `http://localhost:8080`, hit **PLAY** (or press `Space`), toggle **ECHO / DELAY**, and jam on keys `A`–`K`.

## License

MIT © 2026 POSTYZX (`harmfuldz-netizen`) — see [LICENSE](./LICENSE).
