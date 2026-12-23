export const CSS = `
.pr-app { position: absolute; inset: 0; overflow: hidden; font-family: Mitr, Kanit, sans-serif; color: #fff; user-select: none; -webkit-user-select: none; background: #0f2a43; }
.pr-intro { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; font-size: 19px; line-height: 1.6; white-space: pre-line; background: radial-gradient(circle at 50% 35%, #0284c7, #0f2a43 70%); }
.pr-intro-icon { font-size: 84px; animation: pr-bob 1.6s ease-in-out infinite; }
.pr-root { position: absolute; inset: 0; display: flex; flex-direction: column; max-width: 600px; margin: 0 auto; background: radial-gradient(circle at 50% 40%, #1d4e76, #0f2a43 75%); }
.pr-head { display: flex; align-items: center; gap: 6px; padding: 6px 8px; font-size: 15px; font-weight: 600; background: rgba(0,0,0,.28); }
.pr-name { flex: 1; min-width: 0; display: flex; gap: 4px; color: var(--c); }
.pr-name span { color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pr-chip { padding: 2px 9px; border-radius: 10px; background: rgba(0,0,0,.35); white-space: nowrap; font-variant-numeric: tabular-nums; }
.pr-chip.pts { color: #fde047; animation: pr-pop .3s cubic-bezier(.3,1.8,.5,1); }
.pr-chip.wait { background: #0369a1; } .pr-chip.wait.soon { background: #dc2626; animation: pr-pulse .25s ease-in-out infinite alternate; }
.pr-rush { font: inherit; color: #fff; border: 0; border-radius: 14px; padding: 0 12px; min-height: 44px; white-space: nowrap; touch-action: none; background: #475569; opacity: .55; }
.pr-rush.live { opacity: 1; cursor: pointer; background: linear-gradient(#38bdf8, #0369a1); box-shadow: 0 0 16px #38bdf8; animation: pr-pulse .5s ease-in-out infinite alternate; }
.compact .pr-head { padding: 2px 4px 2px 6px; } .compact .pr-rush { min-height: 40px; padding: 0 9px; } .compact .pr-stage { padding: 2px; }

.pr-stage { position: relative; flex: 1; min-height: 0; padding: 4px; }
.pr-stage.small.s1 { animation: pr-shake .3s linear; } .pr-stage.small.s2 { animation: pr-shake2 .3s linear; }
.pr-stage.big.s1 { animation: pr-shake .6s linear; } .pr-stage.big.s2 { animation: pr-shake2 .6s linear; }
.pr-svg { display: block; width: 100%; height: 100%; touch-action: none; overflow: visible; }
.pr-wall { fill: #0b1f33; stroke: #38658b; stroke-width: 4; }

.pr-tile { cursor: pointer; animation: pr-drop .45s cubic-bezier(.3,1.5,.5,1) both; transform-box: fill-box; transform-origin: center; }
.pr-tile.rock, .pr-tile.cross, .pr-tile.stuck, .pr-tile.wet { cursor: default; }
.pr-tile > * { transition: opacity .25s; }
.pr-bg { fill: #1b3f60; stroke: #2b5a83; stroke-width: 2; transition: fill .2s; }
.pr-tile.lit .pr-bg { fill: #2a6b6a; stroke: #5eead4; }
.pr-tile.wet .pr-bg { fill: #134a77; }
.pr-turn { transform-origin: 50px 50px; transition: transform .16s cubic-bezier(.3,1.5,.5,1); }
.pr-turn path { fill: none; }
.pr-out { stroke: #14202e; stroke-width: 46; }
.pr-metal { stroke: #a9bccd; stroke-width: 38; }
.pr-glass { stroke: #e6f1fa; stroke-width: 22; }
.pr-collar { fill: #7e95aa; stroke: #14202e; stroke-width: 4; }
.pr-tile.lit .pr-metal { stroke: #6ee7d0; }
.pr-tile.stuck .pr-metal { stroke: #b4622d; stroke-dasharray: 9 3; } .pr-tile.stuck .pr-collar { fill: #8a4218; } .pr-tile.stuck .pr-glass { stroke: #f0cfae; }
.pr-tile.stuck .pr-bg { fill: #3f2c25; stroke: #8a4218; }
.pr-tile.stuck.lit .pr-bg { stroke: #5eead4; }
.pr-bolt circle { fill: #8a4218; stroke: #14202e; stroke-width: 3; } .pr-bolt path { stroke: #ffd9b8; stroke-width: 4; }
.pr-rock { fill: #64748b; stroke: #14202e; stroke-width: 5; stroke-linejoin: round; } .pr-rock-hi { fill: none; stroke: #a8b5c6; stroke-width: 5; stroke-linecap: round; }
.pr-star { font-size: 40px; pointer-events: none; animation: pr-twinkle 1.2s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: center; }

.pr-water { pointer-events: none; }
.pr-water path { fill: none; }
.pr-w1 { stroke: #0ea5e9; stroke-width: 24; stroke-dasharray: 1 1; }
.pr-w2 { stroke: #bae6fd; stroke-width: 7; stroke-dasharray: 14 26; stroke-linecap: round; animation: pr-flow .7s linear infinite; }
.surge .pr-w2, .rushing .pr-w2 { animation-duration: .2s; }
.surge .pr-w1 { stroke: #22d3ee; } .rushing .pr-w1 { stroke: #38bdf8; }

.dark .pr-tile > * { opacity: .04; }
.dark .pr-tile > .pr-bg { opacity: .3; }
.dark .pr-w1 { filter: drop-shadow(0 0 14px #38bdf8); }
.dark.pr-root { background: #02060b; }

.pr-brass { fill: #f2b632; stroke: #14202e; stroke-width: 5; stroke-linejoin: round; }
.pr-red { fill: #e5383b; stroke: #14202e; stroke-width: 4; }
.pr-wheel { transform-box: fill-box; transform-origin: center; }
.pr-tap.soon { animation: pr-rattle .12s linear infinite; }
.pr-tap.on .pr-wheel { animation: pr-wheel .6s linear 3; }
.pr-count rect { fill: #0b1f33; stroke: #38bdf8; stroke-width: 4; } .pr-count text { fill: #fff; font-size: 31px; font-weight: 700; }
.pr-count.soon rect { fill: #dc2626; stroke: #fff; }
.pr-count.soon > * { animation: pr-pulse2 .5s ease-in-out infinite alternate; }
.pr-bath { fill: #fff; stroke: #14202e; stroke-width: 5; stroke-linejoin: round; }
.pr-bath-water { fill: #38bdf8; opacity: 0; }
.pr-yellow { fill: #ffd60a; stroke: #14202e; stroke-width: 4; stroke-linejoin: round; } .pr-beak { fill: #ff6b3d; stroke: #14202e; stroke-width: 3; stroke-linejoin: round; }
.pr-duck { transform-box: fill-box; transform-origin: center; }
.pr-tub.ready .pr-duck { animation: pr-hop .5s ease-in-out infinite alternate; }
.pr-tub.ready .pr-bath { fill: #ccfbf1; }
.pr-tub.full .pr-bath-water { opacity: 1; }
.pr-tub.full .pr-bath { fill: #e0f2fe; }
.pr-tub.full .pr-duck { animation: pr-duck .8s ease-in-out infinite; }

.pr-fx, .pr-fx-ring, .pr-fx-float { pointer-events: none; }
.pr-fx circle { fill: #7dd3fc; animation: pr-fly .55s ease-out both; }
.pr-fx.spray circle { animation-duration: .75s; } .pr-fx.star circle { fill: #fde047; animation-duration: .7s; }
.pr-fx.dust circle { fill: #b9a58f; opacity: .7; } .pr-fx.splash circle { animation: pr-fall 1.1s ease-out both; } .pr-fx.confetti circle { animation: pr-fall 1.5s ease-out both; }
.pr-fx-ring { fill: none; stroke: #fff; stroke-width: 6; transform-box: fill-box; transform-origin: center; animation: pr-ring .42s ease-out both; }
.pr-fx-float { fill: #fde047; stroke: #14202e; stroke-width: 7; paint-order: stroke; font-size: 40px; font-weight: 700; animation: pr-float 1s ease-out both; }

.pr-warn { position: absolute; left: 50%; top: 38%; translate: -50% 0; padding: 6px 18px; border-radius: 16px; font-size: 22px; font-weight: 700; white-space: nowrap; pointer-events: none; background: #dc2626; border: 3px solid #fff; animation: pr-pulse .22s ease-in-out infinite alternate; }
.pr-streaks { position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(100deg, transparent 0 34px, rgba(125,211,252,.18) 34px 40px); background-size: 200% 100%; animation: pr-streak .4s linear infinite; }
.pr-end { position: absolute; left: 50%; top: 50%; translate: -50% -50%; min-width: 220px; padding: 12px 20px; border-radius: 22px; text-align: center; white-space: nowrap; pointer-events: none; color: #14202e; border: 4px solid #14202e; animation: pr-slam .45s cubic-bezier(.3,1.5,.5,1) .35s both; }
.pr-end.drain { background: linear-gradient(#a7f3d0, #38bdf8); } .pr-end.leak { background: linear-gradient(#fecaca, #fca5a5); }
.pr-end-title { font-size: 25px; font-weight: 700; } .pr-end-pts { font-size: 42px; line-height: 1.1; font-weight: 700; animation: pr-pop .5s cubic-bezier(.3,1.8,.5,1) .7s both; } .pr-end-sub { font-size: 15px; }
.pr-first { display: inline-block; margin-top: 4px; padding: 2px 14px; border-radius: 12px; font-weight: 700; background: #fde047; animation: pr-pop .5s cubic-bezier(.3,1.8,.5,1) both; }

@keyframes pr-bob { 50% { transform: translateY(-12px) rotate(-5deg); } }
@keyframes pr-pop { from { transform: scale(.4); } }
@keyframes pr-pulse { to { transform: scale(1.06); } }
@keyframes pr-pulse2 { to { opacity: .55; } }
@keyframes pr-drop { from { transform: translateY(-60px) scale(.3); opacity: 0; } }
@keyframes pr-twinkle { to { transform: scale(1.18) rotate(14deg); } }
@keyframes pr-flow { to { stroke-dashoffset: -40; } }
@keyframes pr-rattle { 50% { rotate: 3deg; } }
@keyframes pr-wheel { to { transform: scaleX(-1); } }
@keyframes pr-hop { to { transform: translateY(-9px); } }
@keyframes pr-duck { 0%,100% { transform: translateY(-14px) rotate(-6deg); } 50% { transform: translateY(-22px) rotate(6deg); } }
@keyframes pr-fly { to { transform: translate(var(--dx), var(--dy)) scale(.2); opacity: 0; } }
@keyframes pr-fall { 45% { transform: translate(calc(var(--dx) * .7), var(--dy)); opacity: 1; } to { transform: translate(var(--dx), 60px) scale(.5); opacity: 0; } }
@keyframes pr-ring { from { transform: scale(.4); } to { transform: scale(1.15); opacity: 0; } }
@keyframes pr-float { from { transform: translateY(10px); opacity: 0; } 25% { opacity: 1; } to { transform: translateY(-64px); opacity: 0; } }
@keyframes pr-streak { to { background-position: -160px 0; } }
@keyframes pr-slam { from { transform: scale(2.4) rotate(-9deg); opacity: 0; } }
@keyframes pr-shake { 15% { transform: translate(-7px, 4px); } 35% { transform: translate(7px, -4px); } 55% { transform: translate(-5px, -3px); } 75% { transform: translate(4px, 3px); } }
@keyframes pr-shake2 { 15% { transform: translate(7px, -4px); } 35% { transform: translate(-7px, 4px); } 55% { transform: translate(5px, 3px); } 75% { transform: translate(-4px, -3px); } }
`;
