export const CSS = `
.pz-app { --pz-bg: #0b1020; }
.pz-intro { background: radial-gradient(circle at 50% 32%, #6d28d9, #0b1020 72%); }
.lm-root { background: radial-gradient(circle at 50% 45%, #312e81, #0b1020 78%); }
.lm-count { display: flex; align-items: center; gap: 6px; } .lm-count svg { width: 38px; } .lm-count b { font-size: 16px; white-space: nowrap; animation: pz-pop .25s cubic-bezier(.3,1.8,.5,1); }
.pz-side .lm-count { flex-direction: column; gap: 0; } .pz-side .lm-count b { font-size: 14px; }
.lm-fire { background: linear-gradient(#f43f5e, #9f1239); border-color: #fff; } .lm-fire:not(:disabled) { animation: pz-pulse .6s ease-in-out infinite alternate; }
.lm-bench { fill: #111a33; stroke: #6366f1; stroke-width: 5; }
.lm-cell { fill: #1a2547; stroke: #2b3a6b; stroke-width: 2; }
.lm-cell.free { cursor: pointer; } .lm-cell.free:active { fill: #33467f; }
.lm-light { pointer-events: none; isolation: isolate; } .lm-light path { mix-blend-mode: screen; stroke-linecap: round; }
.lm-glow { stroke-width: 24; opacity: .33; animation: lm-hum .5s ease-in-out infinite alternate; }
.lm-core { stroke-width: 9; }
.lm-light.shot { animation: lm-shot .3s ease-out; }
.lm-pieces { pointer-events: none; }
.lm-lean { transition: transform .18s cubic-bezier(.3,1.7,.5,1); }
.lm-in { animation: lm-in .4s cubic-bezier(.3,1.5,.5,1) both; }
.lm-put { animation: lm-in .2s cubic-bezier(.3,1.8,.5,1); }
.lm-shaky { animation: lm-shaky .12s linear infinite; }
.lm-ghost { animation: lm-ghost .5s ease-in-out infinite alternate; }
.lm-target.good { animation: lm-good .5s ease-in-out infinite alternate; filter: drop-shadow(0 0 12px #fde047); }
.lm-moth { font-size: 66px; animation: lm-moth .35s ease-in-out infinite alternate; }
.lm-note { position: absolute; left: 50%; top: 6px; translate: -50% 0; padding: 2px 14px; border-radius: 12px; font-size: 16px; font-weight: 700; white-space: nowrap; pointer-events: none; background: #dc2626; border: 2px solid #fff; animation: pz-pulse .2s ease-in-out infinite alternate; }
.lm-root.firing { background: radial-gradient(circle at 50% 45%, #4c1d95, #05070f 78%); }
@keyframes lm-hum { to { opacity: .55; } }
@keyframes lm-shot { from { opacity: 0; filter: brightness(4); } }
@keyframes lm-in { from { transform: scale(0); } }
@keyframes lm-shaky { from { transform: rotate(-7deg); } to { transform: rotate(7deg); } }
@keyframes lm-ghost { to { opacity: .35; } }
@keyframes lm-good { to { transform: scale(1.1); } }
@keyframes lm-moth { from { transform: translateY(5px) scaleX(1); } to { transform: translateY(-7px) scaleX(.55); } }
`;
