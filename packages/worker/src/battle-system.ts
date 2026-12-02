import type { RandomSource } from '@paper-wars/domain';
import {
  getCombatUnitDefinition,
  getCombatUnitStats,
  type ArmyState,
  type CombatUnitType,
  type GeneralState,
  type RecruitedUnitState,
} from './unit-catalog.js';

export type BattleStatus = 'active' | 'completed';

export interface BattleSideState {
  readonly countryId: string;
  readonly armyId: string;
  readonly initialMorale: number;
  readonly currentMorale: number;
  readonly passedThresholds: readonly number[];
  readonly fledAtThreshold: number | null;
  readonly activeAbilityUsed: boolean;
}

export interface BattleState {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly startedAtTurn: number;
  readonly lastRoundTurn: number | null;
  readonly round: number;
  readonly status: BattleStatus;
  readonly defenderArmyId: string;
  readonly sides: readonly [BattleSideState, BattleSideState];
  readonly winnerCountryId?: string | null;
  readonly completedAtTurn?: number | null;
  readonly completionReason?: string;
  readonly lastReport?: Readonly<Record<string, unknown>>;
}

export interface BattleCommand {
  readonly battleId: string;
  readonly countryId: string;
  readonly armyId: string;
  readonly targets?: Readonly<Record<string, number>>;
  readonly activeAbilityId?: string;
}

export interface BattleCountryState {
  readonly id: string;
  units: RecruitedUnitState[];
  generals: GeneralState[];
  armies: ArmyState[];
  readonly cells: ReadonlyArray<{
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly buildingType: string | null;
    readonly structureType?: string | null;
  }>;
}

export interface BattlePhaseEvent {
  readonly orderId: string;
  readonly countryId: string;
  readonly type: string;
  readonly payload: Readonly<Record<string, unknown>>;
}

export interface BattlePhaseResult {
  readonly battles: readonly BattleState[];
  readonly battleReports: readonly Readonly<Record<string, unknown>>[];
  readonly events: readonly BattlePhaseEvent[];
}

export interface GeneralAbilityDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly kind: 'passive' | 'active';
}

export const GENERAL_PASSIVE_ABILITIES: readonly GeneralAbilityDefinition[] = [
  {
    id: 'field_tactician',
    name: 'Полевой тактик',
    description: 'Все юниты генерала получают +1 к инициативе.',
    kind: 'passive',
  },
  {
    id: 'armorer',
    name: 'Мастер снабжения',
    description: 'Все юниты получают +1 к броне.',
    kind: 'passive',
  },
  {
    id: 'evasive_doctrine',
    name: 'Манёвренная доктрина',
    description: 'Все юниты получают +1 грань уклонения (максимум 5).',
    kind: 'passive',
  },
  {
    id: 'aggressive_doctrine',
    name: 'Агрессивная доктрина',
    description: 'Все юниты получают +1 к атаке.',
    kind: 'passive',
  },
  {
    id: 'iron_will',
    name: 'Железная воля',
    description: 'На проверках морали вероятность бегства уменьшается на одну грань кубика.',
    kind: 'passive',
  },
  {
    id: 'field_medic',
    name: 'Полевой лекарь',
    description: 'После атаки своей стороны каждый раненый юнит восстанавливает 1 HP.',
    kind: 'passive',
  },
];

export const GENERAL_ACTIVE_ABILITIES: readonly GeneralAbilityDefinition[] = [
  {
    id: 'war_cry',
    name: 'Боевой клич',
    description: 'Один раз за бой результат d6 всех атак этого раунда увеличивается на 1.',
    kind: 'active',
  },
  {
    id: 'flanking',
    name: 'Обходной манёвр',
    description: 'Один раз за бой уклонение противника в этом раунде уменьшается на 1.',
    kind: 'active',
  },
  {
    id: 'coordinated_volley',
    name: 'Согласованный залп',
    description: 'Один раз за бой каждый лучник совершает дополнительную атаку в этом раунде.',
    kind: 'active',
  },
  {
    id: 'rally',
    name: 'Сплотить ряды',
    description: 'Один раз за бой восстанавливает до 2 HP у наиболее раненого бойца.',
    kind: 'active',
  },
  {
    id: 'armor_breaker',
    name: 'Сокрушительный натиск',
    description: 'Один раз за бой атаки этого раунда игнорируют 1 единицу брони.',
    kind: 'active',
  },
  {
    id: 'precision_orders',
    name: 'Точный приказ',
    description: 'Один раз за бой все атаки этого раунда получают +2 к атаке.',
    kind: 'active',
  },
];

const PASSIVE_BY_ID = new Map(GENERAL_PASSIVE_ABILITIES.map((ability) => [ability.id, ability]));
const ACTIVE_BY_ID = new Map(GENERAL_ACTIVE_ABILITIES.map((ability) => [ability.id, ability]));

export function getGeneralAbility(id: string | null | undefined): GeneralAbilityDefinition | null {
  if (!id) return null;
  return PASSIVE_BY_ID.get(id) ?? ACTIVE_BY_ID.get(id) ?? null;
}

