import type { AnswerEntry, PromptDefinition, RarityTier, ScoringPreset } from './types.ts';

export const SCORING_TABLES: Record<
  ScoringPreset,
  { tiers: Record<RarityTier, number>; apexBonus: number }
> = {
  classic: {
    tiers: {
      common: 1000,
      uncommon: 2000,
      rare: 3500,
      epic: 5500,
      mythic: 8000,
    },
    apexBonus: 1500,
  },
  high_stakes: {
    tiers: {
      common: 1000,
      uncommon: 2500,
      rare: 4500,
      epic: 7500,
      mythic: 12000,
    },
    apexBonus: 2500,
  },
  balanced: {
    tiers: {
      common: 1000,
      uncommon: 1500,
      rare: 2500,
      epic: 3500,
      mythic: 5000,
    },
    apexBonus: 1000,
  },
};

export function normalizeWord(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Strip leading English/Spanish/French/German articles for cleaner matching
  const withoutArticle = cleaned.replace(/^(the|a|an|el|la|los|las|un|una|le|les|des|der|die|das|ein|eine)\s+/i, '');
  return withoutArticle.trim();
}

export function buildMatchForms(input: string): string[] {
  const norm = normalizeWord(input);
  if (!norm) return [];
  const forms = new Set<string>([norm, norm.replace(/\s+/g, '')]);

  // Basic singular/plural normalization
  if (norm.endsWith('ies') && norm.length > 4) {
    const sing = norm.slice(0, -3) + 'y';
    forms.add(sing);
    forms.add(sing.replace(/\s+/g, ''));
  } else if (norm.endsWith('es') && norm.length > 3) {
    const sing1 = norm.slice(0, -2);
    const sing2 = norm.slice(0, -1);
    forms.add(sing1);
    forms.add(sing2);
    forms.add(sing1.replace(/\s+/g, ''));
    forms.add(sing2.replace(/\s+/g, ''));
  } else if (norm.endsWith('s') && norm.length > 3 && !norm.endsWith('ss')) {
    const sing = norm.slice(0, -1);
    forms.add(sing);
    forms.add(sing.replace(/\s+/g, ''));
  } else {
    forms.add(norm + 's');
    forms.add((norm + 's').replace(/\s+/g, ''));
  }

  return Array.from(forms);
}

export function buildPromptLookup(prompt: PromptDefinition): Map<string, AnswerEntry> {
  const map = new Map<string, AnswerEntry>();
  for (const entry of prompt.answers) {
    const candidates = [entry.canonical, ...(entry.aliases ?? [])];
    for (const candidate of candidates) {
      for (const form of buildMatchForms(candidate)) {
        if (!map.has(form)) {
          map.set(form, entry);
        }
      }
    }
  }
  return map;
}

export function matchAnswer(
  rawInput: string,
  lookup: Map<string, AnswerEntry>
): AnswerEntry | null {
  const forms = buildMatchForms(rawInput);
  for (const form of forms) {
    const found = lookup.get(form);
    if (found) return found;
  }
  return null;
}

export function getTierPoints(tier: RarityTier, preset: ScoringPreset): number {
  return SCORING_TABLES[preset].tiers[tier];
}

export function getApexBonus(preset: ScoringPreset): number {
  return SCORING_TABLES[preset].apexBonus;
}
