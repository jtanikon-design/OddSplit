import fs from 'fs';
import path from 'path';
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

interface DailyDataFile {
  byDate: Record<string, DailyLeaderboardEntry[]>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'daily-challenge.json');

function loadDailyData(): DailyDataFile {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DailyDataFile;
      if (parsed && typeof parsed.byDate === 'object') {
        return parsed;
      }
    }
  } catch {
    // Fall back to empty store if file is unreadable
  }
  return { byDate: {} };
}

function saveDailyData(data: DailyDataFile): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Ignore write failure in read-only edge cases
  }
}

export function getDailyChallengeInfo(): DailyChallengeInfo {
  const dateKey = getDailyDateKey();
  const prompts = getDailyPrompts(dateKey).map(toPublicPromptInfo);
  const store = loadDailyData();
  const leaderboard = [...(store.byDate[dateKey] ?? [])]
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

export function evaluateAndSaveDailyChallenge(
  nickname: string,
  rounds: DailyRoundSubmission[]
): {
  dateKey: string;
  totalScore: number;
  roundResults: DailyRoundResult[];
  leaderboard: DailyLeaderboardEntry[];
} {
  const dateKey = getDailyDateKey();
  const dailyPrompts = getDailyPrompts(dateKey);
  const promptById = new Map(dailyPrompts.map((p) => [p.id, p]));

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

  const cleanNick = nickname.trim().slice(0, 20) || 'Player';
  const store = loadDailyData();
  const list = store.byDate[dateKey] ?? [];
  list.push({
    nickname: cleanNick,
    score: totalScore,
    uniqueCount,
    bestWord,
    bestWordPoints,
    completedAt: Date.now(),
  });
  list.sort((a, b) => b.score - a.score);
  store.byDate[dateKey] = list.slice(0, 50);
  saveDailyData(store);

  return {
    dateKey,
    totalScore,
    roundResults,
    leaderboard: store.byDate[dateKey].slice(0, 25),
  };
}