export function assignGeneralAbilities(
  random: RandomSource,
  drawScope: string,
): { readonly passiveAbilityId: string; readonly activeAbilityId: string } {
  const passiveIndex = random.uniform(
    'general',
    drawScope + ':passive-ability',
    0,
    GENERAL_PASSIVE_ABILITIES.length - 1,
  );
  const activeIndex = random.uniform(
    'general',
    drawScope + ':active-ability',
    0,
    GENERAL_ACTIVE_ABILITIES.length - 1,
  );
  return {
    passiveAbilityId: GENERAL_PASSIVE_ABILITIES[passiveIndex]!.id,
    activeAbilityId: GENERAL_ACTIVE_ABILITIES[activeIndex]!.id,
  };
}

const MORALE_THRESHOLDS = [50, 40, 30, 20, 10] as const;
const FLEE_ON_D6: Readonly<Record<number, number>> = {
  50: 2,
  40: 3,
  30: 4,
  20: 5,
  10: 5,
};

function stableBattleId(value: string): string {
  const chars = Array.from(value).reduce(
    (hash, character) => Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0,
    2166136261,
  );
  const second = Math.imul(chars ^ 0x9e3779b9, 2246822519) >>> 0;
  const third = Math.imul(second ^ 0x85ebca6b, 3266489917) >>> 0;
  const fourth = Math.imul(third ^ 0xc2b2ae35, 668265263) >>> 0;
  const hex = [chars, second, third, fourth]
    .map((part) => part.toString(16).padStart(8, '0'))
    .join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    '5' + hex.slice(13, 16),
    ((Number.parseInt(hex[16]!, 16) & 3) | 8).toString(16) + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join('-');
}

function aliveUnits(country: BattleCountryState, army: ArmyState): RecruitedUnitState[] {
  const ids = new Set(army.unitIds);
  return country.units
    .filter((unit) => ids.has(unit.id) && unit.currentHealth > 0)
    .sort((left, right) => left.id.localeCompare(right.id));
}

function scienceFor(country: BattleCountryState): number {
  return Math.min(6, country.cells.filter((cell) => cell.buildingType === 'science').length);
}

function statsFor(country: BattleCountryState, unit: RecruitedUnitState) {
  const required = getCombatUnitDefinition(unit.type).requiredScience;
  return getCombatUnitStats(unit.type, Math.max(required, scienceFor(country)));
}

function findArmy(country: BattleCountryState, armyId: string): ArmyState | undefined {
  return country.armies.find((army) => army.id === armyId);
}

function sideFor(battle: BattleState, armyId: string): BattleSideState | undefined {
  return battle.sides.find((side) => side.armyId === armyId);
}

function getGeneral(country: BattleCountryState, army: ArmyState): GeneralState | undefined {
  return army.generalId
    ? country.generals.find((general) => general.id === army.generalId)
    : undefined;
}

function isRetreatProtected(army: ArmyState, turnNumber: number): boolean {
  return (
    (army.fledUntilTurn !== undefined && army.fledUntilTurn >= turnNumber) ||
    army.retreatTargetX !== undefined ||
    army.retreatTargetY !== undefined
  );
}

function makeSide(country: BattleCountryState, army: ArmyState): BattleSideState {
  const initialMorale = aliveUnits(country, army).length;
  return {
    countryId: country.id,
    armyId: army.id,
    initialMorale,
    currentMorale: initialMorale,
    passedThresholds: [],
    fledAtThreshold: null,
    activeAbilityUsed: false,
  };
}

function event(
  battleId: string,
  turnNumber: number,
  countryId: string,
  type: string,
  payload: Readonly<Record<string, unknown>>,
): BattlePhaseEvent {
  return {
    orderId: 'battle:' + battleId + ':turn:' + String(turnNumber) + ':' + countryId + ':' + type,
    countryId,
    type,
    payload: { battleId, turnNumber, ...payload },
  };
}

function getTargetLine(
  attackerCountry: BattleCountryState,
  attacker: RecruitedUnitState,
  targetUnits: readonly RecruitedUnitState[],
  targetCountry: BattleCountryState,
  requestedLine: number | undefined,
): number | null {
  if (targetUnits.length === 0) return null;
  const availableLines = [
    ...new Set(targetUnits.map((unit) => statsFor(targetCountry, unit).line)),
  ].sort((left, right) => left - right);
  const attackerStats = statsFor(attackerCountry, attacker);
  // First-line units attack the nearest occupied line. Ranged and cavalry units
  // may select only a line listed for their current combat-unit definition.
  if (attackerStats.line === 1) return availableLines[0] ?? null;
  const allowed = attackerStats.targetableLines.filter((line) => availableLines.includes(line));
  if (allowed.length === 0) return availableLines[0] ?? null;
  return requestedLine !== undefined && allowed.includes(requestedLine)
    ? requestedLine
    : allowed[0]!;
}

function passiveId(general: GeneralState | undefined): string | null {
  return general?.passiveAbilityId ?? null;
}

function passiveAttackBonus(id: string | null): number {
  return id === 'aggressive_doctrine' ? 1 : 0;
}
function passiveArmorBonus(id: string | null): number {
  return id === 'armorer' ? 1 : 0;
}
function passiveEvasionBonus(id: string | null): number {
  return id === 'evasive_doctrine' ? 1 : 0;
}
function passiveInitiativeBonus(id: string | null): number {
  return id === 'field_tactician' ? 1 : 0;
}
function passiveMoraleReduction(id: string | null): number {
  return id === 'iron_will' ? 1 : 0;
}

