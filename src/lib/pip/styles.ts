// Laid out like Chrome's own PiP window: clean video, controls on hover.
export const styles = `
  html, body { margin:0; width:100%; height:100%; background:#000; overflow:hidden; }
  body { color:#fff; font:13px/1.3 system-ui, sans-serif; user-select:none; }
  [hidden] { display:none !important; }
  /* cover: no black bars while the frame is dragged; the next click reshapes
     the window to the video, which brings the cropped edges back. */
  video { position:absolute; inset:0; width:100% !important; height:100% !important;
    margin:0 !important; transform:none !important; object-fit:cover !important; }

  .captions { position:absolute; bottom:6%; left:4%; right:4%; text-align:center; z-index:3;
    pointer-events:none; white-space:pre-line; font-weight:600; transition:bottom .15s;
    --size:5.5vmin; font-size:clamp(12px, var(--size), 56px); line-height:1.4; }
  .captions[data-size=s] { --size:4vmin; }
  .captions[data-size=l] { --size:7.5vmin; }
  .captions span { padding:1px 6px; box-decoration-break:clone; -webkit-box-decoration-break:clone;
    text-shadow:0 0 3px #000, 0 1px 3px #000; }
  .captions[data-background=true] span { background:rgba(0,0,0,.75); text-shadow:none; }
  body.active .captions { bottom:68px; }

  .overlay { position:absolute; inset:0; z-index:2; opacity:0; pointer-events:none;
    background:rgba(0,0,0,.45); transition:opacity .15s; }
  body.active .overlay, .overlay:has(:focus-visible) { opacity:1; pointer-events:auto; }
  body:not(.active) { cursor:none; }

  button { display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px;
    padding:0; border:0; border-radius:50%; background:transparent; color:inherit; font:inherit; cursor:pointer; }
  button:hover { background:rgba(255,255,255,.18); }
  button:focus-visible, input:focus-visible { outline:2px solid #8ab4f8; outline-offset:1px; }
  button[aria-pressed=true] { box-shadow:inset 0 -2px 0 #fff; border-radius:4px; }
  svg { width:22px; height:22px; fill:currentColor; }

  .center { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
    display:flex; align-items:center; gap:clamp(8px, 6vw, 40px); }
  .center button { width:40px; height:40px; }
  .center .primary { width:56px; height:56px; }
  .center svg { width:28px; height:28px; }
  .center .primary svg { width:40px; height:40px; }

  .bar { position:absolute; left:8px; right:8px; bottom:4px; }
  .row { display:flex; align-items:center; gap:2px; }
  .time { font-variant-numeric:tabular-nums; margin-left:4px; white-space:nowrap; }
  .spacer { flex:1; }
  input[type=range] { accent-color:#fff; margin:0; cursor:pointer; height:14px; }
  .seek { display:block; width:100%; }
  .volume { width:64px; }

  .menu { position:absolute; right:8px; bottom:56px; z-index:3; display:flex; gap:4px; padding:6px;
    background:rgba(32,33,36,.95); border-radius:8px; }
  .menu button { width:auto; min-width:32px; padding:0 8px; border-radius:4px; }

  .chip { position:absolute; right:10px; top:10px; z-index:3; width:auto; height:auto; padding:6px 12px;
    border:1px solid #fff9; border-radius:4px; background:rgba(0,0,0,.7); }

  @media (max-width:420px) { .volume, .time { display:none; } }
  /* No room between the buttons and the bar: subtitles go to the top instead. */
  @media (max-height:250px) { body.active .captions { top:6px; bottom:auto; }
    body.active:has(.chip:not([hidden])) .captions { right:100px; } }
  @media (max-height:170px) { .center { top:55%; gap:8px; } .center .primary { width:40px; height:40px; }
    .seek { display:none; } }
`;
