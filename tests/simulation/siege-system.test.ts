import {
  canMoveWithinTowerControl,
  isWithinTowerControlRadius,
  registerFortressDefenseSuccess,
  registerFortressSiegeAttempt,
} from '@paper-wars/worker';
import { describe, expect, it } from 'vitest';

describe('tower control and fortress defense state', () => {
  it('treats the eight adjacent cells as the tower control ring', () => {
    expect(isWithinTowerControlRadius(4, 3, 3, 2)).toBe(true);
    expect(isWithinTowerControlRadius(3, 1, 3, 2)).toBe(true);
    expect(isWithinTowerControlRadius(5, 2, 3, 2)).toBe(false);
    expect(isWithinTowerControlRadius(3, 2, 3, 2)).toBe(false);
  });

  it('allows only the previous cell or the tower after entering its control ring', () => {
    const current = { x: 2, y: 2 };
    const backtrack = { x: 1, y: 2 };
    const tower = { x: 3, y: 2 };

    expect(canMoveWithinTowerControl(current, backtrack, backtrack, tower, false)).toBe(true);
    expect(canMoveWithinTowerControl(current, tower, backtrack, tower, true)).toBe(true);
    expect(canMoveWithinTowerControl(current, tower, backtrack, tower, false)).toBe(false);
    expect(canMoveWithinTowerControl(current, { x: 2, y: 1 }, null, tower, false)).toBe(false);
    expect(canMoveWithinTowerControl(
      current,
      { x: 2, y: 3 },
      backtrack,
      tower,
      false,
    )).toBe(false);
  });

  it('halves the next-defense chance multiplier after each successful defense', () => {
    const attempt = registerFortressSiegeAttempt(undefined, {
      towerCellId: 'tower-one',
      x: 8,
      y: 5,
      defenderCountryId: 'defender',
      turnNumber: 1,
    });
    const first = registerFortressDefenseSuccess(attempt, 1);
    const second = registerFortressDefenseSuccess(first, 3);

    expect(first).toMatchObject({
      successfulDefenses: 1,
      nextDefenseChanceMultiplier: 0.5,
    });
    expect(second).toMatchObject({
      successfulDefenses: 2,
      nextDefenseChanceMultiplier: 0.25,
    });
  });

  it('resets the reduction after six turns without an attempt', () => {
    const attempt = registerFortressSiegeAttempt(undefined, {
      towerCellId: 'tower-one',
      x: 8,
      y: 5,
      defenderCountryId: 'defender',
      turnNumber: 1,
    });
    const defended = registerFortressDefenseSuccess(attempt, 2);
    const afterFiveIdleTurns = registerFortressSiegeAttempt(defended, {
      towerCellId: 'tower-one',
      x: 8,
      y: 5,
      defenderCountryId: 'defender',
      turnNumber: 8,
    });
    expect(afterFiveIdleTurns).toMatchObject({
      successfulDefenses: 1,
      nextDefenseChanceMultiplier: 0.5,
    });

    const afterSixIdleTurns = registerFortressSiegeAttempt(defended, {
      towerCellId: 'tower-one',
      x: 8,
      y: 5,
      defenderCountryId: 'defender',
      turnNumber: 9,
    });
    expect(afterSixIdleTurns).toMatchObject({
      successfulDefenses: 0,
      nextDefenseChanceMultiplier: 1,
      lastAttemptTurn: 9,
    });
  });
});
