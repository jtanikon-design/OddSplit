import { EVERYDAY_PROMPTS } from './packDataEveryday.ts';
import { POP_PROMPTS } from './packDataPop.ts';
import { SCIENCE_PROMPTS } from './packDataScience.ts';
import { WORLD_PROMPTS } from './packDataWorld.ts';
import type { PromptDefinition, PublicPromptInfo, QuestionPackMeta } from './types.ts';

export const QUESTION_PACKS: QuestionPackMeta[] = [
  {
    id: 'everyday',
    name: {
      en: 'Everyday Chaos',
      es: 'Caos Cotidiano',
      fr: 'Chaos du Quotidien',
      de: 'Alltagschaos',
    },
    description: {
      en: 'Fruits, animals, desserts, pizza toppings, weather, careers, and camping gear everyone knows—until you need a rare one.',
      es: 'Frutas, animales, postres, pizza, clima, oficios y acampada que todos conocen... hasta que buscas uno raro.',
      fr: 'Fruits, animaux, desserts, pizzas, météo, métiers et camping que tout le monde connaît... sauf les plus rares.',
      de: 'Früchte, Tiere, Desserts, Pizza, Wetter, Berufe und Camping – bis man das Seltene sucht.',
    },
    accentColor: '#2563EB',
    imagePath: '/src/assets/images/pack_everyday_1797396166875.jpg',
  },
  {
    id: 'popculture',
    name: {
      en: 'Pop Culture & Stage',
      es: 'Cultura Pop y Escenario',
      fr: 'Pop Culture & Scène',
      de: 'Popkultur & Bühne',
    },
    description: {
      en: 'Instruments, sports, video games, animated hits, mythology, dances, card games, and cinema.',
      es: 'Instrumentos, deportes, videojuegos, animación, mitología, bailes, cartas y cine.',
      fr: 'Instruments, sports, jeux vidéo, films d’animation, mythologie, danses, cartes et cinéma.',
      de: 'Instrumente, Sport, Videospiele, Animationsfilme, Mythologie, Tänze und Kartenspiele.',
    },
    accentColor: '#E11D48',
    imagePath: '/src/assets/images/pack_popculture_1797396167662.jpg',
  },
  {
    id: 'world',
    name: {
      en: 'World Wonders',
      es: 'Maravillas del Mundo',
      fr: 'Merveilles du Monde',
      de: 'Weltwunder',
    },
    description: {
      en: 'Countries, capitals, world dishes, islands, peaks, festivals, ancient empires, and waterways.',
      es: 'Países, capitales, platos típicos, islas, montañas, festivales e imperios antiguos.',
      fr: 'Pays, capitales, plats du monde, îles, sommets, festivals et empires antiques.',
      de: 'Länder, Hauptstädte, Weltküche, Inseln, Berge, Feste und antike Reiche.',
    },
    accentColor: '#059669',
    imagePath: '/src/assets/images/pack_world_1797396168953.jpg',
  },
  {
    id: 'science',
    name: {
      en: 'Science & Mind',
      es: 'Ciencia y Mente',
      fr: 'Science & Esprit',
      de: 'Wissenschaft & Geist',
    },
    description: {
      en: 'Elements, cosmos, ocean life, plants, units, geometry, dinosaurs, anatomy, and inventions.',
      es: 'Elementos, cosmos, vida marina, plantas, medidas, geometría, dinosaurios e inventos.',
      fr: 'Éléments, cosmos, vie marine, plantes, unités, géométrie, dinosaures et inventions.',
      de: 'Elemente, Kosmos, Meerestiere, Pflanzen, Einheiten, Geometrie und Erfindungen.',
    },
    accentColor: '#D97706',
    imagePath: '/src/assets/images/pack_science_1797396168635.jpg',
  },
];

export const ALL_PROMPTS: PromptDefinition[] = [
  ...EVERYDAY_PROMPTS,
  ...POP_PROMPTS,
  ...WORLD_PROMPTS,
  ...SCIENCE_PROMPTS,
];

export const PROMPT_MAP = new Map<string, PromptDefinition>(
  ALL_PROMPTS.map((p) => [p.id, p])
);

export function toPublicPromptInfo(prompt: PromptDefinition): PublicPromptInfo {
  return {
    id: prompt.id,
    packId: prompt.packId,
    title: prompt.title,
    subtitle: prompt.subtitle,
  };
}

