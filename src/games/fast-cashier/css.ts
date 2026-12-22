export const CSS = `
.fc-app { position: absolute; inset: 0; overflow: hidden; font-family: Mitr, Kanit, sans-serif; color: #fff; user-select: none; -webkit-user-select: none; background: #14532d; }
.fc-app button { font-family: inherit; color: inherit; cursor: pointer; touch-action: none; padding: 0; border: 0; background: none; }
.fc-intro { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; font-size: 20px; line-height: 1.5; background: radial-gradient(circle at 50% 35%, #16a34a, #14532d 70%); }
.fc-intro-icon { font-size: 84px; animation: fc-bob 1.6s ease-in-out infinite; }
.fc-root { position: absolute; inset: 0; container-type: size; }
.fc-till { position: absolute; inset: 0; display: flex; flex-direction: column; max-width: 560px; margin: 0 auto; background: #bbf7d0; color: #231942; }
.fc-till.hot { box-shadow: inset 0 0 0 4px #fb923c; }
.fc-till.hot .fc-scene { animation: fc-hot .7s ease-in-out infinite alternate; }

.fc-head { display: flex; align-items: center; gap: 6px; padding: 5px 8px; background: #15803d; color: #fff; font-size: 15px; font-weight: 600; min-height: 26px; }
.fc-name { flex: 1; min-width: 0; display: flex; gap: 4px; align-items: center; }
.fc-name span { color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fc-chip { padding: 1px 10px; border-radius: 10px; background: rgba(0,0,0,.3); font-variant-numeric: tabular-nums; white-space: nowrap; }
.fc-chip.score { color: #fde047; animation: fc-pop .35s cubic-bezier(.3,1.8,.5,1); }
.fc-chip.hurry { background: #dc2626; animation: fc-pulse .5s ease-in-out infinite alternate; }
.fc-combo { padding: 1px 8px; border-radius: 10px; white-space: nowrap; background: linear-gradient(#fb923c,#dc2626); animation: fc-pop .4s cubic-bezier(.3,1.8,.5,1), fc-flame .5s ease-in-out .4s infinite alternate; }

.fc-scene { position: relative; flex: 1; min-height: 0; overflow: hidden; background: linear-gradient(#fef9c3, #fde68a); }
.fc-shelves { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: space-evenly; opacity: .4; font-size: 26px; line-height: 1.05; white-space: nowrap; letter-spacing: 6px; }
.fc-shelves div { border-bottom: 5px solid #b45309; }
.fc-wait { position: absolute; bottom: 0; width: 27%; height: 58%; filter: brightness(.72) saturate(.7); transition: left .5s; }
.fc-wait.w1 { left: 36%; } .fc-wait.w2 { left: 56%; height: 48%; }
.fc-cust { position: absolute; left: 1%; bottom: 0; width: 44%; height: min(92%, 230px); animation: fc-in .4s cubic-bezier(.3,1.4,.5,1) both; }
.fc-cust > svg { animation: fc-breathe 2s ease-in-out infinite; transform-origin: 50% 100%; }
.fc-cust.cross > svg { animation: fc-tremble .12s linear infinite; }
.fc-cust.happy { animation: fc-happy .9s ease-in both; }
.fc-cust.angry { animation: fc-angry .9s ease-in both; }
.fc-cust.caught { animation: fc-flee .8s ease-in .15s both; }
.fc-eye { animation: fc-blink 3.4s infinite; transform-box: fill-box; transform-origin: center; }
.fc-anger { position: absolute; right: 8%; top: 4%; font-size: 30px; animation: fc-pulse .35s ease-in-out infinite alternate; }

.fc-bill { position: absolute; right: 8px; top: 50%; translate: 0 -50%; width: 50%; box-sizing: border-box; padding: 8px 12px; border-radius: 16px; background: #fff; border: 3px solid #231942; animation: fc-pop .35s cubic-bezier(.3,1.6,.5,1) .12s both; }
.fc-bill.jump { animation: fc-jump .5s ease-out; }
.fc-line { font-size: 14px; color: #5b4f7a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fc-items { font-size: 23px; line-height: 1.35; white-space: nowrap; }
.fc-items .new { display: inline-block; animation: fc-drop .5s cubic-bezier(.3,1.6,.5,1); }
.fc-sum { display: flex; justify-content: space-between; align-items: baseline; font-size: 15px; line-height: 1.2; }
.fc-sum b { font-size: 27px; font-variant-numeric: tabular-nums; }
.fc-sum b.flip { color: #dc2626; animation: fc-flip .5s ease-out; }
.fc-sum.paid b { color: #15803d; }
.fc-paid { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 4px; }

.fc-note { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; border-radius: 5px; color: #fff; text-shadow: 0 1px 1px rgba(0,0,0,.45); font-variant-numeric: tabular-nums;
  background: linear-gradient(115deg, transparent 40%, rgba(255,255,255,.35) 50%, transparent 60%), var(--n); border: 2px solid rgba(0,0,0,.35); box-shadow: inset 0 0 0 2px rgba(255,255,255,.4); }
.fc-note.paid { gap: 6px; padding: 3px 8px; line-height: 1; }
.fc-note.paid i { font-style: normal; font-size: 24px; background: rgba(255,255,255,.45); border-radius: 50%; padding: 2px; }
.fc-note.paid span { display: flex; flex-direction: column; align-items: center; }
.fc-note.paid b { font-size: 17px; } .fc-note.paid small { font-size: 12px; }
/* A stack of notes: the top one (the only one that can be fake) in full, the rest peeking out. */
.fc-note.paid { position: relative; width: 88px; flex: none; }
.fc-paid .fc-note:nth-child(1) { z-index: 5; } .fc-paid .fc-note:nth-child(2) { z-index: 4; } .fc-paid .fc-note:nth-child(3) { z-index: 3; } .fc-paid .fc-note:nth-child(4) { z-index: 2; }
.fc-paid .fc-note + .fc-note { margin-left: -80px; }
.fc-paid .fc-note + .fc-note > * { visibility: hidden; }
.fc-note.tray { width: 44px; height: 26px; font-size: 14px; }
.fc-note.till { width: 100%; height: 100%; font-size: 20px; }
.fc-coin { display: inline-grid; place-items: center; box-sizing: border-box; border-radius: 50%; color: #3f3115; font-weight: 700; border: 2px solid rgba(0,0,0,.4); box-shadow: inset 0 0 0 3px rgba(255,255,255,.35), 0 2px 0 rgba(0,0,0,.35); }
.fc-coin.c10 { background: radial-gradient(circle, #f2c14e 0 52%, #d6dae0 54%); }
.fc-coin.c5 { background: radial-gradient(circle at 35% 30%, #fff, #c3c9d2 65%); }
.fc-coin.c2 { background: radial-gradient(circle at 35% 30%, #fff3c4, #e0a93b 65%); }
.fc-coin.c1 { background: radial-gradient(circle at 35% 30%, #fff, #aab2bd 65%); }
.fc-coin.paid { width: 28px; height: 28px; font-size: 14px; }
.fc-coin.tray { width: 28px; height: 28px; font-size: 13px; }
.fc-coin.till { height: 100%; aspect-ratio: 1; font-size: 19px; }

.fc-patience { height: 10px; background: #44403c; border-block: 2px solid #231942; }
.fc-patience div { height: 100%; transform-origin: 0 50%; }

.fc-counter { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; padding: 8px; background: linear-gradient(#b45309, #7c2d12); }
.fc-tray { background: #fef3c7; border: 3px solid #231942; border-radius: 12px; padding: 4px 8px 6px; min-width: 0; }
.fc-tray-head { display: flex; align-items: center; gap: 8px; font-size: 14px; }
.fc-tray-head > span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fc-tray-head b { font-size: 19px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fc-app .fc-clear { font-size: 13px; padding: 2px 10px; border-radius: 8px; background: #fecaca; color: #7f1d1d; }
.fc-pieces { display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; gap: 4px; min-height: 60px; }
.fc-pieces em { font-style: normal; font-size: 14px; color: #92713a; }
.fc-pieces.tight .fc-piece { margin-right: -9px; }
.fc-app .fc-piece { line-height: 0; animation: fc-toss .28s cubic-bezier(.3,1.5,.5,1) both; }
.fc-piece .fc-note, .fc-piece .fc-coin { line-height: 1; }
.fc-actions { display: flex; gap: 8px; }
.fc-app .fc-give, .fc-app .fc-reject { flex: 1.6; height: 46px; border-radius: 14px; border: 3px solid #231942; background: #22c55e; color: #fff; font-size: 20px; font-weight: 600; box-shadow: 0 3px 0 #231942; text-shadow: 0 1px 1px rgba(0,0,0,.4); }
.fc-app .fc-reject { flex: 1; background: #ef4444; font-size: 16px; }
.fc-app .fc-give:disabled { background: #6b7280; color: #e5e7eb; }
.fc-app .fc-give:active, .fc-app .fc-reject:active { transform: translateY(3px); box-shadow: none; }
.fc-give.live { animation: fc-glow .8s ease-in-out infinite alternate; }
.fc-drawer { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; padding: 6px; border-radius: 12px; background: #292524; border: 3px solid #231942; }
.fc-drawer.kick { animation: fc-kick .4s ease-out; }
.fc-app .fc-slot { position: relative; height: 50px; border-radius: 8px; background: #44403c; display: grid; place-items: center; padding: 3px; box-sizing: border-box; }
.fc-slot:active:not(.none) { transform: scale(.92); }
.fc-slot.none .fc-note, .fc-slot.none .fc-coin { opacity: .15; }
.fc-none { position: absolute; font-size: 15px; font-weight: 600; color: #fca5a5; border: 2px solid; border-radius: 6px; padding: 0 5px; rotate: -10deg; background: #292524; }

.fc-app .fc-cat { position: absolute; bottom: 8px; z-index: 4; width: 116px; height: 116px; display: grid; place-items: center; animation: fc-cat 4.4s linear both; }
.fc-cat span { font-size: 92px; line-height: 1; animation: fc-walk .3s ease-in-out infinite alternate; }
.fc-cat small { position: absolute; top: -12px; font-size: 13px; padding: 1px 8px; border-radius: 8px; background: #fff; color: #231942; border: 2px solid; white-space: nowrap; }
.fc-cat.shoo span { animation: fc-shoo .4s ease-in both; }

.fc-float { position: absolute; left: 50%; top: 34%; z-index: 6; translate: -50% 0; font-size: 34px; font-weight: 800; white-space: nowrap; pointer-events: none; -webkit-text-stroke: 5px #231942; paint-order: stroke fill; animation: fc-float 1.1s ease-out both; }
.fc-stamp { position: absolute; left: 50%; top: 26%; z-index: 5; translate: -50% 0; font-size: 40px; font-weight: 800; color: #dc2626; border: 6px solid; border-radius: 12px; padding: 2px 16px; background: rgba(255,255,255,.88); white-space: nowrap; pointer-events: none; animation: fc-stamp 1.1s cubic-bezier(.2,1.6,.4,1) both; }
.fc-flash { position: absolute; inset: 0; z-index: 5; background: rgba(220,38,38,.35); pointer-events: none; animation: fc-fade .5s ease-out both; }
.fc-burst { position: absolute; left: 50%; top: 40%; z-index: 5; pointer-events: none; }
.fc-burst i { position: absolute; width: 10px; height: 10px; margin: -5px; animation: fc-fly 1s cubic-bezier(.2,.8,.3,1) both; }
.fc-burst.coins i { width: 16px; height: 16px; margin: -8px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff3c4, #eab308 65%); border: 1px solid #854d0e; }
.fc-burst.smoke i { width: 34px; height: 34px; margin: -17px; border-radius: 50%; background: rgba(87,83,78,.6); }

.fc-shutter { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; font-size: 48px; font-weight: 800; color: #fff; pointer-events: none; -webkit-text-stroke: 6px #231942; paint-order: stroke fill;
  background: repeating-linear-gradient(#94a3b8 0 14px, #64748b 14px 18px); border-bottom: 8px solid #231942; box-sizing: border-box; animation: fc-open .7s ease-in both; }
.fc-shutter.down { animation: fc-close .55s cubic-bezier(.5,0,.8,1) both; }
.fc-shutter.down span { rotate: -8deg; animation: fc-pop .4s cubic-bezier(.3,1.8,.5,1) .5s both; }

.fc-done { position: absolute; inset: 0; display: grid; place-items: center; overflow: hidden; background: radial-gradient(circle at 50% 40%, #22c55e, #14532d 75%); }
.fc-receipt { position: relative; width: min(80%, 290px); box-sizing: border-box; padding: 16px 20px 20px; background: #fffdf5; color: #231942; font-size: 17px; text-align: center; animation: fc-print 1.1s steps(12) backwards;
  clip-path: polygon(0 0,100% 0,100% calc(100% - 8px),95% 100%,90% calc(100% - 8px),85% 100%,80% calc(100% - 8px),75% 100%,70% calc(100% - 8px),65% 100%,60% calc(100% - 8px),55% 100%,50% calc(100% - 8px),45% 100%,40% calc(100% - 8px),35% 100%,30% calc(100% - 8px),25% 100%,20% calc(100% - 8px),15% 100%,10% calc(100% - 8px),5% 100%,0 calc(100% - 8px)); }
.fc-receipt hr { border: 0; border-top: 2px dashed #a8a29e; margin: 8px 0; }
.fc-r-title { font-size: 22px; font-weight: 700; }
.fc-r-row, .fc-r-total { display: flex; justify-content: space-between; animation: fc-rise .3s ease-out both; }
.fc-r-total { align-items: baseline; font-size: 19px; } .fc-r-total b { font-size: 34px; color: #15803d; line-height: 1.1; }
.fc-r-thanks { font-size: 13px; color: #6b6478; margin-top: 4px; }
.fc-r-badge { font-size: 22px; font-weight: 800; color: #b45309; animation: fc-stamp-in .5s cubic-bezier(.2,1.6,.4,1) 1.8s both; }

/* Half a phone each: the counter becomes one row of money, with the tray beside the button. */
@container (max-height: 440px) {
  .fc-head { padding: 2px 8px; font-size: 13px; min-height: 20px; }
  .fc-wait { display: none; }
  .fc-cust { width: 32%; }
  .fc-bill { width: 66%; padding: 4px 10px; display: grid; grid-template-columns: auto auto; column-gap: 12px; align-items: center; }
  .fc-line { grid-column: 1; font-size: 12px; } .fc-items { grid-column: 2; font-size: 17px; text-align: right; white-space: nowrap; }
  .fc-sum { justify-content: flex-start; gap: 6px; font-size: 12px; } .fc-sum b { font-size: 22px; }
  .fc-paid { grid-column: 1 / -1; margin-top: 2px; flex-wrap: nowrap; }
  .fc-paid .fc-coin + .fc-coin { margin-left: -14px; } .fc-paid .fc-coin { flex: none; }
  .fc-note.paid { padding: 1px 6px; } .fc-note.paid i { font-size: 17px; padding: 1px; } .fc-note.paid b { font-size: 14px; }
  .fc-note.paid span { flex-direction: row; gap: 3px; align-items: baseline; }
  .fc-coin.paid { width: 24px; height: 24px; font-size: 12px; }
  .fc-patience { height: 7px; }
  .fc-counter { grid-template-columns: minmax(0, 1fr) auto; gap: 5px; padding: 5px; }
  .fc-tray { padding: 1px 6px 3px; }
  .fc-tray-head { font-size: 12px; } .fc-tray-head b { font-size: 15px; }
  .fc-pieces { min-height: 44px; gap: 2px; } .fc-pieces em { font-size: 12px; }
  .fc-note.tray { width: 34px; height: 21px; font-size: 12px; } .fc-coin.tray { width: 21px; height: 21px; font-size: 11px; }
  .fc-actions { flex-direction: column; gap: 4px; width: 104px; }
  .fc-app .fc-give, .fc-app .fc-reject { height: auto; min-height: 28px; font-size: 16px; } .fc-app .fc-reject { font-size: 13px; }
  .fc-drawer { grid-column: 1 / -1; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 3px; padding: 3px; }
  .fc-app .fc-slot { height: 42px; padding: 2px; } .fc-note.till { font-size: 15px; } .fc-coin.till { height: auto; width: 100%; max-width: 38px; font-size: 15px; }
  .fc-app .fc-cat { width: 84px; height: 84px; } .fc-cat span { font-size: 64px; }
  .fc-receipt { padding: 8px 18px 14px; font-size: 14px; } .fc-receipt hr { margin: 4px 0; } .fc-r-title { font-size: 17px; } .fc-r-total b { font-size: 26px; } .fc-r-thanks { display: none; }
  .fc-float { font-size: 27px; } .fc-stamp { font-size: 30px; }
}
@container (min-height: 640px) {
  .fc-app .fc-slot { height: 58px; } .fc-app .fc-give, .fc-app .fc-reject { height: 52px; }
}

.fc-shake { animation: fc-shake .4s linear; }
.fc-shake2 { animation: fc-shake2 .4s linear; }
@keyframes fc-bob { 50% { transform: translateY(-10px) rotate(4deg) } }
@keyframes fc-pop { from { transform: scale(.3); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes fc-pulse { to { transform: scale(1.12) } }
@keyframes fc-flame { to { filter: brightness(1.3) drop-shadow(0 0 6px #fb923c) } }
@keyframes fc-hot { from { box-shadow: inset 0 0 20px rgba(249,115,22,.5) } to { box-shadow: inset 0 0 60px rgba(249,115,22,.9) } }
@keyframes fc-in { from { transform: translateX(150%) } to { transform: none } }
@keyframes fc-breathe { 50% { transform: scaleY(1.02) } }
@keyframes fc-tremble { 0% { transform: translateX(-1.5px) } 50% { transform: translateX(1.5px) } }
@keyframes fc-blink { 0%, 94%, 100% { transform: scaleY(1) } 97% { transform: scaleY(.1) } }
@keyframes fc-happy { 0% { transform: none } 20% { transform: translateY(-22px) } 40% { transform: none } 55% { transform: translate(-20%,-14px) } 100% { transform: translateX(-140%) } }
@keyframes fc-angry { 0% { transform: none } 15% { transform: scale(1.12) } 30% { transform: rotate(-4deg) } 45% { transform: rotate(4deg) } 100% { transform: translateX(-140%) rotate(-6deg) } }
@keyframes fc-flee { 0% { transform: none } 25% { transform: translateY(-30px) scale(1.05) } 100% { transform: translateX(-150%) skewX(18deg) } }
@keyframes fc-jump { 30% { transform: translateY(-12px) rotate(2deg) } 60% { transform: rotate(-2deg) } }
@keyframes fc-drop { from { transform: translateY(-60px) rotate(90deg); opacity: 0 } }
@keyframes fc-flip { 0% { transform: rotateX(90deg) scale(1.6) } 60% { transform: rotateX(-20deg) scale(1.3) } }
@keyframes fc-toss { from { transform: translateY(70px) rotate(-50deg) scale(1.4); opacity: .3 } }
@keyframes fc-glow { to { box-shadow: 0 3px 0 #231942, 0 0 16px 3px #86efac } }
@keyframes fc-kick { 25% { transform: translateY(9px) } 60% { transform: translateY(-3px) } }
@keyframes fc-cat { 0% { left: 100% } 40% { left: 45% } 52% { left: 40% } 100% { left: -35% } }
@keyframes fc-walk { from { transform: translateY(0) rotate(-2deg) } to { transform: translateY(-5px) rotate(2deg) } }
@keyframes fc-shoo { to { transform: translate(60px,-160px) rotate(200deg); opacity: 0 } }
@keyframes fc-float { 0% { transform: translateY(20px) scale(.5); opacity: 0 } 20% { transform: scale(1.15); opacity: 1 } 70% { opacity: 1 } 100% { transform: translateY(-70px); opacity: 0 } }
@keyframes fc-stamp { 0% { transform: scale(3) rotate(-30deg); opacity: 0 } 25% { transform: rotate(-12deg); opacity: 1 } 80% { transform: rotate(-12deg); opacity: 1 } 100% { transform: rotate(-12deg); opacity: 0 } }
@keyframes fc-stamp-in { from { transform: scale(3) rotate(-20deg); opacity: 0 } }
@keyframes fc-fade { from { opacity: 1 } to { opacity: 0 } }
@keyframes fc-fly { 0% { transform: none; opacity: 1 } 60% { transform: translate(var(--dx), var(--dy)) rotate(200deg); opacity: 1 } 100% { transform: translate(var(--dx), calc(var(--dy) + 90px)) rotate(400deg); opacity: 0 } }
@keyframes fc-open { 0%, 25% { transform: none } 100% { transform: translateY(-101%) } }
@keyframes fc-close { 0% { transform: translateY(-101%) } 80% { transform: none } 90% { transform: translateY(-3%) } 100% { transform: none } }
@keyframes fc-print { from { clip-path: inset(0 0 100% 0); transform: translateY(-20px) } to { clip-path: inset(0) } }
@keyframes fc-rise { from { transform: translateY(10px); opacity: 0 } }
@keyframes fc-shake { 20% { transform: translateX(-9px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(3px) } }
@keyframes fc-shake2 { 20% { transform: translateX(-9px) } 40% { transform: translateX(8px) } 60% { transform: translateX(-5px) } 80% { transform: translateX(3px) } }
`;
