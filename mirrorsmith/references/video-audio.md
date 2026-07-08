# Video & audio

## Capture
- Grab `<video>`/`<audio>` `src` and `<source>` children, and `poster` images.
- Streamed formats (HLS `.m3u8` / DASH `.mpd`) are segmented — capturing every segment is heavy and often DRM/expiring. For a mirror, prefer a progressive `.mp4`/`.webm` if one exists; otherwise capture the poster and report the stream as a gap.
- Framer/Webflow usually serve progressive `.mp4` from their asset host — download directly.

## Serving
- `serve.mjs` supports **HTTP byte-range (206)** — required for `<video>` seeking and for Safari, which won't play a `200`-only video.
- Keep correct MIME (`video/mp4`, `video/webm`, `audio/mpeg`). serve.mjs maps these.
- Large media: note file size in the report; consider capping.

## Autoplay
- Muted autoplay works locally; unmuted autoplay is blocked by the browser — not a mirror defect.
