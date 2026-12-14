---
name: game-effects
description: Effects checklist for every new or reworked PLAYVERSE game (src/games/*). Use when building a new game or when a game feels plain; the user wants lots of effects from the first version.
---

# Game effects (PLAYVERSE)

Ship effects in the first version, not as a follow-up. Mention them in the summary.

## Checklist (pick what fits, aim for most)
- Every action animates: tap/reveal/flip/place (pop, flip, ripple by distance from the tap).
- Score: floating `+N` from where it was earned, in the player's colour.
- Hits/fails: flash, shockwave ring, sparks, screen/board shake, haptics `heavy`.
- Chains: stagger related reveals (e.g. 40–90 ms per ring) instead of all at once.
- Win: shine wave across the board, confetti, glow; play `win`.
- Turn change / knockout in multiplayer: clear banner + effect.
- Sounds: `ctx.audio.play('tap'|'click'|'score'|'miss'|'win'|'bang'|…)`; haptics `light|medium|heavy|success`.
- Wait for big effects before `ctx.finish` (~2–3 s).

## How (DOM games, see src/games/minesweeper/App.tsx)
- Keyframes in one `<style>{CSS}</style>`; per-element `animation: name dur ease delay both` (fill `both` hides it until its delay).
- Overlay bursts: state list `{id, kind, x, y}` positioned absolutely over the board; remove with `ctx.timer.after(ms, …)`.
- Shake without remounting: alternate two identical keyframes (`shake` / `shake2`) on a counter; never change `key` on the board (restarts every cell animation).
- No refs read during render (eslint `react-hooks/refs`): mirror into state.
- Canvas games: see src/games/ball-clash/render.ts (additive glow particles, rings, hit-stop, slow-mo, manga impact frames, sound words).

## Verify
Check in a separate browser tab with JS-driven taps; screenshots catch only some frames, so say which effects were not seen.
