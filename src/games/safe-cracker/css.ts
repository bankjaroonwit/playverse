export const CSS = `
.pz-app { --pz-bg: #1f2937; }
.pz-intro { background: radial-gradient(circle at 50% 35%, #0f766e, #1f2937 72%); }
.sc-root { background: linear-gradient(160deg, #475569, #1f2937 70%); }
.sc-gem { display: block; width: 100%; height: 100%; filter: drop-shadow(0 2px 1px rgba(0,0,0,.45)); }
.sc-legend { display: flex; justify-content: center; gap: 18px; padding: 5px 8px 1px; font-size: 14px; }
.sc-legend span { display: flex; align-items: center; gap: 6px; }
.sc-legend i, .sc-pegs i { display: inline-block; box-sizing: border-box; width: 13px; height: 13px; border-radius: 50%; border: 2px solid rgba(255,255,255,.25); }
.sc-legend i.exact, .sc-pegs i.exact { background: #22c55e; border-color: #bbf7d0; box-shadow: 0 0 7px #22c55e; }
.sc-legend i.near, .sc-pegs i.near { border: 4px solid #facc15; }
.sc-pegs { display: inline-flex; gap: 4px; }
.sc-pegs i.pop { animation: sc-peg .35s cubic-bezier(.3,2,.5,1) both; }
.sc-demo { display: flex; align-items: center; gap: 14px; margin: 18px 0 8px; padding: 10px 16px; border-radius: 16px; background: rgba(0,0,0,.35); } .sc-demo div { display: flex; gap: 6px; } .sc-demo .sc-gem { width: 34px; }

.sc-door { display: flex; margin: 4px 10px 0; padding: 6px 8px; border-radius: 20px; background: linear-gradient(135deg, #94a3b8, #64748b 45%, #475569); border: 4px solid #14202e; box-shadow: inset 0 0 0 3px rgba(255,255,255,.22); }
.sc-wheel { position: absolute; left: 50%; top: 50%; width: min(70%, 260px); aspect-ratio: 1; margin: 0; translate: -50% -50%; opacity: .2; transition: transform .65s cubic-bezier(.4,0,.2,1); fill: #14202e; stroke: #14202e; }
.sc-rows { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 2px; min-height: 0; }
.sc-row { flex: 0 3 36px; min-height: 0; overflow: hidden; display: flex; align-items: center; gap: 8px; padding: 1px 8px; border-radius: 10px; background: rgba(15,23,42,.28); }
.sc-row small { width: 16px; font-size: 13px; opacity: .7; text-align: right; }
.sc-row.used, .sc-row.now { flex-shrink: 1; }
.sc-row.used { background: rgba(15,23,42,.72); cursor: pointer; animation: sc-rowin .3s ease-out; }
.sc-row.now { box-shadow: inset 0 0 0 2px #fde047; }
.sc-row.faded { opacity: .45; cursor: default; }
.sc-row.shift { border-top: 3px dashed #38bdf8; border-radius: 0 0 10px 10px; }
.sc-cells { flex: 1; height: 100%; display: flex; justify-content: center; gap: 7px; min-width: 0; }
.sc-cell { height: 100%; aspect-ratio: 1; display: grid; place-items: center; border-radius: 9px; background: rgba(0,0,0,.18); overflow: hidden; } .sc-cell .sc-gem { min-height: 0; }

.sc-info { display: flex; flex-direction: column; align-items: center; padding: 4px 8px 0; font-size: 14px; line-height: 1.35; text-align: center; }
.sc-info b { color: #fde047; font-size: 15px; animation: pz-pop .3s cubic-bezier(.3,1.8,.5,1); } .sc-info span { opacity: .85; }
.sc-input { display: flex; justify-content: center; align-items: center; gap: 6px; padding: 5px 8px; }
.sc-slot, .sc-pick, .sc-go { color: inherit; cursor: pointer; }
.sc-slot { flex: 0 1 50px; aspect-ratio: 1; padding: 5px; box-sizing: border-box; border-radius: 14px; border: 3px solid rgba(255,255,255,.3); background: rgba(0,0,0,.4); }
.sc-slot.on { border-color: #fde047; box-shadow: 0 0 10px #fde047; }
.sc-slot.spin { animation: sc-spin .65s cubic-bezier(.4,0,.2,1); }
.sc-in { display: block; height: 100%; animation: pz-pop .22s cubic-bezier(.3,1.9,.5,1); }
.sc-go { min-height: 50px; padding: 0 14px; border-radius: 16px; border: 3px solid #14202e; background: #64748b; font-size: 17px; font-weight: 700; white-space: nowrap; opacity: .6; }
.sc-go.live { opacity: 1; background: linear-gradient(#fde047, #f59e0b); color: #14202e; animation: pz-pulse .6s ease-in-out infinite alternate; }
.sc-tray { display: flex; justify-content: center; gap: 4px; padding: 5px 6px; margin: 0 8px; border-radius: 18px; background: rgba(0,0,0,.35); }
.sc-tray.marking { box-shadow: inset 0 0 0 2px #fca5a5; }
.sc-pick { position: relative; flex: 0 1 50px; aspect-ratio: 1; padding: 4px; box-sizing: border-box; border: 0; border-radius: 12px; background: rgba(255,255,255,.1); }
.sc-pick:active { transform: scale(.88); }
.sc-pick.crossed .sc-gem { opacity: .28; }
.sc-pick.crossed::after { content: ''; position: absolute; left: 12%; right: 12%; top: calc(50% - 2px); height: 5px; border-radius: 3px; background: #ef4444; transform: rotate(-45deg); animation: sc-cross .2s ease-out; }
.sc-root .pz-tools .pz-btn { flex: 0 0 auto; padding: 0 14px; }
.pz-btn.on { background: #dc2626; border-color: #fff; }

.sc-cover { position: absolute; inset: 0; z-index: 6; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; font-size: 18px; overflow: hidden; }
.sc-cover.good { background: radial-gradient(circle at 50% 45%, #fde047, #b45309 80%); color: #14202e; animation: sc-iris .55s cubic-bezier(.3,1.2,.5,1) both; }
.sc-cover.bad { background: radial-gradient(circle at 50% 45%, #b91c1c, #1f2937 80%); animation: sc-shut .4s ease-in both; }
.sc-cover-icon { font-size: 84px; line-height: 1.1; animation: pz-slam .5s cubic-bezier(.3,1.5,.5,1) .3s both; }
.sc-cover-title { font-size: 32px; font-weight: 700; } .sc-cover-pts { font-size: 54px; line-height: 1.1; font-weight: 700; animation: pz-pop .5s cubic-bezier(.3,1.8,.5,1) .6s both; }
.sc-secret { margin-top: 10px; padding: 6px 16px; border-radius: 14px; background: rgba(0,0,0,.65); color: #fff; }
.sc-loot { position: absolute; inset: 0; pointer-events: none; } .sc-loot span { position: absolute; top: 0; font-size: 38px; animation: sc-rain 2.2s ease-in both infinite; }

.sc-reveal { align-items: center; justify-content: center; gap: 12px; padding: 14px; box-sizing: border-box; background: radial-gradient(circle at 50% 25%, #0f766e, #1f2937 75%); }
.sc-reveal-title { font-size: 21px; font-weight: 700; }
.sc-code { display: flex; justify-content: center; max-width: 100%; box-sizing: border-box; gap: 6px; padding: 10px 12px; border-radius: 20px; background: rgba(0,0,0,.45); border: 3px solid #fde047; } .sc-code span { flex: 0 1 48px; min-width: 0; aspect-ratio: 1; animation: sc-flip .5s cubic-bezier(.3,1.5,.5,1) both; }
.sc-lie { font-size: 16px; color: #fca5a5; }
.sc-board { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 5px; }
.sc-line { display: flex; align-items: center; gap: 8px; padding: 5px 12px; border-radius: 12px; background: rgba(0,0,0,.35); font-size: 15px; animation: sc-rowin .35s ease-out both; } .sc-line b { min-width: 52px; text-align: right; color: #fde047; font-size: 18px; }
.sc-who { flex: 1; min-width: 0; display: flex; gap: 5px; } .sc-who span { color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sc-next { padding: 0 30px; }
@media (max-height: 620px) { .sc-legend { font-size: 13px; padding-top: 3px; } .sc-info { font-size: 13px; line-height: 1.2; padding-top: 2px; } .sc-input { padding: 3px 8px; } .sc-slot { flex-basis: 42px; border-radius: 11px; padding: 3px; } .sc-go { min-height: 44px; padding: 0 10px; font-size: 15px; } .sc-tray { padding: 3px 6px; } .sc-root .pz-tools { padding: 4px 8px; } .sc-root .pz-tools .pz-btn { min-height: 38px; } }
@keyframes sc-peg { from { transform: scale(0); } }
@keyframes sc-rowin { from { transform: translateX(-24px); opacity: 0; } }
@keyframes sc-spin { to { transform: rotateY(720deg); } }
@keyframes sc-cross { from { transform: rotate(-45deg) scaleX(0); } }
@keyframes sc-iris { from { clip-path: circle(0 at 50% 45%); } to { clip-path: circle(120% at 50% 45%); } }
@keyframes sc-shut { from { transform: translateY(-100%); } }
@keyframes sc-rain { from { transform: translateY(-60px) rotate(0); } to { transform: translateY(105vh) rotate(300deg); } }
@keyframes sc-flip { from { transform: rotateY(180deg) scale(.4); opacity: 0; } }
`;
