import type { Pool, PoolClient } from 'pg';

export type OfficialSystemType = 'religion' | 'ideology';
export type SocialSystemPolarity = 'positive' | 'negative' | 'neutral';
export type SocialSystemApprovalStatus = 'pending' | 'approved' | 'rejected';
export type SocialSystemReviewDecision = 'approve' | 'reject';
export type StartBuildingType =
  | 'factory'
  | 'factory_level_2'
  | 'field'
  | 'rice_field'
  | 'field_level_2'
  | 'cotton_field'
  | 'textile_workshop'
  | 'textile_workshop_level_2'
  | 'hunter'
  | 'fisher'
  | 'gold_mine'
  | 'capital'
  | 'religious_building'
  | 'science'
  | 'barracks'
  | 'tower';

export interface SocialSystemPrinciple {
  readonly name: string;
  readonly description: string;
  readonly effect?: string;
  readonly polarity: SocialSystemPolarity;
}

export interface CreateSocialSystemInput {
  readonly type: unknown;
  readonly name: unknown;
  readonly principles: unknown;
  readonly emblemDataUrl?: unknown;
}

export interface SocialSystemReviewInput {
  readonly decision: unknown;
  readonly reason?: unknown;
}

export interface PlayerSocialSystemTemplateView {
  readonly id: string;
  readonly type: OfficialSystemType;
  readonly name: string;
  readonly principles: readonly SocialSystemPrinciple[];
  readonly emblemDataUrl: string | null;
  readonly sourceCampaignId: string | null;
  readonly updatedAt: Date;
}

export interface CountryEconomyView {
  readonly turnNumber: number;
  readonly season?: 'spring' | 'summer' | 'autumn' | 'winter';
  readonly year?: number;
  readonly seasonTurn?: number;
  readonly movementMultiplier?: number;
  readonly population: number;
  /** One gold unit per gold mine; treasury income is gold multiplied by population. */
  readonly gold: number;
  readonly income: number;
  readonly initialBuildingUpkeep: number;
  readonly buildingUpkeep: number;
  readonly unitCount: number;
  readonly unitUpkeep: number;
  readonly generalCount?: number;
  readonly generalUpkeep?: number;
  readonly armyMaintenance?: number;
  readonly armyBudget?: number;
  readonly armyBudgetRemaining?: number;
  readonly budgetDeficit: boolean;
  readonly unitMovementAllowed: boolean;
  readonly expenses: number;
  readonly unpaidExpenses: number;
  readonly disabledBuildings: readonly {
    readonly x: number;
    readonly y: number;
    readonly type: string;
    readonly component?: 'building' | 'structure';
    readonly upkeepSaved: number;
  }[];
  readonly food: number;
  readonly foodDemand: number;
  readonly foodShortage: boolean;
  readonly goods: number;
  readonly goodsDemand: number;
  readonly goodsShortage: boolean;
  readonly clothing?: number;
  readonly clothingDemand?: number;
  readonly clothingShortage?: boolean;
  readonly unclothedPopulation?: number;
  readonly cottonFields?: number;
  readonly textileWorkshops?: number;
  readonly floodedCells?: number;
  readonly starvedColonies: number;
  readonly fledColonies: number;
}

export interface CountryProfileView {
  readonly id: string;
  readonly campaignId: string;
  readonly name: string;
  readonly culture: readonly string[];
  readonly government: string;
  readonly flagDataUrl: string | null;
  readonly officialSystem: {
    readonly id: string;
    readonly type: OfficialSystemType;
    readonly name: string;
    readonly principles: readonly SocialSystemPrinciple[];
    readonly emblemDataUrl: string | null;
  };
  readonly territory: {
    readonly centerX: number | null;
    readonly centerY: number | null;
    readonly width: 5;
    readonly height: 5;
  };
  readonly buildings: readonly { readonly type: StartBuildingType; readonly count: number }[];
  readonly residentCount: number;
  readonly economy: CountryEconomyView | null;
}

export interface SocialSystemView {
  readonly id: string;
  readonly campaignId: string;
  readonly type: OfficialSystemType;
  readonly name: string;
  readonly principles: readonly SocialSystemPrinciple[];
  readonly emblemDataUrl: string | null;
  readonly approvalStatus: SocialSystemApprovalStatus;
  readonly reviewReason: string | null;
  readonly createdAt: Date;
}

export interface StartBuildingPlacement {
  readonly type: StartBuildingType;
  /** Horizontal offset inside the 5x5 territory, from 0 through 4. */
  readonly x: number;
  /** Vertical offset inside the 5x5 territory, from 0 through 4. */
  readonly y: number;
}

export type AdditionalBuildingType =
  | 'factory'
  | 'field'
  | 'rice_field'
  | 'field_level_2'
  | 'cotton_field'
  | 'textile_workshop'
  | 'textile_workshop_level_2'
  | 'hunter'
  | 'fisher'
  | 'religious_building'
  | 'science'
  | 'barracks'
  | 'tower';

