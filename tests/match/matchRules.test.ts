import { describe, expect, it } from 'vitest';
import { MatchPointDrama } from '@/fx/rally/MatchPointDrama';
import { AiForm } from '@/match/ai/AiForm';
import { Ball } from '@/match/physics/Ball';
import { BALL, COURT, HIT_STOP, PADDLE, WINNING_SCORE } from '@/match/config';
import { DifficultyLevel } from '@/match/ai/difficulty';
import { MatchEvent, MatchFlow } from '@/match/MatchFlow';
import { OVERDRIVE } from '@/match/paddles/Overdrive';
import { Paddle } from '@/match/paddles/Paddle';
import { isDecidingPoint, MatchRules, STANDARD_RULES } from '@/match/rules/rules';

const FIRST_TO_3: MatchRules = { ...STANDARD_RULES, winningScores: [3, 3] };
const NO_OVERDRIVE: MatchRules = { ...STANDARD_RULES, overdrive: false };

const setup = () => {
  const paddles: [Paddle, Paddle] = [
    new Paddle(0, PADDLE.OFFSET_X, '#19f0ff'),
    new Paddle(1, COURT.WIDTH - PADDLE.OFFSET_X - PADDLE.WIDTH, '#ff2bd6'),
  ];
  const ball = new Ball();
  const events: MatchEvent[] = [];
  const flow = new MatchFlow({
    paddles,
    ball,
    input: { pollPlayerMovement: () => {} },
    getDifficulty: () => DifficultyLevel.NORMAL,
    onEvent: (event) => events.push(event),
    random: () => 0.25,
  });

  const finishServe = () => {
    while (flow.serveTime > 0) flow.update(0.05);
  };

  /** Puts the ball past a goal line so the next update scores it. */
  const scoreFor = (scorer: 0 | 1) => {
    finishServe();
    ball.x =
      scorer === 0 ? COURT.WIDTH + BALL.OUT_OF_BOUNDS_OFFSET + 1 : -BALL.OUT_OF_BOUNDS_OFFSET - 1;
    ball.vx = scorer === 0 ? 10 : -10;
    flow.update(0.001);
  };

  /** The player hits the ball dead center: a perfect hit. */
  const perfectHit = () => {
    finishServe();
    const [player] = paddles;
    player.y = player.targetY = ball.y;
    ball.x = player.x + PADDLE.WIDTH + 2;
    ball.vx = -400;
    ball.vy = 0;
    flow.update(0.001);
    // A hit square in the middle is perfect: the match holds still a moment before it flies on
    flow.update(HIT_STOP.POWER_SHOT);
  };

  return { flow, paddles, events, scoreFor, perfectHit };
};

describe('MatchRules', () => {
  it('makes the standard match first to 10', () => {
    expect(STANDARD_RULES.winningScores).toEqual([WINNING_SCORE, WINNING_SCORE]);
    expect(STANDARD_RULES.overdrive).toBe(true);
  });

  it('puts the deciding point one point short of the winning score, for both sides', () => {
    expect(isDecidingPoint([2, 2], FIRST_TO_3)).toBe(true);
    expect(isDecidingPoint([2, 1], FIRST_TO_3)).toBe(false);
    expect(isDecidingPoint([2, 2], STANDARD_RULES)).toBe(false);
    expect(isDecidingPoint([9, 9], STANDARD_RULES)).toBe(true);
  });
});

