/**
 * Turn System (docs/LOCAL_MULTIPLAYER.md §5). TurnOrder is pure; the handoff screen is
 * drawn by GameHost and exposed to games through ctx.turns.handoff().
 */
export class TurnOrder {
  private index: number;
  private _round = 1;
  private _turn = 1;

  constructor(
    private readonly ids: readonly string[],
    startIndex = 0,
  ) {
    if (ids.length === 0) throw new Error('TurnOrder needs at least one player');
    this.index = ((startIndex % ids.length) + ids.length) % ids.length;
  }

  get current(): string {
    return this.ids[this.index]!;
  }

  /** 1-based round; a round ends when everyone has had a turn. */
  get round(): number {
    return this._round;
  }

  /** 1-based turn count across rounds. */
  get turn(): number {
    return this._turn;
  }

  get order(): readonly string[] {
    return this.ids;
  }

  peekNext(): string {
    return this.ids[(this.index + 1) % this.ids.length]!;
  }

  /** Advance to the next player and return them. */
  next(): string {
    this.index = (this.index + 1) % this.ids.length;
    this._turn += 1;
    if (this.index === 0) this._round += 1;
    return this.current;
  }

  reset(startIndex = 0): void {
    this.index = startIndex % this.ids.length;
    this._round = 1;
    this._turn = 1;
  }
}

export interface HandoffOptions {
  /** Extra line under "pass to X", e.g. "Don't let anyone see!". */
  message?: string;
}

export interface TurnService {
  readonly order: readonly string[];
  readonly current: string;
  readonly round: number;
  readonly turn: number;
  peekNext(): string;
  next(): string;
  reset(): void;
  /**
   * Show the pass-the-phone screen for a player (default: current) and resolve when
   * they tap ready. Game time is frozen while it is shown.
   */
  handoff(playerId?: string, options?: HandoffOptions): Promise<void>;
}