export interface BuildBuildingInput {
  readonly buildingType: unknown;
  /** Zero-based X offset within the owned 5x5 territory. */
  readonly x: unknown;
  /** Zero-based Y offset within the owned 5x5 territory. */
  readonly y: unknown;
}

export interface BuiltBuilding {
  readonly id: string;
  readonly type: AdditionalBuildingType;
  readonly x: number;
  readonly y: number;
  readonly remainingResidents: number;
  readonly snapshotVersion: number;
}

export interface CreateCountryInput {
  readonly name: unknown;
  /** Center X coordinate of the 5x5 starting territory. */
  readonly spawnX: number;
  /** Center Y coordinate of the 5x5 starting territory. */
  readonly spawnY: number;
  /** ID of a previously created and administrator-approved system. */
  readonly officialSystemId: unknown;
  readonly buildings: ReadonlyArray<StartBuildingPlacement>;
  readonly culture?: unknown;
  readonly government?: unknown;
  readonly flagDataUrl?: unknown;
}

export interface AvailableSocialSystem {
  readonly id: string;
  readonly type: OfficialSystemType;
  readonly name: string;
  readonly originX: number | null;
  readonly originY: number | null;
  readonly principles: readonly SocialSystemPrinciple[];
  readonly emblemDataUrl?: string | null;
}

export interface CampaignMapUnitView {
  readonly id: string;
  readonly type: string;
  readonly barracksCellId: string;
  readonly barracksX: number;
  readonly barracksY: number;
  readonly currentHealth: number;
  readonly recruitedAtTurn: number;
  readonly armyId?: string | null;
}

export interface CampaignMapGeneralView {
  readonly id: string;
  readonly name: string;
  readonly stars: number;
  readonly upkeep: number;
  readonly barracksCellId: string;
  readonly barracksX: number;
  readonly barracksY: number;
  readonly recruitedAtTurn: number;
  readonly armyId?: string | null;
  readonly passiveAbilityId?: string;
  readonly activeAbilityId?: string;
  readonly capturedFromCountryId?: string;
  readonly capturedAtTurn?: number;
}

export interface CampaignMapArmyView {
  readonly id: string;
  readonly name: string;
  readonly generalId: string | null;
  readonly unitIds: readonly string[];
  readonly barracksCellId: string;
  readonly x: number;
  readonly y: number;
  readonly size: 'light' | 'medium' | 'heavy' | 'huge';
  readonly romanNumeral: 'I' | 'II' | 'III' | 'IV';
  readonly movementRange: 7 | 5 | 3 | 1;
  readonly formedAtTurn: number;
  readonly lastMovedFromX?: number;
  readonly lastMovedFromY?: number;
  readonly fledUntilTurn?: number;
  readonly retreatTargetX?: number;
  readonly retreatTargetY?: number;
}

export interface CampaignMapBattleSideView {
  readonly countryId: string;
  readonly armyId: string;
  readonly initialMorale: number;
  readonly currentMorale: number;
  readonly passedThresholds: readonly number[];
  readonly fledAtThreshold: number | null;
  readonly activeAbilityUsed: boolean;
}

export interface CampaignMapBattleView {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly startedAtTurn: number;
  readonly lastRoundTurn: number | null;
  readonly round: number;
  readonly status: 'active' | 'completed';
  readonly defenderArmyId: string;
  readonly sides: readonly [CampaignMapBattleSideView, CampaignMapBattleSideView];
  readonly winnerCountryId?: string | null;
  readonly completedAtTurn?: number | null;
  readonly completionReason?: string;
  readonly lastReport?: Readonly<Record<string, unknown>>;
}

export interface CampaignMapSiegeView {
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
  readonly status: 'active' | 'completed' | 'aborted';
  readonly completedAtTurn?: number;
  readonly completionReason?: string;
}

export interface CampaignMapFortressDefenseView {
  readonly towerCellId: string;
  readonly x: number;
  readonly y: number;
  readonly defenderCountryId: string;
  readonly successfulDefenses: number;
  readonly nextDefenseChanceMultiplier: number;
  readonly lastAttemptTurn: number;
}

export interface CampaignMapCountry {
  readonly id: string;
  readonly name: string;
  /** True only for the country owned by the requesting active member. */
  readonly isMine: boolean;
  readonly flagDataUrl: string | null;
  /** Fixed, independently stored borders for the core territory and every colony. */
  readonly territories: ReadonlyArray<{
    readonly id: string;
    readonly type: 'core' | 'colony';
    readonly centerX: number;
    readonly centerY: number;
    readonly width: number;
    readonly height: number;
  }>;
  readonly units: readonly CampaignMapUnitView[];
  readonly generals: readonly CampaignMapGeneralView[];
  readonly armies: readonly CampaignMapArmyView[];
  readonly cells: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly population: number;
    readonly buildingType: StartBuildingType | null;
    readonly structureType?: 'greenhouse' | 'dam' | 'bridge' | null;
    readonly flooded?: boolean;
  }>;
}

