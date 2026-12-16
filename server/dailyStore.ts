import {
  getApexBonus,
  getTierPoints,
  buildPromptLookup,
  matchAnswer,
} from '../shared/scoring.ts';
import { getDailyDateKey, getDailyPrompts, toPublicPromptInfo } from '../shared/questions.ts';
import type {
  DailyChallengeInfo,
  DailyLeaderboardEntry,
  RarityTier,
} from '../shared/types.ts';
import { getKvClient } from './kv.ts';

const DAILY_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

function dailyKey(dateKey: string): string {
  return `oddsplit:daily:${dateKey}`;
}

async function loadDailyLeaderboard(dateKey: string): Promise<DailyLeaderboardEntry[]> {
  const kv = getKvClient();
  const list = await kv.get<DailyLeaderboardEntry[]>(dailyKey(dateKey));
  return Array.isArray(list) ? list : [];
}

async function saveDailyLeaderboard(
  dateKey: string,
  entries: DailyLeaderboardEntry[]
): Promise<void> {
  const kv = getKvClient();
  await kv.set(dailyKey(dateKey), entries, { ex: DAILY_TTL_SEC });
}

export async function getDailyChallengeInfo(): Promise<DailyChallengeInfo> {
  const dateKey = getDailyDateKey();
  const prompts = getDailyPrompts(dateKey).map(toPublicPromptInfo);
  const stored = await loadDailyLeaderboard(dateKey);
  const leaderboard = [...stored]
    .sort((a, b) => b.score - a.score)
    .slice(0, 25);

  return {
    dateKey,
    prompts,
    roundDurationSec: 30,
    leaderboard,
  };
}

export interface DailyRoundSubmission {
  promptId: string;
  words: string[];
}

export interface DailyEvaluatedWord {
  canonical: string;
  tier: RarityTier;
  points: number;
  isApex: boolean;
  apexBonus: number;
}

export interface DailyRoundResult {
  promptId: string;
  evaluated: DailyEvaluatedWord[];
  roundTotal: number;
  missedGems: { word: string; tier: RarityTier; basePoints: number }[];
}

export async function evaluateAndSaveDailyChallenge(
  nickname: string,
  rounds: DailyRoundSubmission[]
): Promise<{
  dateKey: string;
  totalScore: number;
  roundResults: DailyRoundResult[];
  leaderboard: DailyLeaderboardEntry[];
}> {
  const dateKey = getDailyDateKey();
  const dailyPrompts = getDailyPrompts(dateKey);

  let totalScore = 0;
  let uniqueCount = 0;
  let bestWord = '';
  let bestWordPoints = 0;
  const roundResults: DailyRoundResult[] = [];

  for (const prompt of dailyPrompts) {
    const submitted = rounds.find((r) => r.promptId === prompt.id)?.words ?? [];
    const lookup = buildPromptLookup(prompt);
    const seen = new Set<string>();
    const matchedEntries: { canonical: string; tier: RarityTier; points: number }[] = [];

    for (const raw of submitted.slice(0, 30)) {
      if (typeof raw !== 'string') continue;
      const entry = matchAnswer(raw, lookup);
      if (entry && !seen.has(entry.canonical)) {
        seen.add(entry.canonical);
        const pts = getTierPoints(entry.tier, 'classic');
        matchedEntries.push({
          canonical: entry.canonical,
          tier: entry.tier,
          points: pts,
        });
      }
    }

    let highestPts = 0;
    for (const m of matchedEntries) {
      if (m.points > highestPts) highestPts = m.points;
    }

    let apexAwarded = false;
    const apexBonusVal = getApexBonus('classic');
    let roundTotal = 0;

    const evaluated: DailyEvaluatedWord[] = matchedEntries.map((m) => {
      const isApex = !apexAwarded && highestPts > 0 && m.points === highestPts;
      if (isApex) apexAwarded = true;
      const bonus = isApex ? apexBonusVal : 0;
      const totalWordPts = m.points + bonus;
      roundTotal += totalWordPts;
      uniqueCount += 1;
      if (totalWordPts > bestWordPoints) {
        bestWordPoints = totalWordPts;
        bestWord = m.canonical;
      }
      return {
        canonical: m.canonical,
        tier: m.tier,
        points: m.points,
        isApex,
        apexBonus: bonus,
      };
    });

    evaluated.sort((a, b) => b.points + b.apexBonus - (a.points + a.apexBonus));

    const missedGems = prompt.answers
      .filter((a) => !seen.has(a.canonical) && (a.tier === 'mythic' || a.tier === 'epic'))
      .slice(0, 3)
      .map((a) => ({
        word: a.canonical,
        tier: a.tier,
        basePoints: getTierPoints(a.tier, 'classic'),
      }));

    totalScore += roundTotal;
    roundResults.push({
      promptId: prompt.id,
      evaluated,
      roundTotal,
      missedGems,
    });
  }

  const cleanNick = nickname.replace(/\s+/g, ' ').trim().slice(0, 20) || 'Player';
  const existing = await loadDailyLeaderboard(dateKey);
  const nextList = [
    ...existing,
    {
      nickname: cleanNick,
      score: totalScore,
      uniqueCount,
      bestWord,
      bestWordPoints,
      completedAt: Date.now(),
    },
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);

  await saveDailyLeaderboard(dateKey, nextList);

  return {
    dateKey,
    totalScore,
    roundResults,
    leaderboard: nextList.slice(0, 25),
  };
}
