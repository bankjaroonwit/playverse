export const CSS = `
.pz-app { --pz-bg: #334155; }
.pz-intro { background: radial-gradient(circle at 50% 35%, #f472b6, #334155 70%); }
.pj-root { background: radial-gradient(circle at 50% 45%, #5b6b82, #2b3646 78%); }
.pj-root::after { content: ''; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 0 0 #ef4444; transition: box-shadow .15s; }
.pj-root.red::after { box-shadow: inset 0 0 0 8px #ef4444, inset 0 0 70px #ef4444; }
.pj-count { display: flex; flex-direction: column; align-items: center; line-height: 1.2; min-width: 62px; font-variant-numeric: tabular-nums; }
.pj-count b { font-size: 16px; animation: pz-pop .25s cubic-bezier(.3,1.8,.5,1); white-space: nowrap; } .pj-count small { font-size: 12px; opacity: .8; white-space: nowrap; }
.pz-side .pj-count b { font-size: 14px; }
.pj-count.low b { color: #fca5a5; }
.pj-kerb { fill: #f2b632; stroke: #14202e; stroke-width: 5; }
.pj-floor { fill: #3f4a5a; }
.pj-line { fill: none; stroke: #fff; stroke-width: 3; opacity: .16; }
.pj-way { fill: none; stroke: #fde047; stroke-width: 7; stroke-dasharray: 22 20; opacity: .55; animation: pj-way 1s linear infinite; }
.pj-arm { transform-origin: 2px -6px; transition: transform .35s cubic-bezier(.3,1.5,.5,1); }
.pj-gate.open .pj-arm { transform: rotate(-100deg); }
.pj-car { cursor: grab; transition: transform .17s cubic-bezier(.2,1.3,.5,1); }
.pj-car.held { cursor: grabbing; transition: none; filter: drop-shadow(0 6px 5px rgba(0,0,0,.5)) brightness(1.12); }
.pj-car.gone { transition: transform .9s cubic-bezier(.5,0,.8,.4); }
.pj-car.hinted { animation: pj-glow .4s ease-in-out infinite alternate; }
.pj-drop { transform-box: fill-box; transform-origin: center; animation: pj-drop .45s cubic-bezier(.3,1.5,.5,1) both; }
.pj-honk { transform-box: fill-box; transform-origin: center; animation: pj-honk .3s linear; }
.pj-cat { font-size: 58px; pointer-events: none; animation: pj-cat .4s cubic-bezier(.3,1.8,.5,1); transform-box: fill-box; transform-origin: center; } .pj-zzz { font-size: 30px; }
.pj-arrow { pointer-events: none; fill: none; stroke: #fde047; stroke-width: 14; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 5px #000); animation: pj-blink .4s ease-in-out infinite alternate; }
.pj-stop { position: absolute; left: 50%; top: 50%; translate: -50% -50%; padding: 4px 26px; border-radius: 20px; font-size: 44px; font-weight: 700; white-space: nowrap; pointer-events: none; background: #dc2626; border: 5px solid #fff; animation: pz-slam .25s ease-out both; }
@keyframes pj-way { to { stroke-dashoffset: -42; } }
@keyframes pj-drop { from { transform: scale(1.8); opacity: 0; } }
@keyframes pj-honk { 25% { transform: rotate(3deg) scale(1.05); } 75% { transform: rotate(-3deg) scale(1.05); } }
@keyframes pj-cat { from { transform: translateY(-90px) scale(.4); opacity: 0; } }
@keyframes pj-glow { to { filter: brightness(1.35) drop-shadow(0 0 10px #fde047); } }
@keyframes pj-blink { to { opacity: .5; } }
`;
