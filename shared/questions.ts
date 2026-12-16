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
      en: 'Fruits, animals, kitchens, wardrobes, and bright pigments everyone knows—until you need a rare one.',
      es: 'Frutas, animales, cocina, ropa y colores que todos conocen... hasta que buscas uno raro.',
      fr: 'Fruits, animaux, cuisine, vêtements et nuances que tout le monde connaît... sauf les plus rares.',
      de: 'Früchte, Tiere, Küche, Kleidung und Farben, die jeder kennt – bis man das Seltene sucht.',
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
      en: 'Instruments, sports, music genres, board games, superheroes, and cinema subgenres.',
      es: 'Instrumentos, deportes, géneros musicales, juegos de mesa, superhéroes y cine.',
      fr: 'Instruments, sports, genres musicaux, jeux de société, super-héros et cinéma.',
      de: 'Instrumente, Sport, Musikgenres, Brettspiele, Superhelden und Filmgenres.',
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
      en: 'Countries, capitals, monuments, currencies, spoken languages, and mighty waterways.',
      es: 'Países, capitales, monumentos, monedas, idiomas y grandes ríos y océanos.',
      fr: 'Pays, capitales, monuments, monnaies, langues parlées et grands fleuves.',
      de: 'Länder, Hauptstädte, Wahrzeichen, Währungen, Sprachen und Gewässer.',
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
      en: 'Elements, cosmos, dinosaurs, anatomy, gemstones, and inventions that shaped history.',
      es: 'Elementos, cosmos, dinosaurios, anatomía, gemas e inventos históricos.',
      fr: 'Éléments, cosmos, dinosaures, anatomie, pierres précieuses et inventions.',
      de: 'Elemente, Kosmos, Dinosaurier, Anatomie, Edelsteine und Erfindungen.',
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

export function selectPromptsForRoom(packIds: string[], count: number): PromptDefinition[] {
  const validPackSet = new Set(
    packIds.length > 0 ? packIds : QUESTION_PACKS.map((p) => p.id)
  );
  let pool = ALL_PROMPTS.filter((p) => validPackSet.has(p.packId));
  if (pool.length === 0) {
    pool = [...ALL_PROMPTS];
  }
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const selected: PromptDefinition[] = [];
  for (let i = 0; i < count; i++) {
    selected.push(shuffled[i % shuffled.length]);
  }
  return selected;
}

export function getDailyDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getDailyPrompts(dateKey: string): PromptDefinition[] {
  // Deterministic daily selection of 3 prompts across packs
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const indices: number[] = [];
  let cursor = Math.abs(hash);
  while (indices.length < 3 && indices.length < ALL_PROMPTS.length) {
    const idx = cursor % ALL_PROMPTS.length;
    if (!indices.includes(idx)) {
      indices.push(idx);
    }
    cursor = Math.abs(Math.imul(cursor ^ 0x9e3779b9, 1664525) + 1013904223);
  }
  return indices.map((i) => ALL_PROMPTS[i]);
}