function targetLineForCommand(
  type: CombatUnitType,
  targets: Readonly<Record<string, number>> | undefined,
): number | undefined {
  const value = targets?.[type];
  return Number.isSafeInteger(value) && value !== undefined ? value : undefined;
}

function commandFor(
  commands: readonly BattleCommand[],
  battleId: string,
  countryId: string,
  armyId: string,
): BattleCommand | undefined {
  return commands.find(
    (command) =>
      command.battleId === battleId && command.countryId === countryId && command.armyId === armyId,
  );
}

function groupUnitsByType(
  units: readonly RecruitedUnitState[],
): Map<CombatUnitType, RecruitedUnitState[]> {
  const groups = new Map<CombatUnitType, RecruitedUnitState[]>();
  for (const unit of units) {
    const group = groups.get(unit.type) ?? [];
    group.push(unit);
    groups.set(unit.type, group);
  }
  for (const group of groups.values()) group.sort((left, right) => left.id.localeCompare(right.id));
  return groups;
}

function moraleCheck(
  battle: BattleState,
  side: BattleSideState,
  country: BattleCountryState,
  army: ArmyState,
  general: GeneralState | undefined,
  turnNumber: number,
  round: number,
  random: RandomSource,
): {
  readonly side: BattleSideState;
  readonly fled: boolean;
  readonly threshold?: number;
  readonly roll?: number;
} {
  const currentMorale = aliveUnits(country, army).length;
  let updated: BattleSideState = { ...side, currentMorale };
  const passed = new Set(side.passedThresholds);
  const fleeLimitAdjustment = passiveMoraleReduction(passiveId(general));

  for (const threshold of MORALE_THRESHOLDS) {
    if (passed.has(threshold)) continue;
    if (BigInt(currentMorale) * 100n > BigInt(side.initialMorale) * BigInt(threshold)) continue;

    const roll = random.uniform(
      'battle',
      battle.id +
        ':turn:' +
        turnNumber +
        ':round:' +
        round +
        ':morale:' +
        army.id +
        ':' +
        threshold,
      1,
      6,
    );
    const fleeLimit = Math.max(0, FLEE_ON_D6[threshold]! - fleeLimitAdjustment);
    if (roll <= fleeLimit) {
      updated = { ...updated, fledAtThreshold: threshold };
      return { side: updated, fled: true, threshold, roll };
    }
    passed.add(threshold);
    updated = { ...updated, passedThresholds: [...passed].sort((a, b) => b - a) };
  }
  return { side: updated, fled: false };
}

function retreatLossCount(roll: number): number {
  if (roll <= 2) return 0;
  if (roll <= 5) return roll;
  return 6;
}

function chooseRetreatLosses(
  battle: BattleState,
  army: ArmyState,
  units: readonly RecruitedUnitState[],
  turnNumber: number,
  round: number,
  random: RandomSource,
  lossCount: number,
): string[] {
  const candidates = units.map((unit) => unit.id).sort();
  const losses: string[] = [];
  const count = Math.min(lossCount, candidates.length);
  for (let index = 0; index < count; index += 1) {
    const selected = random.uniform(
      'battle',
      battle.id +
        ':turn:' +
        turnNumber +
        ':round:' +
        round +
        ':retreat-loss:' +
        army.id +
        ':' +
        index,
      0,
      candidates.length - 1,
    );
    const [unitId] = candidates.splice(selected, 1);
    if (unitId) losses.push(unitId);
  }
  return losses;
}

function retreatTarget(country: BattleCountryState, army: ArmyState): { x: number; y: number } {
  const capital = country.cells.find((cell) => cell.buildingType === 'capital');
  if (capital) return { x: capital.x, y: capital.y };
  return { x: army.x, y: army.y };
}

function completeBattle(
  battle: BattleState,
  turnNumber: number,
  winnerCountryId: string | null,
  reason: string,
): BattleState {
  return {
    ...battle,
    status: 'completed',
    winnerCountryId,
    completedAtTurn: turnNumber,
    completionReason: reason,
    lastRoundTurn: turnNumber,
    round: battle.round + 1,
  };
}

