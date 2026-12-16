export type Language = 'en' | 'es' | 'fr' | 'de';

export type RarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'mythic';

export type ScoringPreset = 'classic' | 'high_stakes' | 'balanced';

export type RoomPrivacy = 'public' | 'private';

export type RoomPhase = 'LOBBY' | 'PLAYING' | 'REVEAL' | 'GAME_OVER';

export interface AnswerEntry {
  canonical: string;
  tier: RarityTier;
  aliases?: string[];
}

export interface PromptDefinition {
  id: string;
  packId: string;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
  answers: AnswerEntry[];
}

export interface QuestionPackMeta {
  id: string;
  name: Record<Language, string>;
  description: Record<Language, string>;
  accentColor: string;
  imagePath: string;
}

export interface RoomSettings {
  rounds: number;
  roundDurationSec: number;
  packIds: string[];
  scoringPreset: ScoringPreset;
  allowLateJoin: boolean;
  privacy: RoomPrivacy;
  language: Language;
}

export interface PlayerStats {
  uniqueCount: number;
  jinxedCount: number;
  crownCount: number;
  totalAnswers: number;
  bestAnswer: { word: string; points: number } | null;
}

export interface PlayerPublic {
  id: string;
  nickname: string;
  color: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  submittedCount: number;
  isLateSpectator: boolean;
  stats: PlayerStats;
}

export interface RevealAnswerEntry {
  canonical: string;
  displayWord: string;
  tier: RarityTier;
  basePoints: number;
  splitPoints: number;
  isJinxed: boolean;
  isApexUnique: boolean;
  apexBonus: number;
  playerIds: string[];
  playerNames: string[];
}

export interface PlayerRoundScoreBreakdown {
  baseTotal: number;
  apexBonus: number;
  total: number;
}

export interface RoundRevealPayload {
  roundNumber: number;
  totalRounds: number;
  promptId: string;
  promptTitle: Record<Language, string>;
  packId: string;
  answers: RevealAnswerEntry[];
  playerRoundScores: Record<string, PlayerRoundScoreBreakdown>;
  missedGems: { word: string; tier: RarityTier; basePoints: number }[];
}

export interface PublicPromptInfo {
  id: string;
  packId: string;
  title: Record<Language, string>;
  subtitle: Record<Language, string>;
}

export interface RoomStateSnapshot {
  code: string;
  phase: RoomPhase;
  stateVersion: number;
  settings: RoomSettings;
  players: PlayerPublic[];
  currentRound: number;
  totalRounds: number;
  roundId: string | null;
  roundStartedAt: number | null;
  roundEndsAt: number | null;
  roundDurationSec: number;
  currentPrompt: PublicPromptInfo | null;
  serverNow: number;
  myPlayerId: string;
  mySubmissions: { canonical: string; displayWord: string }[];
  reveal: RoundRevealPayload | null;
}

export interface PublicRoomListing {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: RoomPhase;
  packIds: string[];
  language: Language;
  allowLateJoin: boolean;
}

export interface DailyLeaderboardEntry {
  nickname: string;
  score: number;
  uniqueCount: number;
  bestWord: string;
  bestWordPoints: number;
  completedAt: number;
}

export interface DailyChallengeInfo {
  dateKey: string;
  prompts: PublicPromptInfo[];
  roundDurationSec: number;
  leaderboard: DailyLeaderboardEntry[];
}
