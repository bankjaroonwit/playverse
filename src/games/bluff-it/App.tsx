import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/ui';
import type { GameAppProps } from '../_shared/react';
import { loadRecent, pickFresh, rememberRecent } from '../_shared/recent';
import { DISPLAY, GREEN, INK, Note, PINK, ScoreStrip, SOFT, Title, btn, center } from '../_shared/ui';
import { PROMPTS, type Prompt } from './content/prompts';
import { buildResult, drawSecret, scoreTelling, totalTellings, type Secret, type Vote } from './logic';
import { TEXT } from './text';

type Stage =
  | { kind: 'handoff'; turn: number }
  | { kind: 'card'; turn: number; prompt: Prompt; secret: Secret; rerolled: boolean }
  | { kind: 'tell'; turn: number; prompt: Prompt; secret: Secret }
  | { kind: 'questions'; turn: number; prompt: Prompt; secret: Secret }
  | { kind: 'voteHandoff'; turn: number; prompt: Prompt; secret: Secret; voter: number }
  | { kind: 'vote'; turn: number; prompt: Prompt; secret: Secret; voter: number }
  | {
      kind: 'reveal';
      turn: number;
      prompt: Prompt;
      secret: Secret;
      points: Record<string, number>;
      votes: Record<string, Vote>;
    };

const RECENT_KEY = 'bluff-it';
const QUESTIONS_MS = 25_000;