function applyRetreat(
  battle: BattleState,
  losingCountry: BattleCountryState,
  winningCountry: BattleCountryState,
  losingArmy: ArmyState,
  winningArmy: ArmyState,
  turnNumber: number,
  round: number,
  random: RandomSource,
): {
  readonly army: ArmyState | null;
  readonly losses: readonly string[];
  readonly retreatRoll: number;
  readonly capturedGeneral: GeneralState | null;
} {
  const retreatRoll = random.uniform(
    'battle',
    battle.id + ':turn:' + turnNumber + ':round:' + round + ':retreat-result:' + losingArmy.id,
    1,
    6,
  );
  const retreatCount = retreatLossCount(retreatRoll);
  const units = aliveUnits(losingCountry, losingArmy);
  const losses = chooseRetreatLosses(
    battle,
    losingArmy,
    units,
    turnNumber,
    round,
    random,
    retreatCount,
  );
  losingCountry.units = losingCountry.units.filter((unit) => !losses.includes(unit.id));
  const remainingIds = losingArmy.unitIds.filter((unitId) => !losses.includes(unitId));
  const target = retreatTarget(losingCountry, losingArmy);
  let capturedGeneral: GeneralState | null = null;

  if (retreatRoll === 6 && losingArmy.generalId) {
    const general = losingCountry.generals.find(
      (candidate) => candidate.id === losingArmy.generalId,
    );
    if (general) {
      losingCountry.generals = losingCountry.generals.filter(
        (candidate) => candidate.id !== general.id,
      );
      capturedGeneral = {
        ...general,
        barracksCellId: winningArmy.barracksCellId,
        barracksX:
          winningCountry.cells.find((cell) => cell.id === winningArmy.barracksCellId)?.x ??
          winningArmy.x,
        barracksY:
          winningCountry.cells.find((cell) => cell.id === winningArmy.barracksCellId)?.y ??
          winningArmy.y,
        armyId: null,
        capturedFromCountryId: losingCountry.id,
        capturedAtTurn: turnNumber,
      };
      winningCountry.generals = [...winningCountry.generals, capturedGeneral];
    }
  }

  const survivors = remainingIds.length;
  const updatedArmy: ArmyState | null =
    survivors === 0
      ? null
      : {
          ...losingArmy,
          unitIds: remainingIds,
          generalId: retreatRoll === 6 ? null : losingArmy.generalId,
          fledUntilTurn: turnNumber + 2,
          retreatTargetX: target.x,
          retreatTargetY: target.y,
        };
  if (updatedArmy === null) {
    losingCountry.armies = losingCountry.armies.filter((army) => army.id !== losingArmy.id);
  } else {
    losingCountry.armies = losingCountry.armies.map((army) =>
      army.id === losingArmy.id ? updatedArmy : army,
    );
  }
  return { army: updatedArmy, losses, retreatRoll, capturedGeneral };
}

function resolveSideAttack(
  battle: BattleState,
  attackerCountry: BattleCountryState,
  attackerArmy: ArmyState,
  defenderCountry: BattleCountryState,
  defenderArmy: ArmyState,
  command: BattleCommand | undefined,
  turnNumber: number,
  round: number,
  random: RandomSource,
  passive: string | null,
  active: string | null,
  incomingEvasionPenalty: number,
): { readonly attacks: readonly Readonly<Record<string, unknown>>[]; readonly killed: number } {
  const attacks: Array<Readonly<Record<string, unknown>>> = [];
  const before = aliveUnits(defenderCountry, defenderArmy).length;
  const attackerUnits = aliveUnits(attackerCountry, attackerArmy);
  const groups = groupUnitsByType(attackerUnits);
  const types = [...groups.keys()].sort((left, right) => {
    const leftInitiative =
      getCombatUnitStats(
        left,
        Math.max(getCombatUnitDefinition(left).requiredScience, scienceFor(attackerCountry)),
      ).initiative + passiveInitiativeBonus(passive);
    const rightInitiative =
      getCombatUnitStats(
        right,
        Math.max(getCombatUnitDefinition(right).requiredScience, scienceFor(attackerCountry)),
      ).initiative + passiveInitiativeBonus(passive);
    return rightInitiative - leftInitiative || left.localeCompare(right);
  });

  for (const type of types) {
    const definition = getCombatUnitDefinition(type);
    const typeUnits = groups.get(type) ?? [];
    const unitStats = getCombatUnitStats(
      type,
      Math.max(definition.requiredScience, scienceFor(attackerCountry)),
    );
    const targetLine = targetLineForCommand(type, command?.targets);
    for (const attackerUnit of typeUnits) {
      if (!attackerCountry.units.some((unit) => unit.id === attackerUnit.id)) continue;
      const currentDefenders = aliveUnits(defenderCountry, defenderArmy);
      if (currentDefenders.length === 0) break;
      const line = getTargetLine(
        attackerCountry,
        attackerUnit,
        currentDefenders,
        defenderCountry,
        targetLine,
      );
      if (line === null) continue;
      const target = currentDefenders.find(
        (unit) =>
          getCombatUnitStats(
            unit.type,
            Math.max(
              getCombatUnitDefinition(unit.type).requiredScience,
              scienceFor(defenderCountry),
            ),
          ).line === line,
      );
      if (!target) continue;
      const targetStats = getCombatUnitStats(
        target.type,
        Math.max(getCombatUnitDefinition(target.type).requiredScience, scienceFor(defenderCountry)),
      );
      const rolls = active === 'coordinated_volley' && type === 'archer' ? 2 : 1;
      for (let attackIndex = 0; attackIndex < rolls; attackIndex += 1) {
        const d6 = random.uniform(
          'battle',
          battle.id +
            ':turn:' +
            turnNumber +
            ':round:' +
            round +
            ':attack:' +
            attackerArmy.id +
            ':' +
            attackerUnit.id +
            ':' +
            attackIndex,
          1,
          6,
        );
        const evasion = Math.max(
          0,
          Math.min(
            5,
            targetStats.evasionFaces +
              targetStats.opponentEvasionBonusWhenAttacking +
              passiveEvasionBonus(passiveId(getGeneral(defenderCountry, defenderArmy))) -
              incomingEvasionPenalty,
          ),
        );
        const attackRoll = d6 + (active === 'precision_orders' ? 1 : 0);
        const hit = attackRoll > evasion;
        const attackPower =
          unitStats.attack + passiveAttackBonus(passive) + (active === 'war_cry' ? 2 : 0);
        const armor = Math.max(
          0,
          targetStats.armor +
            passiveArmorBonus(passiveId(getGeneral(defenderCountry, defenderArmy))) -
            (active === 'armor_breaker' ? 1 : 0),
        );
        const damage = hit ? Math.max(0, attackPower - armor) : 0;
        const remainingHealth = Math.max(0, target.currentHealth - damage);
        defenderCountry.units = defenderCountry.units.map((unit) =>
          unit.id === target.id ? { ...unit, currentHealth: remainingHealth } : unit,
        );
        if (remainingHealth === 0) {
          defenderCountry.units = defenderCountry.units.filter((unit) => unit.id !== target.id);
          defenderCountry.armies = defenderCountry.armies.map((army) =>
            army.id === defenderArmy.id
              ? { ...army, unitIds: army.unitIds.filter((id) => id !== target.id) }
              : army,
          );
        }
        attacks.push({
          attackerUnitId: attackerUnit.id,
          attackerType: type,
          targetUnitId: target.id,
          targetType: target.type,
          d6,
          attackRoll,
          evasionFaces: evasion,
          hit,
          damage,
          remainingHealth,
        });
        if (remainingHealth === 0) break;
      }
    }
  }

  const after = aliveUnits(defenderCountry, defenderArmy).length;
  return { attacks, killed: Math.max(0, before - after) };
}