function shufflePrompts<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectPromptsWithHistory(
  packIds: string[],
  count: number,
  usedPromptIds: readonly string[] = [],
  softExcludePromptIds: readonly string[] = []
): { prompts: PromptDefinition[]; nextUsedPromptIds: string[] } {
  const targetCount = Math.max(0, Math.floor(count));
  const validPackSet = new Set(
    packIds.length > 0 ? packIds : QUESTION_PACKS.map((p) => p.id)
  );

  let pool = ALL_PROMPTS.filter((p) => validPackSet.has(p.packId));
  if (pool.length === 0) {
    pool = [...ALL_PROMPTS];
  }

  const usedSet = new Set(usedPromptIds);
  const softExcludeSet = new Set(softExcludePromptIds);
  const selected: PromptDefinition[] = [];
  const selectedIds = new Set<string>();

  const pushUnique = (candidates: PromptDefinition[]) => {
    for (const prompt of candidates) {
      if (selected.length >= targetCount) break;
      if (selectedIds.has(prompt.id)) continue;
      selected.push(prompt);
      selectedIds.add(prompt.id);
    }
  };

  // 1. Prompts in selected packs never played in this room (prefer also unseen recently by host)
  const unusedInPool = pool.filter((p) => !usedSet.has(p.id));
  const freshInPool = unusedInPool.filter((p) => !softExcludeSet.has(p.id));
  const softExcludedUnusedInPool = unusedInPool.filter((p) => softExcludeSet.has(p.id));

  pushUnique(shufflePrompts(freshInPool));
  pushUnique(shufflePrompts(softExcludedUnusedInPool));

  const exhaustedUnusedPool = selected.length < targetCount && pool.length > selected.length;

  // 2. If the room played through every prompt in these packs, start a fresh cycle
  // while still guaranteeing zero repeats inside the current match.
  if (selected.length < targetCount) {
    const remainingInPool = pool.filter((p) => !selectedIds.has(p.id));
    const remainingNotSoft = remainingInPool.filter((p) => !softExcludeSet.has(p.id));
    const remainingSoft = remainingInPool.filter((p) => softExcludeSet.has(p.id));
    pushUnique(shufflePrompts(remainingNotSoft));
    pushUnique(shufflePrompts(remainingSoft));
  }

  // 3. Fallback if requested rounds ever exceed the chosen pack pool size:
  // pull unseen prompts from other packs before ever repeating within the same match.
  if (selected.length < targetCount) {
    const fallbackPool = ALL_PROMPTS.filter((p) => !selectedIds.has(p.id));
    const fallbackUnused = fallbackPool.filter((p) => !usedSet.has(p.id));
    const fallbackUsed = fallbackPool.filter((p) => usedSet.has(p.id));
    pushUnique(shufflePrompts(fallbackUnused));
    pushUnique(shufflePrompts(fallbackUsed));
  }

  // 4. Only if targetCount > ALL_PROMPTS.length, wrap without immediate consecutive repeat.
  while (selected.length < targetCount && pool.length > 0) {
    const reshuffled = shufflePrompts(pool);
    for (const prompt of reshuffled) {
      if (selected.length >= targetCount) break;
      if (selected.length > 0 && selected[selected.length - 1].id === prompt.id && pool.length > 1) {
        continue;
      }
      selected.push(prompt);
    }
  }

  const poolIdSet = new Set(pool.map((p) => p.id));
  const baseUsed = exhaustedUnusedPool
    ? usedPromptIds.filter((id) => !poolIdSet.has(id))
    : [...usedPromptIds];

  const nextUsedSet = new Set(baseUsed);
  for (const prompt of selected) {
    nextUsedSet.add(prompt.id);
  }

  return {
    prompts: selected,
    nextUsedPromptIds: Array.from(nextUsedSet),
  };
}

export function selectPromptsForRoom(
  packIds: string[],
  count: number,
  usedPromptIds: readonly string[] = [],
  softExcludePromptIds: readonly string[] = []
): PromptDefinition[] {
  return selectPromptsWithHistory(packIds, count, usedPromptIds, softExcludePromptIds).prompts;
}

export function getDailyDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyPrompts(dateKey: string): PromptDefinition[] {
  // Deterministic daily selection of 3 distinct prompts across packs
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const indices: number[] = [];
  let cursor = Math.abs(hash);
  let guard = 0;
  while (indices.length < 3 && indices.length < ALL_PROMPTS.length && guard < ALL_PROMPTS.length * 4) {
    const idx = cursor % ALL_PROMPTS.length;
    if (!indices.includes(idx)) {
      indices.push(idx);
    }
    cursor = Math.abs(Math.imul(cursor ^ 0x9e3779b9, 1664525) + 1013904223);
    guard += 1;
  }
  for (let i = 0; indices.length < 3 && i < ALL_PROMPTS.length; i++) {
    if (!indices.includes(i)) {
      indices.push(i);
    }
  }
  return indices.map((i) => ALL_PROMPTS[i]);
}
