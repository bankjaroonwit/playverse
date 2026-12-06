import type { GameContext, GameInstance } from '@/core/game/contract';
import { mountReact } from '../_shared/react';
import { XO } from './App';

export function mount(host: HTMLElement, ctx: GameContext): GameInstance {
  return mountReact(host, ctx, XO);
}
