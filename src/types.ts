import type { ComboRoute, ComboStep } from './combos';
export type WeaponId = 'sword' | 'greatsword' | 'dualblades' | 'spear' | 'bloodblade' | 'scythe' | 'hammer';
export type SkinId = 'knight' | 'rogue' | 'ironclad';
export type BiomeId = 'forest' | 'temple' | 'snow' | 'citadel' | 'marsh' | 'forge';
export type EnemyKind =
  | 'grunt'
  | 'archer'
  | 'shield'
  | 'dasher'
  | 'brute'
  | 'mage'
  | 'assassin'
  | 'flyer'
  | 'warden'
  | 'frostWolf'
  | 'iceSeer';

export type BossId =
  | 'rust_knight'
  | 'sword_spirit'
  | 'red_executioner'
  | 'lava_colossus'
  | 'shadow_king'
  | 'dark_lord'
  | 'frost_regent';

export type SkillId =
  | 'kd_finisher'
  | 'kd_charge'
  | 'kd_wave'
  | 'kd_ulti'
  | 'td_guard'
  | 'td_parry_focus'
  | 'td_riposte'
  | 'td_execute'
  | 'ad_dash'
  | 'ad_pdodge'
  | 'ad_air'
  | 'ad_step';

export type SkillBranch = 'kiem' | 'thu' | 'anh';
export type RuneId = 'fire' | 'ice' | 'lightning' | 'blood' | 'wind';
export type MaterialId = 'ironShard' | 'emberCore' | 'iceCrystal' | 'voidEssence' | 'bloodJade';
export type MaterialsBag = Record<MaterialId, number>;

export type BoonId =
  | 'dodge_empower'
  | 'finisher_wave'
  | 'parry_cd'
  | 'posture_splash'
  | 'air_mastery'
  | 'guard_thorns'
  | 'execution_heal'
  | 'element_amp'
  | 'speed_flow'
  | 'blood_pact';

export type EliteAffix = 'frenzy' | 'armored' | 'explosive' | 'leech';
export type WaveObjective = 'eliminate' | 'survive' | 'destroyTotem';
export type BossPoseId =
  | 'idle0'
  | 'idle1'
  | 'windup_high'
  | 'windup_low'
  | 'windup_cast'
  | 'windup_feint'
  | 'attack_slash'
  | 'attack_heavy'
  | 'attack_dash'
  | 'attack_cast'
  | 'special'
  | 'stagger';
export type BossTelegraph =
  | 'arc'
  | 'overhead'
  | 'lane'
  | 'ring'
  | 'pillars'
  | 'feint'
  | 'clone'
  | 'guard'
  | 'radial';

export type GameMode = 'story' | 'bossRush' | 'ngPlus' | 'training' | 'chronicle' | 'chronicleNgPlus';
export type GameState = 'play' | 'boonPick' | 'gate' | 'stageClear' | 'respawn' | 'won' | 'lost';
export type Phase = 'idle' | 'windup' | 'feint' | 'attack' | 'recover' | 'stagger';
export type Attack = 'charge' | 'slam' | 'swipe';
export type TrainingDummyMode = 'idle' | 'attack' | 'unblockable';

export type SlashKind =
  | 'combo1'
  | 'combo2'
  | 'combo3'
  | 'charge'
  | 'air'
  | 'air2'
  | 'airPlunge'
  | 'dashThrust'
  | 'skill1'
  | 'skill2'
  | 'ulti'
  | 'parryCounter'
  | 'execute';

export type ProjectileKind =
  | 'moonwave'
  | 'kiwave'
  | 'bloodwave'
  | 'quake'
  | 'ember'
  | 'ironwave'
  | 'lavawave'
  | 'purplewave'
  | 'shadowdart'
  | 'darkorb'
  | 'bolt';

export type HazardKind = 'fire' | 'lava' | 'curse' | 'pillar' | 'warning' | 'bomb';
export type TrapKind = 'spikes' | 'fireVent' | 'iceVent';
export type ChestRewardKind = 'materials' | 'heal' | 'runeShard';

export type Input = {
  move: -1 | 0 | 1;
  jump: boolean;
  sprint?: boolean;
  dash: -1 | 0 | 1;
  slash: boolean;
  slashHold?: boolean;
  chargeRelease?: boolean;
  block: boolean;
  skill1?: boolean;
  skill2?: boolean;
  ulti?: boolean;
};

export type Rect = { x: number; y: number; w: number; h: number };

export type Projectile = {
  id: number;
  owner: 'player' | 'boss';
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  dmg: number;
  postureDmg?: number;
  life: number;
  hit: boolean;
  reflected: boolean;
  unblockable?: boolean;
  pierce?: boolean;
  hitTargetIds: number[];
  castId?: number;
  sourceEnemyId?: number;
};

export type HazardZone = {
  id: number;
  kind: HazardKind;
  owner: 'boss' | 'player';
  x: number;
  y: number;
  w: number;
  h: number;
  life: number;
  maxLife: number;
  delay: number;
  dmg: number;
  tickCd: number;
  unblockable: boolean;
  detonated?: boolean;
};

export type PendingSpawn = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  delay: number;
  maxDelay: number;
  eliteAffix?: EliteAffix;
  isMiniBoss?: boolean;
  name?: string;
};

export type SummonTotem = {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  summonT: number;
  summonInterval: number;
};

export type Platform = {
  x: number;
  y: number;
  w: number;
};

export type ArenaTrap = {
  kind: TrapKind;
  x: number;
  w: number;
  cycle: number;
  activeDur: number;
  phaseT: number;
  active: boolean;
  dmg: number;
};

