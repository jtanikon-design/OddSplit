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