function updateBattleSide(
  battle: BattleState,
  armyId: string,
  change: Partial<BattleSideState>,
): BattleState {
  const sides = battle.sides.map((side) =>
    side.armyId === armyId ? { ...side, ...change } : side,
  ) as [BattleSideState, BattleSideState];
  return { ...battle, sides };
}

export function advanceRetreatingArmies(input: {
  readonly countries: BattleCountryState[];
  readonly terrain: string;
  readonly width: number;
  readonly height: number;
  readonly turnNumber: number;
  readonly season: 'spring' | 'summer' | 'autumn' | 'winter';
}): void {
  const { countries, terrain, width, height, turnNumber, season } = input;
  const owners = new Map<string, string>();
  for (const country of countries) {
    for (const cell of country.cells) owners.set(cell.x + ',' + cell.y, country.id);
  }

  const costAt = (x: number, y: number): number => {
    const code = terrain[y * width + x];
    if (code !== 'l' && code !== 'w' && code !== 'r') return Number.POSITIVE_INFINITY;
    const isWater = code !== 'l';
    const bridge =
      isWater &&
      countries.some((country) =>
        country.cells.some(
          (cell) =>
            cell.x === x &&
            cell.y === y &&
            (cell.structureType === 'bridge' || cell.buildingType === 'bridge'),
        ),
      );
    if (isWater) return season === 'winter' || bridge ? 1 : 2;
    return season === 'winter' ? 2 : 1;
  };

  for (const country of countries) {
    country.armies = country.armies.map((army) => {
      if (army.retreatTargetX === undefined || army.retreatTargetY === undefined) {
        if (army.fledUntilTurn !== undefined && army.fledUntilTurn < turnNumber) {
          const { fledUntilTurn: _fledUntilTurn, ...ready } = army;
          return ready;
        }
        return army;
      }
      const targetKey = army.retreatTargetX + ',' + army.retreatTargetY;
      if (army.x === army.retreatTargetX && army.y === army.retreatTargetY) {
        const {
          retreatTargetX: _retreatTargetX,
          retreatTargetY: _retreatTargetY,
          ...arrived
        } = army;
        return arrived;
      }

      const startKey = army.x + ',' + army.y;
      const distances = new Map<string, number>([[startKey, 0]]);
      const paths = new Map<string, Array<{ x: number; y: number }>>([[startKey, []]]);
      const queue = [{ x: army.x, y: army.y, cost: 0 }];
      const directions = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
      while (queue.length > 0) {
        queue.sort((left, right) => left.cost - right.cost);
        const current = queue.shift()!;
        const currentKey = current.x + ',' + current.y;
        if (current.cost !== distances.get(currentKey)) continue;
        if (currentKey === targetKey) break;
        for (const [dx, dy] of directions) {
          const x = current.x + dx!;
          const y = current.y + dy!;
          if (x < 0 || y < 0 || x >= width || y >= height) continue;
          const key = x + ',' + y;
          const owner = owners.get(key);
          if (owner !== undefined && owner !== country.id) continue;
          const occupied = countries.some((candidate) =>
            candidate.armies.some(
              (other) => other.id !== army.id && other.x === x && other.y === y,
            ),
          );
          if (occupied) continue;
          const stepCost = costAt(x, y);
          const nextCost = current.cost + stepCost;
          if (!Number.isFinite(stepCost) || nextCost >= (distances.get(key) ?? Infinity)) continue;
          distances.set(key, nextCost);
          paths.set(key, [...(paths.get(currentKey) ?? []), { x, y }]);
          queue.push({ x, y, cost: nextCost });
        }
      }
      const path = paths.get(targetKey) ?? [];
      let movedCost = 0;
      let nextX = army.x;
      let nextY = army.y;
      for (const point of path) {
        const stepCost = costAt(point.x, point.y);
        if (movedCost + stepCost > army.movementRange) break;
        movedCost += stepCost;
        nextX = point.x;
        nextY = point.y;
      }
      const reached = nextX === army.retreatTargetX && nextY === army.retreatTargetY;
      if (reached) {
        const {
          retreatTargetX: _retreatTargetX,
          retreatTargetY: _retreatTargetY,
          ...arrived
        } = army;
        return { ...arrived, x: nextX, y: nextY };
      }
      return { ...army, x: nextX, y: nextY };
    });
  }
}

