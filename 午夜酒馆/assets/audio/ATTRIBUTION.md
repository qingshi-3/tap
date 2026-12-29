# Audio & VFX Attribution

- **Music**: Original instrumental tracks for 王牌小队. `skyward.mp3` (云端来信, 96 BPM) plays outside battle. `daybreak.mp3` (破晓航线, 96 BPM with a half-time backbeat) plays in battle. The score, synthesizers and percussion are in `tools/render-bgm.py`. The music contains no sampled recordings.
- **Playback**: Both stereo files have 0.5 seconds of extra audio at each end. `js/audio.js` loops the 80 seconds between 0.5 and 80.5 seconds and plays recorded impacts, procedural effects and fallback music via Web Audio.
- **Pixel VFX Engine (`js/pixelfxBundle.js` & `assets/vfx/`)**: Powered by [pixelfx](https://github.com/patch/pixelfx), MIT License, Copyright (c) 2026 Patch & Hugo Duprez. Full license in `assets/vfx/PIXELFX-LICENSE.txt`.
- **Pixel Font (`assets/fonts/`)**: Fusion Pixel 12px (`fusion-pixel-12px-proportional-zh_hans.ttf.woff2`), SIL Open Font License 1.1, Copyright (c) 2022 TakWolf. Full license in `assets/fonts/OFL.txt`.
- **Unit & Icon Pixel Sprites (`assets/duelyst/`)**: Released into the public domain under CC0 1.0 Universal (`assets/duelyst/UPSTREAM-CC0.txt`).

### Combat impacts · combat-hits.wav

Selected CC0 recordings from BigSoundBank were trimmed, filtered, speed-adjusted and layered into one 24 kHz mono sound bank. The three throwing-knife air sweeps are original procedural audio.

- charlesdu76 — [Punch #1](https://bigsoundbank.com/punch-s0105.html)
- Joseph SARDIN — [Punch #2](https://bigsoundbank.com/punches-s0444.html), [Punch #3](https://bigsoundbank.com/punches-3-s0806.html), [Punch #12](https://bigsoundbank.com/punch-12-s2467.html), [Punch #13](https://bigsoundbank.com/punch-13-s2468.html)
- Joseph SARDIN — [Body fall #3](https://bigsoundbank.com/body-fall-3-s2454.html), [Hammer fall on concrete](https://bigsoundbank.com/hammer-fall-on-concrete-s1108.html), [Broken twigs #2](https://bigsoundbank.com/brindilles-cassees-2-s1300.html), [Cracking ice #1](https://bigsoundbank.com/cracking-ice-1-s2205.html)
