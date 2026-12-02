import type { RandomSource } from '@paper-wars/domain';
import {
  assignGeneralAbilities,
  GENERAL_ACTIVE_ABILITIES,
  GENERAL_PASSIVE_ABILITIES,
  resolveBattlePhase,
  type ArmyState,
  type BattleCountryState,
  type BattleState,
  type CombatUnitType,
  type RecruitedUnitState,
} from '@paper-wars/worker';
import { describe, expect, it } from 'vitest';

const campaignId = '10000000-0000-4000-8000-000000000001';

function createRandom(
  valueForDraw: (domain: string, drawId: string) => number = () => 6,
): RandomSource {
  return {
    context: { campaignId, turnNumber: 1, rngVersion: 'rng-v1' },
    uniform(domain, drawId, min, max) {
      return Math.max(min, Math.min(max, valueForDraw(domain, drawId)));
    },
    weighted<T>(
      _domain: string,
      _drawId: string,
      outcomes: readonly { readonly id: string; readonly weight: number; readonly value: T }[],
    ): T {
      const first = outcomes[0];
      if (!first) throw new Error('Weighted draws require at least one outcome');
      return first.value;
    },
  };
}

function createArmy(
  id: string,
  unitCount: number,
  x: number,
  y: number,
): { readonly army: ArmyState; readonly units: RecruitedUnitState[] } {
  const unitIds = Array.from(
    { length: unitCount },
    (_, index) => id + '-unit-' + String(index + 1),
  );
  const army: ArmyState = {
    id,
    name: id,
    generalId: null,
    unitIds,
    barracksCellId: id + '-barracks',
    x,
    y,
    size:
      unitCount <= 10 ? 'light' : unitCount <= 20 ? 'medium' : unitCount <= 30 ? 'heavy' : 'huge',
    romanNumeral: unitCount <= 10 ? 'I' : unitCount <= 20 ? 'II' : unitCount <= 30 ? 'III' : 'IV',
    movementRange: unitCount <= 10 ? 7 : unitCount <= 20 ? 5 : unitCount <= 30 ? 3 : 1,
    formedAtTurn: 1,
  };
  const units = unitIds.map((unitId) => ({
    id: unitId,
    type: 'swordsman' as CombatUnitType,
    barracksCellId: army.barracksCellId,
    barracksX: x,
    barracksY: y,
    currentHealth: 2,
    recruitedAtTurn: 1,
    armyId: id,
  }));
  return { army, units };
}

function createCountry(
  id: string,
  armySpecs: ReadonlyArray<readonly [string, number]>,
  options: { readonly health?: number; readonly capital?: boolean } = {},
): BattleCountryState {
  const formations = armySpecs.map(([armyId, count]) => createArmy(armyId, count, 2, 2));
  const armies = formations.map(({ army }) => army);
  const units = formations.flatMap(({ units }) =>
    units.map((unit) => ({ ...unit, currentHealth: options.health ?? unit.currentHealth })),
  );
  return {
    id,
    units,
    generals: [],
    armies,
    cells: options.capital
      ? [{ id: id + '-capital-cell', x: 0, y: 0, buildingType: 'capital' }]
      : [],
  };
}

function createBattle(
  firstCountryId: string,
  firstArmyId: string,
  secondCountryId: string,
  secondArmyId: string,
  defenderArmyId = secondArmyId,
): BattleState {
  return {
    id: 'battle-one',
    x: 2,
    y: 2,
    startedAtTurn: 1,
    lastRoundTurn: null,
    round: 0,
    status: 'active',
    defenderArmyId,
    sides: [
      {
        countryId: firstCountryId,
        armyId: firstArmyId,
        initialMorale: 1,
        currentMorale: 1,
        passedThresholds: [],
        fledAtThreshold: null,
        activeAbilityUsed: false,
      },
      {
        countryId: secondCountryId,
        armyId: secondArmyId,
        initialMorale: 1,
        currentMorale: 1,
        passedThresholds: [],
        fledAtThreshold: null,
        activeAbilityUsed: false,
      },
    ],
  };
}