export function resolveBattlePhase(input: {
  readonly campaignId: string;
  readonly turnNumber: number;
  readonly countries: BattleCountryState[];
  readonly battles: readonly BattleState[];
  readonly commands: readonly BattleCommand[];
  readonly defenderArmyIds: ReadonlySet<string>;
  readonly random: RandomSource;
}): BattlePhaseResult {
  const { campaignId, turnNumber, countries, commands, defenderArmyIds, random } = input;
  let battles = [...input.battles];
  const events: BattlePhaseEvent[] = [];
  const battleReports: Array<Readonly<Record<string, unknown>>> = [];
  const countriesById = new Map(countries.map((country) => [country.id, country]));

  const armyPairsAtCells = new Map<
    string,
    Array<{ country: BattleCountryState; army: ArmyState }>
  >();
  for (const country of countries) {
    for (const army of country.armies) {
      if (army.unitIds.length === 0 || isRetreatProtected(army, turnNumber)) continue;
      const key = army.x + ',' + army.y;
      const list = armyPairsAtCells.get(key) ?? [];
      list.push({ country, army });
      armyPairsAtCells.set(key, list);
    }
  }

  for (const [coordinate, participants] of armyPairsAtCells) {
    if (participants.length < 2) continue;
    participants.sort((left, right) => left.army.id.localeCompare(right.army.id));
    const engagedArmyIds = new Set(
      battles
        .filter((battle) => battle.status === 'active')
        .flatMap((battle) => battle.sides.map((side) => side.armyId)),
    );
    for (let leftIndex = 0; leftIndex < participants.length; leftIndex += 1) {
      const left = participants[leftIndex]!;
      if (engagedArmyIds.has(left.army.id)) continue;
      for (let rightIndex = leftIndex + 1; rightIndex < participants.length; rightIndex += 1) {
        const right = participants[rightIndex]!;
        if (engagedArmyIds.has(right.army.id)) continue;
        if (left.country.id === right.country.id) continue;
        const pairKey = [left.army.id, right.army.id].sort().join(':');
        if (
          battles.some(
            (battle) =>
              battle.status === 'active' &&
              battle.sides.some((side) => side.armyId === left.army.id) &&
              battle.sides.some((side) => side.armyId === right.army.id),
          )
        ) {
          continue;
        }
        const [xText, yText] = coordinate.split(',');
        const x = Number(xText);
        const y = Number(yText);
        const preferredDefender = defenderArmyIds.has(left.army.id)
          ? left.army.id
          : defenderArmyIds.has(right.army.id)
            ? right.army.id
            : left.army.id;
        const id = stableBattleId(
          'paperwars:battle:' + campaignId + ':' + turnNumber + ':' + coordinate + ':' + pairKey,
        );
        const battle: BattleState = {
          id,
          x,
          y,
          startedAtTurn: turnNumber,
          lastRoundTurn: null,
          round: 0,
          status: 'active',
          defenderArmyId: preferredDefender,
          sides: [makeSide(left.country, left.army), makeSide(right.country, right.army)],
        };
        battles.push(battle);
        engagedArmyIds.add(left.army.id);
        engagedArmyIds.add(right.army.id);
        events.push(
          event(id, turnNumber, left.country.id, 'battle.started', {
            x,
            y,
            attackerArmyId: preferredDefender === left.army.id ? right.army.id : left.army.id,
            defenderArmyId: preferredDefender,
            sides: battle.sides.map((side) => ({
              countryId: side.countryId,
              armyId: side.armyId,
              unitCount: side.initialMorale,
            })),
          }),
          event(id, turnNumber, right.country.id, 'battle.started', {
            x,
            y,
            attackerArmyId: preferredDefender === left.army.id ? right.army.id : left.army.id,
            defenderArmyId: preferredDefender,
            sides: battle.sides.map((side) => ({
              countryId: side.countryId,
              armyId: side.armyId,
              unitCount: side.initialMorale,
            })),
          }),
        );
        battleReports.push({
          battleId: id,
          status: 'started',
          turnNumber,
          x,
          y,
          defenderArmyId: preferredDefender,
          participants: battle.sides.map((side) => ({
            countryId: side.countryId,
            armyId: side.armyId,
            initialMorale: side.initialMorale,
          })),
        });
        break;
      }
    }
  }

  for (const originalBattle of [...battles]) {
    if (
      originalBattle.status !== 'active' ||
      originalBattle.startedAtTurn >= turnNumber ||
      originalBattle.lastRoundTurn === turnNumber
    ) {
      continue;
    }
    let battle = originalBattle;
    const sides = battle.sides.map((side) => ({
      side,
      country: countriesById.get(side.countryId),
      army: countriesById.get(side.countryId)?.armies.find((army) => army.id === side.armyId),
    })) as Array<{
      side: BattleSideState;
      country: BattleCountryState | undefined;
      army: ArmyState | undefined;
    }>;
    if (sides.some((item) => item.country === undefined || item.army === undefined)) {
      battle = completeBattle(battle, turnNumber, null, 'participant_missing');
      battles = battles.map((item) => (item.id === battle.id ? battle : item));
      continue;
    }
    const first = sides[0] as {
      side: BattleSideState;
      country: BattleCountryState;
      army: ArmyState;
    };
    const second = sides[1] as {
      side: BattleSideState;
      country: BattleCountryState;
      army: ArmyState;
    };
    if (
      aliveUnits(first.country, first.army).length === 0 ||
      aliveUnits(second.country, second.army).length === 0
    ) {
      const firstAlive = aliveUnits(first.country, first.army).length > 0;
      battle = completeBattle(
        battle,
        turnNumber,
        firstAlive ? first.country.id : second.country.id,
        'army_destroyed',
      );
      battles = battles.map((item) => (item.id === battle.id ? battle : item));
      continue;
    }

    const round = battle.round + 1;
    const commandByArmy = (armyId: string) => {
      const participant = sides.find((item) => item.army?.id === armyId);
      return commandFor(commands, battle.id, participant?.country?.id ?? '', armyId);
    };
    const firstGeneral = getGeneral(first.country, first.army);
    const secondGeneral = getGeneral(second.country, second.army);
    const firstPassive = passiveId(firstGeneral);
    const secondPassive = passiveId(secondGeneral);
    const firstCommand = commandByArmy(first.army.id);
    const secondCommand = commandByArmy(second.army.id);

    const maxInitiative = (country: BattleCountryState, army: ArmyState, passive: string | null) =>
      aliveUnits(country, army).reduce((max, unit) => {
        const stats = statsFor(country, unit);
        return Math.max(max, stats.initiative + passiveInitiativeBonus(passive));
      }, 0);
    const firstInit = maxInitiative(first.country, first.army, firstPassive);
    const secondInit = maxInitiative(second.country, second.army, secondPassive);
    const firstActsFirst =
      firstInit === secondInit ? battle.defenderArmyId === first.army.id : firstInit > secondInit;
    const order = firstActsFirst ? [first, second] : [second, first];
    const commandsForArmy = new Map<string, BattleCommand | undefined>([
      [first.army.id, firstCommand],
      [second.army.id, secondCommand],
    ]);
    const activeForArmy = new Map<string, string | null>();
    const roundEvasionPenalty = new Map<string, number>();
    for (const participant of order) {
      const general = getGeneral(participant.country, participant.army);
      const abilityId = commandsForArmy.get(participant.army.id)?.activeAbilityId ?? null;
      const side = sideFor(battle, participant.army.id);
      if (
        abilityId &&
        general?.activeAbilityId === abilityId &&
        side &&
        !side.activeAbilityUsed &&
        ACTIVE_BY_ID.has(abilityId)
      ) {
        activeForArmy.set(participant.army.id, abilityId);
        battle = updateBattleSide(battle, participant.army.id, { activeAbilityUsed: true });
        if (abilityId === 'flanking') {
          const enemyId = participant.army.id === first.army.id ? second.army.id : first.army.id;
          roundEvasionPenalty.set(enemyId, 1);
        }
        if (abilityId === 'rally') {
          const wounded = aliveUnits(participant.country, participant.army)
            .filter((unit) => unit.currentHealth < statsFor(participant.country, unit).health)
            .sort(
              (left, right) =>
                left.currentHealth - right.currentHealth || left.id.localeCompare(right.id),
            );
          const healTarget = wounded[0];
          if (healTarget) {
            const maxHealth = statsFor(participant.country, healTarget).health;
            participant.country.units = participant.country.units.map((unit) =>
              unit.id === healTarget.id
                ? { ...unit, currentHealth: Math.min(maxHealth, unit.currentHealth + 2) }
                : unit,
            );
          }
        }
      } else {
        activeForArmy.set(participant.army.id, null);
      }
    }

    const reportActions: Array<Readonly<Record<string, unknown>>> = [];
    let completed = false;
    let winnerCountryId: string | null = null;

    for (const participant of order) {
      if (completed) break;
      const currentArmy = findArmy(participant.country, participant.army.id);
      if (!currentArmy) continue;
      const currentSide = sideFor(battle, currentArmy.id);
      if (!currentSide) continue;
      const general = getGeneral(participant.country, currentArmy);
      const morale = moraleCheck(
        battle,
        currentSide,
        participant.country,
        currentArmy,
        general,
        turnNumber,
        round,
        random,
      );
      battle = updateBattleSide(battle, currentArmy.id, morale.side);
      if (morale.threshold !== undefined) {
        reportActions.push({
          type: 'morale_check',
          countryId: participant.country.id,
          armyId: currentArmy.id,
          threshold: morale.threshold,
          d6: morale.roll,
          fled: morale.fled,
        });
      }
      if (morale.fled) {
        const opponent = participant.army.id === first.army.id ? second : first;
        const currentLosingArmy = findArmy(participant.country, currentArmy.id);
        const currentWinningArmy = findArmy(opponent.country, opponent.army.id);
        if (currentLosingArmy && currentWinningArmy) {
          const retreat = applyRetreat(
            battle,
            participant.country,
            opponent.country,
            currentLosingArmy,
            currentWinningArmy,
            turnNumber,
            round,
            random,
          );
          reportActions.push({
            type: 'retreat',
            countryId: participant.country.id,
            armyId: currentArmy.id,
            d6: retreat.retreatRoll,
            lostUnitIds: retreat.losses,
            capturedGeneralId: retreat.capturedGeneral?.id ?? null,
            retreatTarget: retreat.army
              ? { x: retreat.army.retreatTargetX, y: retreat.army.retreatTargetY }
              : null,
          });
        }
        winnerCountryId = opponent.country.id;
        completed = true;
        break;
      }

      const opposing = participant.army.id === first.army.id ? second : first;
      const command = commandsForArmy.get(currentArmy.id);
      if (general === undefined || command !== undefined) {
        const attacks = resolveSideAttack(
          battle,
          participant.country,
          currentArmy,
          opposing.country,
          opposing.army,
          command,
          turnNumber,
          round,
          random,
          passiveId(general),
          activeForArmy.get(currentArmy.id) ?? null,
          roundEvasionPenalty.get(opposing.army.id) ?? 0,
        );
        reportActions.push(
          ...attacks.attacks.map((attack) => ({
            type: 'attack',
            countryId: participant.country.id,
            armyId: currentArmy.id,
            ...attack,
          })),
        );
        if (passiveId(general) === 'field_medic') {
          const wounded = aliveUnits(participant.country, currentArmy).filter(
            (unit) => unit.currentHealth < statsFor(participant.country, unit).health,
          );
          participant.country.units = participant.country.units.map((unit) =>
            wounded.some((item) => item.id === unit.id)
              ? {
                  ...unit,
                  currentHealth: Math.min(
                    statsFor(participant.country, unit).health,
                    unit.currentHealth + 1,
                  ),
                }
              : unit,
          );
        }
      } else {
        reportActions.push({
          type: 'hold',
          countryId: participant.country.id,
          armyId: currentArmy.id,
          reason: 'player_command_missing',
        });
      }

      const remainingDefenders = aliveUnits(opposing.country, opposing.army).length;
      const remainingAttackers = aliveUnits(participant.country, currentArmy).length;
      if (remainingDefenders === 0 || remainingAttackers === 0) {
        winnerCountryId = remainingAttackers > 0 ? participant.country.id : opposing.country.id;
        completed = true;
        break;
      }
    }

    const firstRemaining = findArmy(first.country, first.army.id);
    const secondRemaining = findArmy(second.country, second.army.id);
    if (
      !completed &&
      (!firstRemaining ||
        !secondRemaining ||
        aliveUnits(first.country, firstRemaining).length === 0 ||
        aliveUnits(second.country, secondRemaining).length === 0)
    ) {
      winnerCountryId =
        firstRemaining && aliveUnits(first.country, firstRemaining).length > 0
          ? first.country.id
          : secondRemaining && aliveUnits(second.country, secondRemaining).length > 0
            ? second.country.id
            : null;
      completed = true;
    }

    const sideUpdates = battle.sides.map((side) => {
      const country = countriesById.get(side.countryId)!;
      const army = findArmy(country, side.armyId);
      return {
        ...side,
        currentMorale: army ? aliveUnits(country, army).length : 0,
      };
    }) as [BattleSideState, BattleSideState];
    battle = { ...battle, sides: sideUpdates };
    const completedBattle = completed
      ? completeBattle(battle, turnNumber, winnerCountryId, 'battle_resolved')
      : {
          ...battle,
          round,
          lastRoundTurn: turnNumber,
        };
    const report = {
      battleId: battle.id,
      turnNumber,
      round,
      x: battle.x,
      y: battle.y,
      status: completed ? 'completed' : 'active',
      winnerCountryId,
      actions: reportActions,
      participants: battle.sides.map((side) => {
        const country = countriesById.get(side.countryId)!;
        const army = findArmy(country, side.armyId);
        return {
          countryId: side.countryId,
          armyId: side.armyId,
          unitsRemaining: army ? aliveUnits(country, army).length : 0,
          morale: sideFor(completedBattle, side.armyId)?.currentMorale ?? 0,
          passedThresholds: sideFor(completedBattle, side.armyId)?.passedThresholds ?? [],
          fledAtThreshold: sideFor(completedBattle, side.armyId)?.fledAtThreshold ?? null,
          activeAbilityUsed: sideFor(completedBattle, side.armyId)?.activeAbilityUsed ?? false,
        };
      }),
    };
    const battleWithReport = { ...completedBattle, lastReport: report };
    battles = battles.map((item) => (item.id === battle.id ? battleWithReport : item));
    battleReports.push(report);
    for (const side of battle.sides) {
      events.push(event(battle.id, turnNumber, side.countryId, 'battle.round', report));
      if (completed) {
        events.push(
          event(battle.id, turnNumber, side.countryId, 'battle.completed', {
            battleId: battle.id,
            winnerCountryId,
            x: battle.x,
            y: battle.y,
          }),
        );
      }
    }
  }

  return { battles, battleReports, events };
}