export type Chest = {
  id: number;
  x: number;
  y: number;
  opened: boolean;
  rewardType: ChestRewardKind;
  secret?: boolean;
};

export type BossClone = {
  id: number;
  x: number;
  y: number;
  hp: number;
  isReal: boolean;
  dir: -1 | 1;
  phase: Phase;
  t: number;
  hitFlash: number;
  attack: string;
  alpha: number;
};

export type Enemy = {
  id: number;
  kind: EnemyKind;
  name?: string;
  isMiniBoss?: boolean;
  eliteAffix?: EliteAffix;
  x: number;
  y: number;
  baseY: number;
  hp: number;
  maxHp: number;
  armorHp: number;
  armorMax: number;
  leechCd: number;
  posture: number;
  maxPosture: number;
  postureDecayT: number;
  canExecute: boolean;
  w: number;
  h: number;
  dir: -1 | 1;
  phase: Phase;
  t: number;
  windupMax: number;
  hitFlash: number;
  recoilVx: number;
  shieldBrokenT: number;
  attackHitDone: boolean;
  glareEmitted: boolean;
  unblockable: boolean;
  aimY: number;
  marks: number;
  burnStacks: number;
  burnT: number;
  burnTickT: number;
  poisonT: number;
  poisonTickT: number;
  poisonTicksLeft: number;
  chillT: number;
  chillIcd: number;
  shieldedByWarden: boolean;
  stealthT: number;
};

export type BossState = {
  id: BossId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  postureDecayT: number;
  canExecute: boolean;
  armorHp: number;
  armorMax: number;
  armorExposedT: number;
  phaseIdx: 1 | 2 | 3;
  w: number;
  h: number;
  chargeH: number;
  phase: Phase;
  attack: Attack;
  moveId: string;
  lastMoveId: string;
  moveCds: Record<string, number>;
  comboLeft: number;
  chainDepth: number;
  feintDone: boolean;
  t: number;
  windupMax: number;
  dir: -1 | 1;
  fromX: number;
  toX: number;
  hitFlash: number;
  recoilVx: number;
  glareEmitted: boolean;
  attackHitDone: boolean;
  unblockable: boolean;
  shieldStanceT: number;
  counterStanceT: number;
  marks: number;
  burnStacks: number;
  burnT: number;
  burnTickT: number;
  poisonT: number;
  poisonTickT: number;
  poisonTicksLeft: number;
  chillT: number;
  chillIcd: number;
  playerSpamCount: number;
  playerSpamResetT: number;
  ngPlus: boolean;
};

export type SavepointState = {
  x: number;
  activated: boolean;
};

export interface HudSettings {
  btnScale: number; // 0.8 .. 1.2
  btnAlpha: number; // 0.4 .. 1.0
  lowFx: boolean;
  noShake: boolean;
  noHitstop: boolean;
  noFlash: boolean;
}

export interface RunRewards {
  materials: MaterialsBag;
  masteryXp: number;
  newAchievements: string[];
  noHit: boolean;
  basicWeaponClear: boolean;
}

export type EvType =
  | 'slash'
  | 'hit'
  | 'ulti'
  | 'skill1'
  | 'skill2'
  | 'chargeStart'
  | 'chargeReady'
  | 'parry'
  | 'parryCounter'
  | 'block'
  | 'guardBreak'
  | 'postureBreak'
  | 'execute'
  | 'perfect'
  | 'hurt'
  | 'slam'
  | 'bossWindup'
  | 'bossFeint'
  | 'bossAttack'
  | 'enemyAttack'
  | 'unblockableWarn'
  | 'bossPhaseChange'
  | 'bossCounter'
  | 'projHit'
  | 'iceVent'
  | 'boltShot'
  | 'shieldBlocked'
  | 'shieldBreak'
  | 'markDetonate'
  | 'runeProc'
  | 'chestOpen'
  | 'boonReady'
  | 'challengeComplete'
  | 'enemyDead'
  | 'enemyAttack'
  | 'enemyBlink'
  | 'hazardErupt'
  | 'bossDead'
  | 'enemyHeal'
  | 'eliteExplodeWarn'
  | 'eliteExplode'
  | 'reinforcementWarn'
  | 'reinforcementSpawn'
  | 'totemHit'
  | 'totemDestroyed'
  | 'checkpoint'
  | 'respawnStart'
  | 'respawned'
  | 'gateOpen'
  | 'segmentTransition'
  | 'stageComplete'
  | 'stageTransition'
  | 'won'
  | 'lost';

export type GameEvent = {
  type: EvType;
  x?: number;
  y?: number;
  dmg?: number;
  postureDmg?: number;
  dir?: number;
  stageIndex?: number;
  segmentIndex?: number;
  weaponId?: WeaponId;
  slashKind?: SlashKind;
  comboRoute?: ComboRoute;
  comboBeat?: ComboStep;
  releasedWindup?: boolean;
  source?: Attack | 'proj' | EnemyKind | 'trap' | 'hazard' | 'cost' | string;
  hits?: number;
  hyperArmor?: boolean;
  backstab?: boolean;
  unblockable?: boolean;
  phaseIdx?: number;
  runeId?: RuneId;
  marks?: number;
  label?: string;
  rewardType?: ChestRewardKind;
  material?: MaterialId;
  quantity?: number;
  xp?: number;
  bossId?: BossId;
  affix?: EliteAffix;
  moveId?: string;
  telegraph?: BossTelegraph;
  waveNum?: number;
};