describe('a match under its rules', () => {
  it('plays a standard match when started without rules', () => {
    const { flow } = setup();
    flow.startMatch();

    expect(flow.rules).toBe(STANDARD_RULES);
  });

  it('is won at the rules’ winning score, not at 10', () => {
    const { flow, events, scoreFor } = setup();
    flow.startMatch(FIRST_TO_3);

    scoreFor(0);
    scoreFor(0);
    expect(flow.isDecidingPoint).toBe(false);
    scoreFor(1);
    scoreFor(1);
    expect(flow.isDecidingPoint).toBe(true);
    expect(flow.phase).not.toBe('finale');

    scoreFor(0);
    expect(flow.scores[0]).toBe(3);
    expect(flow.phase).toBe('finale');
    expect(events.at(-1)).toMatchObject({
      type: 'finaleStart',
      winnerIndex: 0,
      scores: [3, 2],
      reason: 'points',
    });
  });

  it('charges Overdrive with perfect hits only when the rules have it on', () => {
    const withOverdrive = setup();
    withOverdrive.flow.startMatch(STANDARD_RULES);
    for (let i = 0; i < OVERDRIVE.CHARGE; i++) withOverdrive.perfectHit();
    expect(withOverdrive.flow.overdriveCharges[0]).toBe(OVERDRIVE.CHARGE);

    const without = setup();
    without.flow.startMatch(NO_OVERDRIVE);
    for (let i = 0; i <= OVERDRIVE.CHARGE; i++) without.perfectHit();
    expect(without.flow.overdriveCharges).toEqual([null, null]); // no meter at all
    expect(
      without.events.some(
        (event) => event.type === 'paddleHit' && (event.isPowerShot || event.chargedOverdrive),
      ),
    ).toBe(false);
  });
});

describe('the hit-stop', () => {
  it('holds the whole match still a moment on a perfect hit, then lets the ball fly on', () => {
    const { flow, paddles, perfectHit } = setup();
    flow.startMatch(STANDARD_RULES);
    perfectHit();
    // perfectHit has played the hit-stop out: the ball now flies, and the next one freezes again
    const ball = flow.leadBall;
    const x = ball.x;
    flow.update(0.01);
    expect(ball.x).toBeGreaterThan(x);

    // Hit again, square in the middle: frozen for HIT_STOP.PERFECT, paddles included
    ball.x = paddles[0].x + PADDLE.WIDTH + 2;
    ball.vx = -400;
    ball.vy = 0;
    paddles[0].y = paddles[0].targetY = ball.y;
    flow.update(0.001);
    const frozenAt = ball.x;
    paddles[0].targetY = 0;
    const paddleY = paddles[0].y;
    flow.update(HIT_STOP.PERFECT / 2);
    expect(ball.x).toBe(frozenAt);
    expect(paddles[0].y).toBe(paddleY);
    flow.update(HIT_STOP.PERFECT / 2);
    flow.update(0.01);
    expect(ball.x).toBeGreaterThan(frozenAt);
  });

  it('never stops a plain hit', () => {
    const { flow, paddles } = setup();
    flow.startMatch(STANDARD_RULES);
    while (flow.serveTime > 0) flow.update(0.05);
    const ball = flow.leadBall;
    // Off the paddle's edge, far from its perfect zone
    paddles[0].y = paddles[0].targetY = ball.y + PADDLE.HEIGHT * 0.4;
    ball.x = paddles[0].x + PADDLE.WIDTH + 2;
    ball.vx = -400;
    ball.vy = 0;
    flow.update(0.001);
    const x = ball.x;
    flow.update(0.01);
    expect(ball.x).toBeGreaterThan(x);
  });
});

describe('the deciding point under other rules', () => {
  it('brings on the drama one point short of the rules’ winning score', () => {
    const twoAll = [2, 2] as const;

    expect(MatchPointDrama.isDecidingPoint(twoAll, FIRST_TO_3)).toBe(true);
    expect(MatchPointDrama.isDecidingPoint(twoAll)).toBe(false);
  });

  it('freezes the CPU’s form on the rules’ deciding point', () => {
    // At two all, on a run of two points: pressure that would move the form
    const formAtTwoAll = (rules?: MatchRules) => {
      const form = new AiForm();
      form.onPoint(1);
      form.onPoint(1);
      form.update([2, 2], 0.4, isDecidingPoint([2, 2], rules ?? STANDARD_RULES));
      return form.shift;
    };

    expect(formAtTwoAll(FIRST_TO_3)).toBe(0);
    // Two all is no deciding point in a standard match: the form still moves there
    expect(formAtTwoAll()).not.toBe(0);
  });
});
