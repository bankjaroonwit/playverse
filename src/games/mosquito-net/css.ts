export const CSS = `
.pz-app { --pz-bg: #1e1b4b; }
.pz-intro { background: radial-gradient(circle at 50% 35%, #4c5fb0, #1e1b4b 72%); }
.mn-root { background: #1e1b4b; }
.mn-ink { position: relative; flex: none; height: 16px; margin: 3px 8px; border-radius: 8px; background: rgba(0,0,0,.45); overflow: hidden; }
.mn-ink div { height: 100%; border-radius: 8px; transition: width .08s linear, background .2s; background: #4ade80; } .mn-ink .s2 { background: #facc15; } .mn-ink .s1 { background: #fb7185; }
.mn-ink i { position: absolute; top: 0; bottom: 0; padding-left: 2px; border-left: 2px solid #fff; font-size: 9px; line-height: 16px; font-style: normal; white-space: nowrap; filter: grayscale(1); opacity: .5; } .mn-ink i.on { filter: none; opacity: 1; }
.mn-stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; }
.mn-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair; }
.mn-tip { position: absolute; left: 50%; top: 20%; translate: -50% 0; padding: 4px 16px; border-radius: 14px; font-size: 17px; font-weight: 600; white-space: nowrap; pointer-events: none; background: rgba(15,23,42,.7); animation: pz-pulse .7s ease-in-out infinite alternate; }
`;