export function BluffIt({ ctx, life }: GameAppProps) {
  const t = TEXT[ctx.locale];
  const n = ctx.players.length;
  const rounds = Number(ctx.settings.rounds ?? '1');
  const tellMs = Number(ctx.settings.time ?? '45') * 1000;
  const total = totalTellings(n, rounds);
  const mods = {
    questions: ctx.modifiers.includes('questions'),
    bet: ctx.modifiers.includes('bet'),
    liarHeavy: ctx.modifiers.includes('liarHeavy'),
  };
  const started = life.phase !== 'ready';
  const running = life.phase === 'running';

  // Enough fresh prompts for every telling plus one re-roll each.
  const [deck] = useState(() => {
    const d = pickFresh(ctx.rng, PROMPTS, total * 2, loadRecent(RECENT_KEY));
    rememberRecent(
      RECENT_KEY,
      d.map((p) => p.id),
      50,
    );
    return d;
  });
  const deckPos = useRef(0);
  const draw = () => deck[deckPos.current++ % deck.length]!;

  const [stage, setStage] = useState<Stage>({ kind: 'handoff', turn: 0 });
  const [sure, setSure] = useState(false);
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(ctx.players.map((p) => [p.id, 0])),
  );
  const totalsRef = useRef(totals);
  const votes = useRef<Record<string, Vote>>({});
  const fooled = useRef<Record<string, number>>(Object.fromEntries(ctx.players.map((p) => [p.id, 0])));

  const teller = ctx.players[stage.turn % n]!;
  const voters = ctx.players.filter((p) => p.id !== teller.id);

  const afterStory = (s: Stage) => {
    if (s.kind === 'tell' && mods.questions) {
      setStage({ kind: 'questions', turn: s.turn, prompt: s.prompt, secret: s.secret });
      return;
    }
    if (s.kind !== 'tell' && s.kind !== 'questions') return;
    votes.current = {};
    setStage({ kind: 'voteHandoff', turn: s.turn, prompt: s.prompt, secret: s.secret, voter: 0 });
  };

  // Pass the phone to the teller for their secret card.
  useEffect(() => {
    if (stage.kind !== 'handoff' || !started) return;
    let alive = true;
    void ctx.turns.handoff(teller.id, { message: t.secretMsg }).then(() => {
      if (!alive) return;
      setStage({
        kind: 'card',
        turn: stage.turn,
        prompt: draw(),
        secret: drawSecret(ctx.rng, mods.liarHeavy),
        rerolled: false,
      });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per handoff
  }, [stage, started]);

  // Story time and question time run on the HUD clock.
  useEffect(() => {
    if (stage.kind !== 'tell' && stage.kind !== 'questions') return;
    const limit = stage.kind === 'tell' ? tellMs : QUESTIONS_MS;
    const from = ctx.timer.now();
    const off = ctx.onFrame((_dt, now) => ctx.hud.setTimer(Math.max(0, limit - (now - from))));
    const cancel = ctx.timer.after(limit, () => {
      ctx.audio.play('countdown');
      afterStory(stage);
    });
    return () => {
      off();
      cancel();
      ctx.hud.setTimer(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per phase
  }, [stage]);

  // Each voter gets the phone in private.
  useEffect(() => {
    if (stage.kind !== 'voteHandoff') return;
    let alive = true;
    const voter = voters[stage.voter]!;
    void ctx.turns.handoff(voter.id, { message: t.voteMsg }).then(() => {
      if (!alive) return;
      setSure(false);
      setStage({ ...stage, kind: 'vote' });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per voter
  }, [stage]);

  const castVote = (guess: Secret) => {
    if (stage.kind !== 'vote' || !running) return;
    const voter = voters[stage.voter]!;
    votes.current[voter.id] = { guess, sure: mods.bet && sure };
    ctx.audio.play('tap');
    if (stage.voter + 1 < voters.length) {
      setStage({ ...stage, kind: 'voteHandoff', voter: stage.voter + 1 });
      return;
    }
    const points = scoreTelling(teller.id, stage.secret, votes.current);
    const next = { ...totalsRef.current };
    for (const [id, v] of Object.entries(points)) {
      next[id] = (next[id] ?? 0) + v;
      if (v) ctx.reportScore(id, v);
    }
    const nFooled = Object.values(votes.current).filter((v) => v.guess !== stage.secret).length;
    fooled.current[teller.id] = (fooled.current[teller.id] ?? 0) + nFooled;
    totalsRef.current = next;
    setTotals(next);
    ctx.audio.play(nFooled > 0 ? 'score' : 'miss');
    setStage({
      kind: 'reveal',
      turn: stage.turn,
      prompt: stage.prompt,
      secret: stage.secret,
      points,
      votes: { ...votes.current },
    });
  };

  const next = () => {
    if (stage.kind !== 'reveal') return;
    if (stage.turn + 1 >= total) {
      ctx.finish(buildResult(totalsRef.current, fooled.current));
      return;
    }
    ctx.turns.next();
    setStage({ kind: 'handoff', turn: stage.turn + 1 });
  };

  const turnLabel = <div style={{ fontSize: 13, color: SOFT }}>{t.turn(stage.turn + 1, total)}</div>;
  const promptCard = (p: Prompt) => (
    <div
      style={{
        background: '#fff',
        border: `3px solid ${INK}`,
        borderRadius: 22,
        padding: '16px 18px',
        maxWidth: 360,
        boxShadow: `0 4px 0 ${INK}`,
      }}
    >
      <div style={{ fontSize: 13, color: SOFT }}>{t.yourTopic}</div>
      <div style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 1.3 }}>{p[ctx.locale]}</div>
    </div>
  );

  if (!started) {
    return (
      <div style={center}>
        <div style={{ fontSize: 72 }}>🤥</div>
        <Title size={24}>{t.howTo}</Title>
      </div>
    );
  }

  switch (stage.kind) {
    case 'handoff':
    case 'voteHandoff':
      return <div style={center} />;

    case 'card': {
      const lie = stage.secret === 'lie';
      return (
        <div style={center}>
          {turnLabel}
          <div style={{ fontSize: 14, color: PINK }}>🤫 {t.secretMsg}</div>
          {promptCard(stage.prompt)}
          <div
            className="animate-pop-in"
            style={{
              background: lie ? PINK : GREEN,
              color: '#fff',
              borderRadius: 22,
              border: `3px solid ${INK}`,
              padding: '14px 26px',
              fontFamily: DISPLAY,
              fontSize: 34,
            }}
          >
            {lie ? `🤥 ${t.lie}` : `😇 ${t.truth}`}
          </div>
          <Note>{lie ? t.lieHint : t.truthHint}</Note>
          {!stage.rerolled && (
            <button
              type="button"
              onClick={() => setStage({ ...stage, prompt: draw(), rerolled: true })}
              style={{ ...btn(), fontSize: 15, padding: '8px 14px', boxShadow: 'none' }}
            >
              {t.reroll}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              ctx.audio.play('go');
              setStage({ kind: 'tell', turn: stage.turn, prompt: stage.prompt, secret: stage.secret });
            }}
            style={btn(PINK, '#fff')}
          >
            {t.ready}
          </button>
        </div>
      );
    }

    case 'tell':
    case 'questions':
      return (
        <div style={center}>
          {turnLabel}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Avatar id={teller.avatarId} color={teller.color.hex} size={56} />
            <Title size={26}>{t.telling(teller.name)}</Title>
          </span>
          {promptCard(stage.prompt)}
          <Note color={stage.kind === 'questions' ? PINK : SOFT}>
            {stage.kind === 'questions' ? `❓ ${t.questions}` : t.tellNow}
          </Note>
          <button type="button" onClick={() => running && afterStory(stage)} style={btn()}>
            {stage.kind === 'questions' ? t.doneQuestions : t.doneTelling}
          </button>
        </div>
      );

    case 'vote': {
      const voter = voters[stage.voter]!;
      return (
        <div style={center}>
          <div style={{ fontSize: 14, color: PINK }}>🤫 {t.voteMsg}</div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Avatar id={voter.avatarId} color={voter.color.hex} size={36} />
            <span style={{ fontFamily: DISPLAY }}>{voter.name}</span>
          </span>
          <Title size={24}>{t.voteQ(teller.name)}</Title>
          <div style={{ fontSize: 15, color: SOFT, maxWidth: 320 }}>“{stage.prompt[ctx.locale]}”</div>
          {mods.bet && (
            <button
              type="button"
              aria-pressed={sure}
              onClick={() => setSure((s) => !s)}
              style={{
                ...btn(sure ? '#ffe9a8' : '#fff'),
                fontSize: 15,
                padding: '8px 14px',
                boxShadow: sure ? `0 3px 0 ${INK}` : 'none',
              }}
            >
              {sure ? '✓ ' : ''}
              {t.sure}
            </button>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: 'min(92%, 360px)' }}>
            <button
              type="button"
              onClick={() => castVote('truth')}
              style={{ ...btn(GREEN, '#fff'), fontSize: 26, padding: '22px 8px' }}
            >
              {t.voteTruth}
            </button>
            <button
              type="button"
              onClick={() => castVote('lie')}
              style={{ ...btn(PINK, '#fff'), fontSize: 26, padding: '22px 8px' }}
            >
              {t.voteLie}
            </button>
          </div>
        </div>
      );
    }

    case 'reveal': {
      const lie = stage.secret === 'lie';
      const nFooled = Object.values(stage.votes).filter((v) => v.guess !== stage.secret).length;
      return (
        <div style={center}>
          {turnLabel}
          <div className="animate-pop-in" style={{ fontSize: 72 }}>
            {lie ? '🤥' : '😇'}
          </div>
          <Title size={28}>{t.reveal(teller.name, lie ? t.wasLie : t.wasTruth)}</Title>
          <div style={{ fontFamily: DISPLAY, color: PINK }}>{t.fooled(nFooled)}</div>
          <div style={{ display: 'grid', gap: 6, width: 'min(92%, 360px)' }}>
            {voters.map((v) => {
              const vote = stage.votes[v.id];
              const pts = stage.points[v.id] ?? 0;
              return (
                <div
                  key={v.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: '#fff',
                    border: `2px solid ${INK}`,
                    borderRadius: 14,
                    padding: '4px 10px',
                  }}
                >
                  <Avatar id={v.avatarId} color={v.color.hex} size={28} />
                  <span style={{ flex: 1, textAlign: 'left' }}>{v.name}</span>
                  <span>
                    {vote?.guess === 'lie' ? '🤥' : '😇'}
                    {vote?.sure ? '🔥' : ''}
                  </span>
                  <b
                    style={{
                      fontFamily: DISPLAY,
                      width: 48,
                      textAlign: 'right',
                      color: pts < 0 ? PINK : INK,
                    }}
                  >
                    {pts > 0 ? `+${pts}` : pts}
                  </b>
                </div>
              );
            })}
          </div>
          <ScoreStrip players={ctx.players} totals={totals} highlight={teller.id} />
          <button type="button" onClick={next} style={btn(PINK, '#fff')}>
            {stage.turn + 1 >= total ? t.finish : t.next}
          </button>
        </div>
      );
    }
  }
}
