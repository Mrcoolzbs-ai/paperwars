export type SiegeStatus = 'active' | 'completed' | 'aborted';

export interface SiegeState {
  readonly id: string;
  readonly towerCellId: string;
  readonly x: number;
  readonly y: number;
  readonly attackerCountryId: string;
  readonly attackerArmyId: string;
  readonly defenderCountryId: string;
  readonly startedAtTurn: number;
  readonly requiredTurns: 3 | 4 | 5;
  readonly progressTurns: number;
  readonly lastProgressTurn: number | null;
  readonly status: SiegeStatus;
  readonly completedAtTurn?: number;
  readonly completionReason?: 'tower_captured' | 'attacker_left' | 'attacker_defeated' | 'tower_missing';
}

export interface FortressDefenseState {
  readonly towerCellId: string;
  readonly x: number;
  readonly y: number;
  readonly defenderCountryId: string;
  readonly successfulDefenses: number;
  /** Base defense probability multiplied by this value; reset to 1 after six idle turns. */
  readonly nextDefenseChanceMultiplier: number;
  readonly lastAttemptTurn: number;
}

export interface TowerCoordinate {
  readonly x: number;
  readonly y: number;
}

/** The archived castle rule refers to neighbouring cells; orthogonal army moves are controlled by the 8-cell ring. */
export function isWithinTowerControlRadius(
  x: number,
  y: number,
  towerX: number,
  towerY: number,
): boolean {
  return Math.max(Math.abs(x - towerX), Math.abs(y - towerY)) === 1;
}

export function isSameCoordinate(left: TowerCoordinate, right: TowerCoordinate): boolean {
  return left.x === right.x && left.y === right.y;
}

/**
 * Once an army is inside an enemy tower's adjacent ring it may only step back
 * to the cell it came from, or enter the tower cell itself. It cannot move
 * sideways through the ring or go around the tower.
 */
export function canMoveWithinTowerControl(
  current: TowerCoordinate,
  next: TowerCoordinate,
  backtrack: TowerCoordinate | null,
  tower: TowerCoordinate,
  isDestination: boolean,
): boolean {
  if (isSameCoordinate(next, tower)) return isDestination;
  if (!isWithinTowerControlRadius(current.x, current.y, tower.x, tower.y)) return true;
  if (backtrack !== null) return isSameCoordinate(next, backtrack);
  return !isWithinTowerControlRadius(next.x, next.y, tower.x, tower.y);
}

export function registerFortressSiegeAttempt(
  previous: FortressDefenseState | undefined,
  input: {
    readonly towerCellId: string;
    readonly x: number;
    readonly y: number;
    readonly defenderCountryId: string;
    readonly turnNumber: number;
  },
): FortressDefenseState {
  const hasRestedForSeason =
    previous !== undefined && input.turnNumber - previous.lastAttemptTurn >= 6;
  const successfulDefenses = hasRestedForSeason ? 0 : (previous?.successfulDefenses ?? 0);
  return {
    towerCellId: input.towerCellId,
    x: input.x,
    y: input.y,
    defenderCountryId: input.defenderCountryId,
    successfulDefenses,
    nextDefenseChanceMultiplier: Math.pow(0.5, successfulDefenses),
    lastAttemptTurn: input.turnNumber,
  };
}

export function registerFortressDefenseSuccess(
  previous: FortressDefenseState,
  turnNumber: number,
): FortressDefenseState {
  const hasRestedForSeason = turnNumber - previous.lastAttemptTurn >= 6;
  const successfulDefenses = (hasRestedForSeason ? 0 : previous.successfulDefenses) + 1;
  return {
    ...previous,
    successfulDefenses,
    nextDefenseChanceMultiplier: Math.pow(0.5, successfulDefenses),
    lastAttemptTurn: turnNumber,
  };
}