export interface CampaignSpawnReservation {
  readonly centerX: number;
  readonly centerY: number;
  readonly isMine: boolean;
}

export interface AccessibleDiscoveryView {
  readonly id: string;
  readonly type: 'ruins' | 'gold' | 'empty';
  readonly x: number;
  readonly y: number;
  readonly discoveredAtTurn: number;
  /** Visible only to administrators. */
  readonly d100?: number | null;
}

export interface CampaignMapView {
  readonly width: number;
  readonly height: number;
  readonly seed: string;
  readonly turnNumber?: number;
  readonly season?: 'spring' | 'summer' | 'autumn' | 'winter';
  readonly year?: number;
  readonly seasonTurn?: number;
  /** Row-major l/w/r terrain encoding produced by the shared seeded generator. */
  readonly terrain: string;
  readonly countries: readonly CampaignMapCountry[];
  readonly battles: readonly CampaignMapBattleView[];
  readonly sieges?: readonly CampaignMapSiegeView[];
  readonly fortressDefenses?: readonly CampaignMapFortressDefenseView[];
  readonly reservations: readonly CampaignSpawnReservation[];
}

export interface SocialSystemAvailabilityQuery {
  readonly campaignId: string;
  readonly systemType: OfficialSystemType;
  readonly spawnX: number;
  readonly spawnY: number;
}

export interface SocialSystemAvailabilityPolicy {
  /**
   * Must apply the current ruleset's geographic accessibility parameters and
   * return eligible systems sorted by proximity. This package does not invent
   * a default radius or distance metric.
   */
  listAvailable(
    tx: PoolClient,
    query: SocialSystemAvailabilityQuery,
  ): Promise<readonly AvailableSocialSystem[]>;
}

export interface CountrySetupOptions {
  readonly pool: Pool;
  readonly systemAvailabilityPolicy?: SocialSystemAvailabilityPolicy;
  /** Global administrator user IDs allowed to approve/reject submitted systems. */
  readonly socialSystemAdminUserIds?: readonly string[];
}

export interface CreatedCountry {
  readonly id: string;
  readonly campaignId: string;
  readonly name: string;
  readonly culture: readonly string[];
  readonly government: string;
  readonly flagDataUrl: string | null;
  readonly officialSystem: AvailableSocialSystem;
  readonly territory: {
    readonly centerX: number;
    readonly centerY: number;
    readonly width: 5;
    readonly height: 5;
  };
  readonly buildingCount: 7;
  readonly residentCount: number;
  readonly snapshotVersion: number;
}

export interface CountrySetupService {
  getCampaignMap(userId: string, campaignId: string): Promise<CampaignMapView>;
  listAccessibleDiscoveries(
    userId: string,
    campaignId: string,
  ): Promise<readonly AccessibleDiscoveryView[]>;
  reserveSpawn(
    userId: string,
    campaignId: string,
    centerX: number,
    centerY: number,
  ): Promise<CampaignSpawnReservation>;
  createSocialSystem(
    userId: string,
    campaignId: string,
    input: CreateSocialSystemInput,
  ): Promise<SocialSystemView>;
  listMySocialSystems(userId: string, campaignId: string): Promise<readonly SocialSystemView[]>;
  listMySocialSystemLibrary(userId: string): Promise<readonly PlayerSocialSystemTemplateView[]>;
  getMyCountry(userId: string, campaignId: string): Promise<CountryProfileView | null>;
  getCountryProfileForAdmin(
    adminUserId: string,
    campaignId: string,
    countryId: string,
  ): Promise<CountryProfileView | null>;
  deleteBuildingForAdmin(
    adminUserId: string,
    campaignId: string,
    x: number,
    y: number,
  ): Promise<void>;
  deleteColonyForAdmin(adminUserId: string, campaignId: string, territoryId: string): Promise<void>;
  listPendingSocialSystems(
    adminUserId: string,
    campaignId: string,
  ): Promise<readonly SocialSystemView[]>;
  reviewSocialSystem(
    adminUserId: string,
    campaignId: string,
    systemId: string,
    input: SocialSystemReviewInput,
  ): Promise<SocialSystemView>;
  listAvailableSystems(
    userId: string,
    campaignId: string,
    systemType: OfficialSystemType,
    spawnX: number,
    spawnY: number,
  ): Promise<readonly AvailableSocialSystem[]>;
  createCountry(
    userId: string,
    campaignId: string,
    input: CreateCountryInput,
  ): Promise<CreatedCountry>;
  buildBuilding(
    userId: string,
    campaignId: string,
    input: BuildBuildingInput,
  ): Promise<BuiltBuilding>;
}