describe('battle system', () => {
  it('starts engagements only for armies on the exact same cell and does not overlap them', () => {
    const first = createCountry('country-a', [
      ['army-a1', 1],
      ['army-a2', 1],
    ]);
    const second = createCountry('country-b', [
      ['army-b1', 1],
      ['army-b2', 1],
    ]);
    const separate = createCountry('country-c', [['army-c1', 1]]);
    separate.armies[0] = { ...separate.armies[0]!, x: 3, y: 2 };

    const result = resolveBattlePhase({
      campaignId,
      turnNumber: 1,
      countries: [first, second, separate],
      battles: [],
      commands: [],
      defenderArmyIds: new Set(['army-b1', 'army-b2']),
      random: createRandom(),
    });

    expect(result.battles).toHaveLength(2);
    const engagedIds = result.battles.flatMap((battle) => battle.sides.map((side) => side.armyId));
    expect(new Set(engagedIds).size).toBe(4);
    expect(engagedIds).not.toContain('army-c1');
    expect(result.battleReports).toHaveLength(2);
    expect(result.battleReports.every((report) => report['status'] === 'started')).toBe(true);
  });

  it('resolves a round with deterministic attacks and gives the defender initiative on a tie', () => {
    const first = createCountry('country-a', [['army-a', 1]]);
    const second = createCountry('country-b', [['army-b', 1]]);
    const battle = createBattle('country-a', 'army-a', 'country-b', 'army-b');
    const result = resolveBattlePhase({
      campaignId,
      turnNumber: 2,
      countries: [first, second],
      battles: [battle],
      commands: [],
      defenderArmyIds: new Set(),
      random: createRandom(),
    });

    const report = result.battleReports[0];
    const actions = report?.['actions'] as ReadonlyArray<Record<string, unknown>>;
    expect(actions.map((action) => action['countryId'])).toEqual(['country-b', 'country-a']);
    expect(actions.every((action) => action['type'] === 'attack')).toBe(true);
    expect(first.units[0]?.currentHealth).toBe(1);
    expect(second.units[0]?.currentHealth).toBe(1);
    expect(result.battles[0]).toMatchObject({
      status: 'active',
      round: 1,
      lastRoundTurn: 2,
    });
  });

  it('uses the commander active ability only once and applies its combat effect', () => {
    const first = createCountry('country-a', [['army-a', 1]]);
    const second = createCountry('country-b', [['army-b', 1]]);
    first.generals.push({
      id: 'general-a',
      name: 'Commander',
      stars: 2,
      upkeep: 5,
      barracksCellId: 'army-a-barracks',
      barracksX: 2,
      barracksY: 2,
      recruitedAtTurn: 1,
      armyId: 'army-a',
      passiveAbilityId: 'field_tactician',
      activeAbilityId: 'war_cry',
    });
    first.armies[0] = { ...first.armies[0]!, generalId: 'general-a' };
    const battle = createBattle('country-a', 'army-a', 'country-b', 'army-b');
    const result = resolveBattlePhase({
      campaignId,
      turnNumber: 2,
      countries: [first, second],
      battles: [battle],
      commands: [
        {
          battleId: battle.id,
          countryId: 'country-a',
          armyId: 'army-a',
          activeAbilityId: 'war_cry',
        },
      ],
      defenderArmyIds: new Set(),
      random: createRandom(),
    });

    expect(second.units).toHaveLength(0);
    expect(result.battles[0]).toMatchObject({
      status: 'completed',
      sides: [
        { armyId: 'army-a', activeAbilityUsed: true },
        { armyId: 'army-b', activeAbilityUsed: false },
      ],
    });
    const actions = result.battleReports[0]?.['actions'] as ReadonlyArray<Record<string, unknown>>;
    expect(actions).toContainEqual(
      expect.objectContaining({
        type: 'attack',
        countryId: 'country-a',
        damage: 3,
      }),
    );
  });

  it('precision orders adds one to the attack die instead of adding attack damage', () => {
    const first = createCountry('country-a', [['army-a', 1]]);
    const second = createCountry('country-b', [['army-b', 1]]);
    first.generals.push({
      id: 'general-a',
      name: 'Commander',
      stars: 2,
      upkeep: 5,
      barracksCellId: 'army-a-barracks',
      barracksX: 2,
      barracksY: 2,
      recruitedAtTurn: 1,
      armyId: 'army-a',
      passiveAbilityId: 'field_tactician',
      activeAbilityId: 'precision_orders',
    });
    first.armies[0] = { ...first.armies[0]!, generalId: 'general-a' };
    const battle = createBattle('country-a', 'army-a', 'country-b', 'army-b');
    const result = resolveBattlePhase({
      campaignId,
      turnNumber: 2,
      countries: [first, second],
      battles: [battle],
      commands: [
        {
          battleId: battle.id,
          countryId: 'country-a',
          armyId: 'army-a',
          activeAbilityId: 'precision_orders',
        },
      ],
      defenderArmyIds: new Set(),
      random: createRandom(() => 1),
    });

    const actions = result.battleReports[0]?.['actions'] as ReadonlyArray<Record<string, unknown>>;
    expect(actions).toContainEqual(
      expect.objectContaining({
        type: 'attack',
        countryId: 'country-a',
        d6: 1,
        attackRoll: 2,
        hit: true,
        damage: 1,
      }),
    );
  });

  it('assigns real passive and active combat abilities from committed random draws', () => {
    const calls: string[] = [];
    const random = createRandom((domain, drawId) => {
      calls.push(domain + ':' + drawId);
      return 0;
    });
    const abilities = assignGeneralAbilities(random, 'country-a:general:one');

    expect(
      GENERAL_PASSIVE_ABILITIES.some((ability) => ability.id === abilities.passiveAbilityId),
    ).toBe(true);
    expect(
      GENERAL_ACTIVE_ABILITIES.some((ability) => ability.id === abilities.activeAbilityId),
    ).toBe(true);
    expect(calls).toEqual([
      'general:country-a:general:one:passive-ability',
      'general:country-a:general:one:active-ability',
    ]);
  });

  it('checks morale at 50 percent, applies the retreat table and routes the army to its capital', () => {
    const first = createCountry('country-a', [['army-a', 10]], {
      health: 1,
      capital: true,
    });
    const second = createCountry('country-b', [['army-b', 5]]);
    const battle: BattleState = {
      ...createBattle('country-a', 'army-a', 'country-b', 'army-b'),
      sides: [
        {
          countryId: 'country-a',
          armyId: 'army-a',
          initialMorale: 10,
          currentMorale: 10,
          passedThresholds: [],
          fledAtThreshold: null,
          activeAbilityUsed: false,
        },
        {
          countryId: 'country-b',
          armyId: 'army-b',
          initialMorale: 5,
          currentMorale: 5,
          passedThresholds: [],
          fledAtThreshold: null,
          activeAbilityUsed: false,
        },
      ],
    };
    const random = createRandom((domain, drawId) => {
      if (domain === 'battle' && drawId.includes(':morale:')) return 1;
      if (domain === 'battle' && drawId.includes(':retreat-result:')) return 1;
      return 6;
    });
    const result = resolveBattlePhase({
      campaignId,
      turnNumber: 2,
      countries: [first, second],
      battles: [battle],
      commands: [],
      defenderArmyIds: new Set(),
      random,
    });

    const retreat = (
      result.battleReports[0]?.['actions'] as ReadonlyArray<Record<string, unknown>>
    ).find((action) => action['type'] === 'retreat');
    expect(retreat).toMatchObject({ d6: 1, lostUnitIds: [] });
    expect(result.battles[0]).toMatchObject({
      status: 'completed',
      winnerCountryId: 'country-b',
    });
    expect(first.armies[0]).toMatchObject({
      fledUntilTurn: 4,
      retreatTargetX: 0,
      retreatTargetY: 0,
    });
    expect(first.units).toHaveLength(5);
  });
});
