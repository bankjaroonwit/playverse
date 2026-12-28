export const CSS = `
.rt-app { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; font-family: Mitr, Kanit, sans-serif; color: #fff; user-select: none; -webkit-user-select: none; background: radial-gradient(circle at 50% 40%, #7c3aed, #2e1065 78%); }
.rt-app h2 { margin: 0; font-size: 23px; line-height: 1.25; font-weight: 600; } .rt-app p { margin: 0; font-size: 17px; line-height: 1.5; white-space: pre-line; } .rt-app small { font-size: 14px; opacity: .85; }
.rt-head { display: flex; gap: 6px; align-items: center; padding: 7px 10px; font-size: 15px; font-weight: 600; background: rgba(0,0,0,.3); }
.rt-who { flex: 1; min-width: 0; display: flex; gap: 5px; } .rt-who span { color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rt-chip { padding: 2px 10px; border-radius: 10px; background: rgba(0,0,0,.35); white-space: nowrap; font-variant-numeric: tabular-nums; } .rt-chip.hurry { background: #dc2626; animation: rt-pulse .4s ease-in-out infinite alternate; }
.rt-body { position: relative; flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; display: flex; flex-direction: column; align-items: center; gap: 11px; padding: 14px 16px; text-align: center; }
.rt-body::before, .rt-body::after { content: ''; margin: auto; }
.rt-big { font-size: 76px; line-height: 1.1; animation: rt-bob 1.5s ease-in-out infinite; } .rt-app .rt-how { font-size: 19px; }
.rt-app button { font-family: inherit; cursor: pointer; } .rt-app button:active { transform: scale(.95); }
.rt-word { width: 100%; max-width: 360px; padding: 10px 14px; border-radius: 20px; border: 3px solid #1e1033; background: #fff6e9; color: #231942; font-size: 24px; font-weight: 600; box-shadow: 0 5px 0 #1e1033; animation: rt-in .35s cubic-bezier(.3,1.5,.5,1) both; } .rt-word small { display: block; font-weight: 400; }
.rt-secret { max-width: 100%; padding: 8px 22px; border-radius: 20px; font-size: 31px; line-height: 1.25; font-weight: 700; overflow-wrap: anywhere; background: #fde047; color: #231942; border: 3px solid #1e1033; } .rt-secret.show { animation: rt-slam .5s cubic-bezier(.3,1.5,.5,1) both; }
.rt-micbox { --lv: 0; position: relative; flex: none; width: 136px; height: 136px; display: grid; place-items: center; }
.rt-micbox i { position: absolute; inset: 12px; border-radius: 50%; background: #f472b6; opacity: 0; } .rt-micbox.on i { opacity: .35; transform: scale(calc(1 + var(--lv) * .45)); transition: transform .07s; } .rt-micbox.on i + i { opacity: .2; transform: scale(calc(1.08 + var(--lv) * .9)); }
.rt-mic { position: relative; width: 108px; height: 108px; border-radius: 50%; border: 5px solid #1e1033; background: linear-gradient(#fb7185, #be123c); font-size: 48px; line-height: 1; color: #fff; box-shadow: 0 6px 0 #1e1033; } .rt-micbox.idle .rt-mic { animation: rt-pulse .7s ease-in-out infinite alternate; } .rt-micbox.on .rt-mic { background: #1e1033; border-color: #fb7185; }
.rt-micbox.locked { opacity: .4; } .rt-micbox.locked .rt-mic { animation: none; }
.rt-steps { display: flex; gap: 6px; } .rt-steps span { padding: 3px 12px; border-radius: 12px; font-size: 14px; font-weight: 600; background: rgba(0,0,0,.35); opacity: .6; } .rt-steps .on { opacity: 1; background: #db2777; } .rt-steps .done { opacity: 1; background: #15803d; }
.rt-trio { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; width: 100%; max-width: 340px; } .rt-trio .rt-btn { padding: 4px 8px; font-size: 15px; }
.rt-live { color: #fda4af; animation: rt-pulse .4s ease-in-out infinite alternate; }
.rt-bar { width: 220px; flex: none; height: 8px; border-radius: 4px; background: #fb7185; animation: rt-bar linear both; }
.rt-problem { display: flex; flex-direction: column; gap: 8px; align-items: center; max-width: 360px; padding: 10px 14px; border-radius: 16px; font-size: 15px; line-height: 1.45; white-space: pre-line; background: #7f1d1d; border: 2px solid #fca5a5; animation: rt-shake .4s linear; }
.rt-btn { flex: none; min-height: 46px; padding: 6px 20px; border-radius: 17px; border: 3px solid #1e1033; background: #fff6e9; color: #231942; font-size: 17px; font-weight: 600; box-shadow: 0 4px 0 #1e1033; } .rt-btn:disabled { opacity: .5; cursor: default; }
.rt-btn.main { background: linear-gradient(#fde047, #f59e0b); font-size: 20px; min-height: 54px; } .rt-btn.huge { min-height: 68px; font-size: 22px; } .rt-btn.busy { opacity: 1; background: #f9a8d4; }
.rt-cat { padding: 2px 16px; border-radius: 12px; background: #db2777; font-weight: 600; }
.rt-wave { flex: none; width: 100%; max-width: 340px; height: 84px; display: flex; align-items: center; gap: 3px; padding: 6px 10px; box-sizing: border-box; border-radius: 18px; background: rgba(0,0,0,.35); } .rt-wave i { flex: 1; border-radius: 3px; background: #c4b5fd; }
.rt-wave.on i { animation: rt-hit .32s ease-out both; } .rt-wave.on.other i { animation-name: rt-hit2; }
.rt-worth { color: #fde047; font-weight: 600; animation: rt-pop .3s cubic-bezier(.3,1.8,.5,1); }
.rt-people { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; } .rt-people button { min-height: 48px; max-width: 160px; padding: 4px 16px; border-radius: 16px; border: 3px solid #1e1033; font-size: 17px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; box-shadow: 0 4px 0 #1e1033; animation: rt-in .3s ease-out both; }
.rt-pair, .rt-gain { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; } .rt-gain span { padding: 4px 14px; border-radius: 13px; border: 2px solid #1e1033; font-weight: 700; animation: rt-pop .5s cubic-bezier(.3,1.8,.5,1) .4s both; }
.rt-body.lost h2 { animation: rt-shake .45s linear; } .rt-body.won h2 { animation: rt-slam .45s cubic-bezier(.3,1.5,.5,1) both; }
.rt-confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; } .rt-confetti i { position: absolute; top: -14px; width: 10px; height: 14px; border-radius: 3px; animation: rt-fall 2.2s ease-in both; }
@media (max-height: 620px) { .rt-body { gap: 7px; padding: 8px 12px; } .rt-app h2 { font-size: 19px; } .rt-wave { height: 56px; } .rt-btn.huge { min-height: 54px; font-size: 19px; } .rt-micbox { width: 112px; height: 112px; } .rt-mic { width: 90px; height: 90px; font-size: 40px; } .rt-app .rt-secret { font-size: 25px; } }
@keyframes rt-bob { 50% { transform: translateX(-14px) rotate(-6deg); } }
@keyframes rt-pulse { to { transform: scale(1.06); } }
@keyframes rt-pop { from { transform: scale(.4); } }
@keyframes rt-in { from { transform: translateY(24px); opacity: 0; } }
@keyframes rt-slam { from { transform: scale(2.2) rotate(-8deg); opacity: 0; } }
@keyframes rt-shake { 20%, 60% { transform: translateX(-8px); } 40%, 80% { transform: translateX(8px); } }
@keyframes rt-bar { to { transform: scaleX(0); } }
@keyframes rt-hit { 40% { background: #fff; transform: scaleY(1.3); } to { background: #f472b6; } }
@keyframes rt-hit2 { 40% { background: #fff; transform: scaleY(1.3); } to { background: #4ade80; } }
@keyframes rt-fall { to { transform: translateY(110vh) rotate(540deg); } }
`;
