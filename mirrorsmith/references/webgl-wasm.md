# WebGL / canvas / experimental runtimes

Award-grade sites (Three.js, custom shaders, GPGPU, scroll-jacked canvas) are the hardest to mirror and almost never worth *recreating*.

## Strategy
- **Prefer Mirror mode.** Recreating bespoke WebGL by observation is infeasible; preserve the deployed runtime instead.
- Capture: the WebGL/shader JS chunks, `.wasm`, texture/`.hdr`/`.exr`/`.ktx2`/Draco `.drc` assets, and any `.glb`/`.gltf` models. These are fetched at runtime — watch the network log during interaction, not just load.
- Shaders are usually inline in JS (strings) — they come with the chunk; no separate file.

## Experience gates
- **Preloaders / progress bars:** wait for completion before capturing the network graph (assets often load *during* the preloader).
- **Click-to-enter / sound prompts:** the agent must click through so the real scene mounts and its assets load; otherwise you mirror only the gate.
- Validate must confirm the gate advances to real content locally (not stuck on a spinner).

## Honesty
- Live-only inputs (real-time data feeds, getUserMedia, WebRTC, signed/expiring asset URLs) **cannot** be mirrored offline. Report them explicitly.
- Canvas/WebGL frames are non-deterministic — perceptual diff will show lower scores even on a good mirror; note this so a low score isn't misread as failure.
