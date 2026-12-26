// Laid out like Chrome's own PiP window: clean video, controls on hover.
export const styles = `
  html, body { margin:0; width:100%; height:100%; background:#000; overflow:hidden; }
  body { color:#fff; font:13px/1.3 system-ui, sans-serif; user-select:none; }
  [hidden] { display:none !important; }
  body:not(.active) { cursor:none; }
  /* cover: no black bars while the frame is dragged; the window then takes the
     video's shape, which brings the cropped edges back. */
  /* !important throughout: players keep writing inline styles on their video. */
  video { position:absolute !important; inset:0 !important; width:100% !important; height:100% !important;
    margin:0 !important; transform:none !important; object-fit:cover !important; }

  .captions { position:absolute; bottom:6%; left:4%; right:4%; text-align:center; z-index:3;
    pointer-events:none; white-space:pre-line; font-weight:600; transition:bottom .15s;
    --size:5.5vmin; font-size:clamp(12px, var(--size), 56px); line-height:1.4; }
  .captions[data-size=s] { --size:4vmin; }
  .captions[data-size=l] { --size:7.5vmin; }
  .captions[data-color=yellow] { color:#ffe45c; }
  .captions[data-position=top] { top:6%; bottom:auto; }
  .captions span { padding:1px 6px; border-radius:3px; background:rgba(0,0,0,var(--box, .75));
    box-decoration-break:clone; -webkit-box-decoration-break:clone;
    text-shadow:0 0 3px #000, 0 1px 3px #000; }
  body.active .captions[data-position=bottom] { bottom:64px; }

  /* A shade behind the bar only; the picture stays clear. */
  .shade { position:absolute; left:0; right:0; bottom:0; height:45%; z-index:1; opacity:0;
    pointer-events:none; background:linear-gradient(transparent, rgba(0,0,0,.8)); transition:opacity .15s; }
  body.active .shade { opacity:1; }
  .overlay { position:absolute; inset:0; z-index:2; opacity:0; pointer-events:none; transition:opacity .15s; }
  body.active .overlay, .overlay:has(:focus-visible) { opacity:1; pointer-events:auto; }

  button { display:inline-flex; align-items:center; justify-content:center; width:32px; height:32px; flex:none;
    padding:0; border:0; border-radius:50%; background:transparent; color:inherit; font:inherit; cursor:pointer; }
  button:hover { background:rgba(255,255,255,.18); }
  button:focus-visible, input:focus-visible { outline:2px solid #8ab4f8; outline-offset:1px; }
  button[aria-pressed=true] { box-shadow:inset 0 -2px 0 #fff; border-radius:4px; }
  svg { width:20px; height:20px; fill:currentColor; }

  .center { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
    display:flex; align-items:center; gap:clamp(4px, 3.5vw, 28px); }
  .center button { width:40px; height:40px; background:rgba(0,0,0,.35); }
  .center button:hover { background:rgba(0,0,0,.6); }
  .center .primary { width:56px; height:56px; }
  .center svg { width:24px; height:24px; }
  .center .primary svg { width:34px; height:34px; }

  .bar { position:absolute; left:10px; right:10px; bottom:4px; }
  .row { display:flex; align-items:center; gap:2px; }
  .time { font-variant-numeric:tabular-nums; font-size:12px; margin-left:6px; white-space:nowrap; }
  .spacer { flex:1; }

  input[type=range] { appearance:none; margin:0; padding:0; height:14px; background:transparent; cursor:pointer; }
  input[type=range]::-webkit-slider-runnable-track { height:3px; border-radius:3px;
    background:linear-gradient(to right, #fff var(--fill, 0%), rgba(255,255,255,.3) var(--fill, 0%)); }
  input[type=range]::-webkit-slider-thumb { appearance:none; width:11px; height:11px; margin-top:-4px;
    border-radius:50%; background:#fff; }
  .scrubber { position:relative; }
  .seek { display:block; width:100%; }
  .seek::-webkit-slider-thumb { opacity:0; }
  .seek:hover::-webkit-slider-runnable-track, .seek:focus-visible::-webkit-slider-runnable-track { height:5px; }
  .seek:hover::-webkit-slider-thumb, .seek:focus-visible::-webkit-slider-thumb { opacity:1; margin-top:-3px; }
  .preview { position:absolute; bottom:18px; transform:translateX(-50%); padding:2px 6px; border-radius:4px;
    background:rgba(20,20,20,.9); font-size:11px; font-variant-numeric:tabular-nums; pointer-events:none; }

  .sound { display:flex; align-items:center; }
  .volume { width:0; opacity:0; transition:width .15s, opacity .15s; }
  .sound:hover .volume, .sound:focus-within .volume { width:64px; opacity:1; margin:0 4px; }

  .row .speed { width:auto; min-width:32px; padding:0 7px; border-radius:16px; font-size:12px; font-weight:600;
    font-variant-numeric:tabular-nums; }

  .menu { position:absolute; bottom:40px; z-index:4; box-sizing:border-box; min-width:88px;
    max-width:min(220px, 80%); max-height:calc(100% - 48px); overflow-y:auto; padding:4px; border-radius:8px;
    background:rgba(23,23,23,.96); color-scheme:dark; display:flex; flex-direction:column; gap:1px; scrollbar-width:thin; }
  .menu button { display:block; width:100%; height:auto; flex:none; padding:5px 10px; border-radius:5px;
    text-align:left; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .menu button[aria-checked=true] { background:rgba(255,255,255,.16); }
  /* Stays in view under a long list of languages. */
  .menu [role=menuitem] { position:sticky; bottom:-4px; margin-top:3px; border-radius:0;
    border-top:1px solid rgba(255,255,255,.15); background:#171717; }
  .menu [role=menuitem]:hover { background:#333; }

  .flash { position:absolute; top:18%; left:50%; transform:translateX(-50%); z-index:5; padding:5px 12px;
    border-radius:999px; background:rgba(20,20,20,.85); white-space:nowrap; pointer-events:none; }
  .spinner { position:absolute; top:50%; left:50%; width:56px; height:56px; margin:-31px 0 0 -31px; z-index:2;
    box-sizing:content-box; border:3px solid rgba(255,255,255,.25); border-top-color:#fff; border-radius:50%;
    pointer-events:none; animation:spin .8s linear infinite; }
  @keyframes spin { to { transform:rotate(360deg); } }
  @media (prefers-reduced-motion:reduce) { .spinner { animation-duration:2.4s; } }

  .chip { position:absolute; right:10px; top:10px; z-index:3; width:auto; height:auto; padding:5px 12px;
    border-radius:999px; background:rgba(20,20,20,.85); }

  @media (max-width:420px) { .sound:hover .volume, .sound:focus-within .volume, .time { display:none; } }
  /* No room between the buttons and the bar: subtitles go to the top instead. */
  @media (max-height:250px) { body.active .captions[data-position=bottom] { top:6px; bottom:auto; }
    body.active:has(.chip:not([hidden])) .captions { right:100px; } }
  @media (max-height:170px) { .center { top:45%; gap:8px; } .center .primary { width:40px; height:40px; }
    .scrubber { display:none; } }
`;
