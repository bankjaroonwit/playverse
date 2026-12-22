export const CSS = `
.wd-app { position: absolute; inset: 0; overflow: hidden; background: #10132e; color: #fff; font-family: Mitr, Kanit, sans-serif; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.wd-app button { font-family: inherit; color: inherit; border: 0; padding: 0; background: none; cursor: pointer; touch-action: manipulation; }
.wd-root { position: absolute; inset: 0; max-width: 560px; margin: 0 auto; display: flex; flex-direction: column; gap: 6px; padding: 8px; box-sizing: border-box; background: radial-gradient(ellipse at 50% 12%, #3b3f7a, #171a3d 62%, #10132e); }
.wd-ready { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 28px; text-align: center; font-size: 20px; line-height: 1.5; }
.wd-ready div { font-size: 84px; line-height: 1.2; animation: wd-bob 1.6s ease-in-out infinite; }

.wd-head { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; min-height: 28px; }
.wd-who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wd-pill { padding: 2px 10px; border-radius: 12px; background: rgba(0,0,0,.4); white-space: nowrap; font-variant-numeric: tabular-nums; }
.wd-pill.hurry { background: #dc2626; animation: wd-pulse .5s ease-in-out infinite alternate; }
.wd-bar { height: 5px; border-radius: 3px; background: rgba(0,0,0,.4); overflow: hidden; flex: none; }
.wd-bar i { display: block; height: 100%; border-radius: 3px; background: #ffd60a; transform-origin: left; transition: transform 1s linear; }
.wd-bar.hurry i { background: #ef4444; }
.wd-crime { text-align: center; font-size: 19px; font-weight: 600; line-height: 1.35; color: #ffe066; min-height: 26px; }
.wd-crime.aim { color: #ff8fa3; animation: wd-pulse .45s ease-in-out infinite alternate; }
.wd-tags { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }
.wd-tags span { font-size: 12px; padding: 1px 8px; border-radius: 9px; background: #7c2d5b; }

.wd-grid { flex: 1 1 0; min-height: 0; display: grid; grid-template-columns: repeat(4, 1fr); grid-template-rows: repeat(3, minmax(0, 1fr)); gap: 5px; }
.wd-app .wd-cell { position: relative; min-width: 0; min-height: 0; border-radius: 10px; overflow: hidden; background: repeating-linear-gradient(#e9ecf8 0 15px, #cfd5ea 15px 17px); box-shadow: 0 3px 0 #090b1f; touch-action: none; animation: wd-in .4s cubic-bezier(.3,1.6,.5,1) both; }
.wd-cell .wd-face { position: absolute; inset: 0; width: 100%; height: 100%; transition: filter .15s, transform .15s; }
.wd-num { position: absolute; top: 2px; left: 2px; min-width: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 7px; background: #231942; color: #fff; font-size: 12px; line-height: 18px; font-weight: 600; z-index: 2; }
.wd-cell.out .wd-face { filter: grayscale(1) brightness(.55); }
.wd-cell.fuzzy .wd-face { filter: blur(7px); }
.wd-cell.fuzzy.out .wd-face { filter: blur(7px) grayscale(1) brightness(.55); }
.wd-cell.fuzzy.peek .wd-face { filter: none; }
.wd-cell.peek { z-index: 3; box-shadow: 0 0 0 3px #ffd60a, 0 0 22px #ffd60a; }
.wd-x { position: absolute; inset: 0; z-index: 1; animation: wd-stamp .28s cubic-bezier(.3,1.5,.5,1) both; }
.wd-x path { stroke: #ff2d45; stroke-width: 11; stroke-linecap: round; fill: none; filter: drop-shadow(0 2px 0 rgba(0,0,0,.5)); }
.wd-cell.peek .wd-x { opacity: .25; }
.wd-puff { position: absolute; left: 50%; top: 50%; width: 30px; height: 30px; margin: -15px; border-radius: 50%; border: 4px solid #ff8fa3; z-index: 3; pointer-events: none; animation: wd-ring .4s ease-out both; }
.wd-grid.aim .wd-cell { box-shadow: 0 0 0 2px #ff4d6d; animation: wd-jit .3s ease-in-out infinite alternate; }
.wd-grid.dark .wd-cell { background: #1c2047; }
.wd-grid.dark .wd-face { filter: brightness(0) opacity(.55); }
.wd-grid.dark .wd-num { opacity: .3; }

.wd-clues { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; flex: none; }
.wd-clue { display: flex; align-items: center; gap: 6px; min-height: 32px; padding: 2px 8px; box-sizing: border-box; border-radius: 8px; font-size: 15px; line-height: 1.2; }
.wd-clue b { flex: none; width: 19px; height: 19px; line-height: 19px; text-align: center; border-radius: 50%; background: #b45309; color: #fff; font-size: 12px; }
.wd-clue.open { background: #fff3c4; color: #3b2a10; font-weight: 600; box-shadow: 0 2px 0 #b8892b; animation: wd-note .4s cubic-bezier(.3,1.6,.5,1) both; }
.wd-clue.open span { animation: wd-type .55s steps(12) .15s both; }
.wd-clue.shut { border: 2px dashed rgba(255,255,255,.22); color: rgba(255,255,255,.35); }
.wd-clue.shut b { background: rgba(255,255,255,.12); }

.wd-acts { display: flex; gap: 8px; flex: none; }
.wd-app .wd-btn { flex: 1; min-height: 54px; border-radius: 14px; font-size: 18px; font-weight: 600; line-height: 1.2; background: #4f56b8; box-shadow: 0 4px 0 #2b307a; transition: transform .08s, box-shadow .08s; }
.wd-app .wd-btn small { display: block; font-size: 12.5px; font-weight: 500; opacity: .9; }
.wd-app .wd-btn.go { background: #e11d48; box-shadow: 0 4px 0 #86102c; }
.wd-app .wd-btn.ok { background: #16a34a; box-shadow: 0 4px 0 #0b5f2a; }
.wd-app .wd-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 #111; }
.wd-app .wd-btn:disabled { opacity: .45; cursor: default; }
.wd-float { position: absolute; left: 50%; bottom: 74px; transform: translateX(-50%); z-index: 6; font-size: 24px; font-weight: 700; color: #ff8fa3; text-shadow: 0 2px 0 #000; pointer-events: none; animation: wd-float 1s ease-out both; }

.wd-over { position: absolute; inset: 0; z-index: 10; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 18px; box-sizing: border-box; text-align: center; }
.wd-over.brief { background: rgba(10,12,34,.35); }
.wd-torch { position: absolute; inset: -20%; pointer-events: none; background: radial-gradient(circle 90px at 50% 50%, rgba(255,240,160,.55), rgba(255,240,160,.12) 60%, transparent 75%); animation: wd-torch 4.5s ease-in-out infinite; }
.wd-card { position: relative; width: min(330px, 100%); max-height: 100%; overflow: auto; padding: 16px; box-sizing: border-box; border-radius: 16px; background: #fff8e1; color: #2b2140; box-shadow: 0 10px 40px rgba(0,0,0,.6); animation: wd-drop .5s cubic-bezier(.3,1.5,.5,1) both; }
.wd-card h2 { margin: 2px 0 8px; font-size: 24px; line-height: 1.3; font-weight: 700; }
.wd-loot { font-size: 58px; line-height: 1.15; animation: wd-bob 1.4s ease-in-out infinite; }
.wd-card .wd-case { font-size: 14px; font-weight: 600; color: #b45309; }
.wd-card ol { margin: 0 0 10px; padding: 0; list-style: none; text-align: left; font-size: 14.5px; line-height: 1.4; }
.wd-card li { padding: 3px 0; }
.wd-card .wd-mod { margin: 0 0 6px; padding: 5px 8px; border-radius: 8px; background: #fbd5e5; color: #831843; font-size: 14.5px; font-weight: 600; text-align: left; }
.wd-card .wd-btn { position: sticky; bottom: 4px; width: 100%; color: #fff; margin-top: 6px; }

.wd-over.ask { background: rgba(8,9,26,.78); animation: wd-fade .2s both; }
.wd-mug { position: relative; width: min(190px, 46vw); aspect-ratio: 1 / 1.02; border-radius: 16px; overflow: hidden; background: repeating-linear-gradient(#e9ecf8 0 19px, #cfd5ea 19px 21px); box-shadow: 0 0 0 5px #231942, 0 12px 34px #000; animation: wd-drop .35s cubic-bezier(.3,1.5,.5,1) both; }
.wd-mug .wd-face { width: 100%; height: 100%; }
.wd-big { font-size: 27px; font-weight: 700; line-height: 1.25; text-shadow: 0 3px 0 #000; }
.wd-over .wd-acts { width: min(330px, 100%); }

.wd-over.drum { background: #05060f; }
.wd-over.drum .wd-mug { animation: wd-shiver .12s linear infinite alternate; }
.wd-spot { position: absolute; inset: 0; background: radial-gradient(circle 190px at 50% 50%, rgba(255,244,190,.5), transparent); animation: wd-spot .7s ease-in-out infinite alternate; }

.wd-over.done { background: rgba(8,9,26,.9); animation: wd-fade .2s both; }
.wd-over.done.right { background: radial-gradient(circle at 50% 35%, #15803d, #052e16 75%); }
.wd-over.done.wrong { background: radial-gradient(circle at 50% 35%, #9f1239, #2a0612 75%); }
.wd-over.done.shake { animation: wd-fade .2s both, wd-shake .5s ease-out; }
.wd-flash { position: absolute; inset: 0; background: #fff; pointer-events: none; animation: wd-flash .45s ease-out both; }
.wd-bars { position: absolute; inset: 0; display: flex; justify-content: space-evenly; animation: wd-bars .4s cubic-bezier(.5,0,.9,.6) .25s both; }
.wd-bars i { width: 9px; background: linear-gradient(90deg, #4b5563, #d1d5db, #4b5563); border: 1.5px solid #111827; }
.wd-ring { position: absolute; left: 50%; top: 34%; width: 90px; height: 90px; margin: -45px; border-radius: 50%; border: 8px solid #fde047; pointer-events: none; animation: wd-ring2 .8s ease-out .55s both; }
.wd-pts { font-size: 46px; font-weight: 700; line-height: 1.1; color: #fde047; text-shadow: 0 4px 0 #000; animation: wd-pop .5s cubic-bezier(.3,1.8,.5,1) .6s both; }
.wd-info { display: flex; flex-direction: column; gap: 4px; font-size: 15px; line-height: 1.35; }
.wd-info span { padding: 3px 12px; border-radius: 10px; background: rgba(0,0,0,.35); animation: wd-in .35s ease-out both; }
.wd-pair { display: flex; align-items: center; justify-content: center; gap: 14px; }
.wd-pair .wd-mug { width: min(140px, 36vw); }
.wd-pair figure { margin: 0; position: relative; }
.wd-pair figcaption { margin-top: 8px; font-size: 14px; font-weight: 600; }
.wd-say { position: absolute; top: -20px; left: 50%; transform: translateX(-50%); white-space: nowrap; z-index: 3; padding: 2px 10px; border-radius: 12px; background: #fff; color: #231942; font-weight: 700; font-size: 15px; animation: wd-talk .4s cubic-bezier(.3,1.8,.5,1) .4s both; }
.wd-laugh .wd-face { animation: wd-laugh .28s ease-in-out infinite alternate; }
.wd-run { position: absolute; bottom: 14%; left: 0; font-size: 46px; pointer-events: none; z-index: 12; animation: wd-run 2s linear .5s both; }
.wd-run span { display: inline-block; transform: scaleX(-1); }
.wd-tears { animation: wd-tear .6s ease-in infinite; }
.wd-paper { position: absolute; left: 50%; top: 34%; width: 0; height: 0; pointer-events: none; z-index: 11; }
.wd-paper i { position: absolute; width: 9px; height: 14px; border-radius: 2px; animation: wd-paper 1.9s cubic-bezier(.15,.7,.4,1) both; }

.wd-now { text-align: center; font-size: 15px; font-weight: 600; color: #ffe066; min-height: 22px; animation: wd-pop .4s cubic-bezier(.3,1.8,.5,1); }
.wd-buzzers { display: flex; gap: 7px; flex: none; }
.wd-app .wd-buzz { position: relative; flex: 1 1 0; min-width: 0; min-height: 88px; padding: 4px; border-radius: 18px; background: var(--c); color: var(--on); box-shadow: 0 6px 0 rgba(0,0,0,.45), inset 0 0 0 3px rgba(255,255,255,.35); touch-action: none; font-weight: 700; font-size: 17px; line-height: 1.25; transition: transform .07s, opacity .2s, filter .2s; }
.wd-buzz span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; font-weight: 600; }
.wd-buzz b { display: block; font-size: 24px; line-height: 1.15; } .wd-buzz em { display: block; font-style: normal; white-space: nowrap; }
.wd-buzz.ready { animation: wd-ready 1.1s ease-in-out infinite alternate; }
.wd-app .wd-buzz.mine { transform: scale(1.05); box-shadow: 0 0 0 4px #fff, 0 0 30px 8px var(--c); }
.wd-app .wd-buzz.wait { opacity: .35; }
.wd-app .wd-buzz.gone { background: #34374f; color: #9a9db5; }
.wd-buzz.gone b { visibility: hidden; }
.wd-buzz.gone::after { content: '❌'; position: absolute; inset: 0; display: grid; place-items: center; font-size: 30px; padding-bottom: 8px; animation: wd-stamp .3s both; }
.wd-wave { position: absolute; inset: 0; z-index: 5; pointer-events: none; box-shadow: inset 0 0 0 6px var(--c), inset 0 0 60px var(--c); animation: wd-fade .15s both; }
.wd-splash { position: absolute; bottom: 60px; left: var(--x); width: 80px; height: 80px; margin: -40px; border-radius: 50%; background: var(--c); z-index: 5; pointer-events: none; animation: wd-splash .55s ease-out both; }
.wd-count { display: inline-block; min-width: 30px; padding: 0 8px; border-radius: 12px; background: #fff; color: #b91c1c; animation: wd-pop .3s cubic-bezier(.3,1.8,.5,1); }
.wd-over.miss .wd-flash { background: #ff8fa3; }
.wd-over.miss { background: rgba(120,10,30,.82); animation: wd-fade .1s both, wd-shake .5s ease-out; }
.wd-board { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px; }
.wd-info .wd-board span { background: var(--c); color: var(--on); font-weight: 600; }
@keyframes wd-ready { to { filter: brightness(1.18); } }
@keyframes wd-splash { from { transform: scale(.3); opacity: .9; } to { transform: scale(12); opacity: 0; } }
@keyframes wd-bob { 50% { transform: translateY(-7px) rotate(4deg); } }
@keyframes wd-pulse { to { transform: scale(1.06); } }
@keyframes wd-in { from { opacity: 0; transform: translateY(14px) scale(.7); } }
@keyframes wd-stamp { from { opacity: 0; transform: scale(2.4) rotate(-16deg); } }
@keyframes wd-ring { from { transform: scale(.4); } to { transform: scale(3); opacity: 0; } }
@keyframes wd-ring2 { from { transform: scale(.4); } to { transform: scale(6); opacity: 0; } }
@keyframes wd-jit { from { transform: rotate(-1deg); } to { transform: rotate(1deg); } }
@keyframes wd-note { from { opacity: 0; transform: rotate(-9deg) scale(1.35); } }
@keyframes wd-type { from { clip-path: inset(-6px 100% -6px 0); } to { clip-path: inset(-6px 0 -6px 0); } }
@keyframes wd-float { from { opacity: 1; } to { opacity: 0; transform: translate(-50%, -60px); } }
@keyframes wd-torch { 0%, 100% { transform: translate(-26%, -18%); } 30% { transform: translate(24%, -8%); } 60% { transform: translate(-14%, 14%); } 80% { transform: translate(20%, 20%); } }
@keyframes wd-drop { from { opacity: 0; transform: translateY(-60px) rotate(-6deg) scale(.8); } }
@keyframes wd-fade { from { opacity: 0; } }
@keyframes wd-shiver { from { transform: translateX(-2px) rotate(-.6deg); } to { transform: translateX(2px) rotate(.6deg); } }
@keyframes wd-spot { from { transform: translateX(-26px) scale(1.12); } to { transform: translateX(26px) scale(.92); } }
@keyframes wd-shake { 0%, 100% { translate: 0; } 15% { translate: -14px 6px; } 35% { translate: 12px -5px; } 55% { translate: -8px 3px; } 75% { translate: 5px 0; } }
@keyframes wd-flash { to { opacity: 0; } }
@keyframes wd-bars { from { transform: translateY(-110%); } }
@keyframes wd-pop { from { opacity: 0; transform: scale(.2); } }
@keyframes wd-talk { from { opacity: 0; transform: translateX(-50%) scale(.2); } }
@keyframes wd-laugh { from { transform: translateY(0) rotate(-2deg); } to { transform: translateY(-6px) rotate(3deg); } }
@keyframes wd-run { from { transform: translateX(-70px); } 25% { transform: translate(24vw, -14px); } 50% { transform: translate(50vw, 0); } 75% { transform: translate(76vw, -14px); } to { transform: translateX(110vw); } }
@keyframes wd-tear { to { transform: translateY(12px); opacity: 0; } }
@keyframes wd-paper { from { transform: translate(0,0) rotate(0); } 35% { opacity: 1; } to { transform: translate(var(--dx), calc(var(--dy) + 260px)) rotate(var(--r)); opacity: 0; } }

@media (max-height: 640px) {
  .wd-card { padding: 10px 12px; } .wd-card ol { font-size: 13.5px; margin-bottom: 6px; } .wd-card li { padding: 1px 0; } .wd-card .wd-mod { font-size: 13px; padding: 3px 8px; margin-bottom: 4px; }
  .wd-app .wd-buzz { min-height: 64px; font-size: 14px; } .wd-buzz b { font-size: 17px; } .wd-now { font-size: 13px; min-height: 18px; }
  .wd-tags span { font-size: 11px; padding: 0 6px; }
  .wd-over.done { gap: 5px; padding: 10px; } .wd-over.done .wd-mug { width: 112px; } .wd-over.done .wd-pts { font-size: 34px; } .wd-over.done .wd-info { gap: 3px; font-size: 13.5px; } .wd-over.done .wd-btn { min-height: 46px; }
  .wd-root { gap: 4px; padding: 5px; } .wd-crime { font-size: 16px; min-height: 22px; }
  .wd-clue { min-height: 25px; font-size: 13px; } .wd-app .wd-btn { min-height: 42px; font-size: 16px; }
  .wd-over { gap: 7px; } .wd-loot { font-size: 38px; } .wd-card h2 { font-size: 20px; } .wd-mug { width: 120px; } .wd-pair .wd-mug { width: 96px; } .wd-pts { font-size: 34px; } .wd-info { font-size: 13px; }
}
`;
