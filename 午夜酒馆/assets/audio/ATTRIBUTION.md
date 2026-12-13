# Audio & VFX Attribution

- **Music**: Original instrumental tracks for 王牌小队. `skyward.mp3` (云端来信, 96 BPM) plays outside battle. `daybreak.mp3` (破晓航线, 96 BPM with a half-time backbeat) plays in battle. The score, synthesizers and percussion are in `tools/render-bgm.py`. No sampled recordings are used.
- **Playback**: Both stereo files have 0.5 seconds of extra audio at each end. `js/audio.js` loops the 80 seconds between 0.5 and 80.5 seconds and synthesizes sound effects and fallback music via Web Audio.
- **Pixel VFX Engine (`js/pixelfxBundle.js` & `assets/vfx/`)**: Powered by [pixelfx](https://github.com/patch/pixelfx), MIT License, Copyright (c) 2026 Patch & Hugo Duprez. Full license in `assets/vfx/PIXELFX-LICENSE.txt`.
- **Pixel Font (`assets/fonts/`)**: Fusion Pixel 12px (`fusion-pixel-12px-proportional-zh_hans.ttf.woff2`), SIL Open Font License 1.1, Copyright (c) 2022 TakWolf. Full license in `assets/fonts/OFL.txt`.
- **Unit & Icon Pixel Sprites (`assets/duelyst/`)**: Released into the public domain under CC0 1.0 Universal (`assets/duelyst/UPSTREAM-CC0.txt`).
