import type { GameContext, GameInstance } from '@/core/game/contract';
import { mountReact } from '../_shared/react';
import { NumberMayhem } from './App';

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  return mountReact(host, ctx, NumberMayhem);
}
