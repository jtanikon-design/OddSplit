import type { Language } from '../../shared/types.ts';

export type MochiMood =
  | 'idle'
  | 'welcome'
  | 'excited'
  | 'nervous'
  | 'laughing'
  | 'shocked'
  | 'celebration'
  | 'peeking';

export type MochiEventType =
  | 'home_greet'
  | 'player_joined'
  | 'round_start'
  | 'timer_low'
  | 'jinx_detected'
  | 'rare_answer'
  | 'winner_announced'
  | 'clicked'
  | 'word_accepted'
  | 'word_rejected';

export interface MochiDialoguePayload {
  playerName?: string;
  word?: string;
  splitCount?: number;
  points?: number;
  winnerName?: string;
}

interface DialogueEntry {
  id: string;
  mood: MochiMood;
  text: (p: MochiDialoguePayload) => Record<Language, string>;
}

const DIALOGUE_BANK: Record<MochiEventType, DialogueEntry[]> = {
  home_greet: [
    {
      id: 'hg-1',
      mood: 'welcome',
      text: () => ({
        en: 'Hey brainiacs! Pick a weird word—everyone else is totally typing Apple.',
        es: '¡Hola genios! Elijan una palabra rara... todos los demás escribirán Manzana.',
        fr: 'Salut les génies ! Trouvez un mot rare, les autres vont tous écrire Pomme.',
        de: 'Hey Schlauköpfe! Sucht was Seltenes – alle anderen tippen eh Apfel.',
      }),
    },
    {
      id: 'hg-2',
      mood: 'idle',
      text: () => ({
        en: 'I am Mochi. I judge obvious answers and cheer for chaotic vocabulary.',
        es: 'Soy Mochi. Juzgo respuestas obvias y aplaudo el vocabulario caótico.',
        fr: 'Je suis Mochi. Je juge les réponses évidentes et j’adore le chaos.',
        de: 'Ich bin Mochi. Ich verurteile langweilige Wörter und feiere Chaos.',
      }),
    },
    {
      id: 'hg-3',
      mood: 'peeking',
      text: () => ({
        en: 'Psst! Matching your friends splits your points. Think weirder!',
        es: '¡Pssst! Coincidir con amigos divide los puntos. ¡Piensa más raro!',
        fr: 'Chut ! Copier vos amis divise vos points. Pensez plus bizarre !',
        de: 'Psst! Gleiche Antworten teilen Punkte. Denk schräger!',
      }),
    },
  ],
  player_joined: [
    {
      id: 'pj-1',
      mood: 'welcome',
      text: (p) => ({
        en: `Welcome, ${p.playerName || 'challenger'}! Try not to share a brain cell with the host.`,
        es: `¡Bienvenido, ${p.playerName || 'retador'}! Intenta no pensar igual que el anfitrión.`,
        fr: `Bienvenue ${p.playerName || 'l’ami'} ! Essaie de ne pas copier le voisin.`,
        de: `Willkommen, ${p.playerName || 'Gast'}! Versuch bloß, anders zu denken als der Rest.`,
      }),
    },
    {
      id: 'pj-2',
      mood: 'welcome',
      text: (p) => ({
        en: `Ooh, ${p.playerName || 'someone'} just dropped in! More players means juicier Jinxes.`,
        es: `¡${p.playerName || 'Alguien'} entró! Más jugadores significa más choques divertidos.`,
        fr: `Oh, ${p.playerName || 'un joueur'} arrive ! Plus on est, plus ça partage !`,
        de: `Oha, ${p.playerName || 'jemand'} ist da! Mehr Leute, mehr Jinx-Chaos!`,
      }),
    },
    {
      id: 'pj-3',
      mood: 'peeking',
      text: (p) => ({
        en: `Hey ${p.playerName || 'friend'}! Hide your weirdest trivia words, they’re watching.`,
        es: `¡Hola ${p.playerName || 'amigo'}! Esconde tus palabras raras, te están mirando.`,
        fr: `Coucou ${p.playerName || 'toi'} ! Cache tes mots secrets, on t’observe.`,
        de: `Hi ${p.playerName || 'Profi'}! Versteck deine Geheimwörter, alle schauen zu.`,
      }),
    },
  ],
  round_start: [
    {
      id: 'rs-1',
      mood: 'excited',
      text: () => ({
        en: 'Clock is ticking! Type fast, stay sneaky, dodge the obvious!',
        es: '¡Corre el reloj! ¡Escribe rápido y esquiva lo obvio!',
        fr: 'Le chrono tourne ! Tapez vite et évitez les évidences !',
        de: 'Die Uhr läuft! Tipp schnell und meide die offensichtlichen Begriffe!',
      }),
    },
    {
      id: 'rs-2',
      mood: 'excited',
      text: () => ({
        en: 'New round! Dig deep into that dusty corner of your brain!',
        es: '¡Nueva ronda! ¡Busca en el rincón más raro de tu memoria!',
        fr: 'Nouvelle manche ! Fouillez dans les recoins secrets de votre cerveau !',
        de: 'Neue Runde! Kramt tief in der verstaubten Ecke eures Gehirns!',
      }),
    },
    {
      id: 'rs-3',
      mood: 'excited',
      text: () => ({
        en: 'Go, go, go! Whoever types the weirdest valid word is my new favorite.',
        es: '¡Vamos, vamos! Quien escriba la palabra más rara será mi favorito.',
        fr: 'Allez, allez ! Le mot le plus étrange gagne mon respect.',
        de: 'Los, los, los! Wer das schrägste gültige Wort tippt, ist mein Liebling.',
      }),
    },
  ],
  timer_low: [
    {
      id: 'tl-1',
      mood: 'nervous',
      text: () => ({
        en: 'FIVE SECONDS! Type literally anything before the bell rings!',
        es: '¡CINCO SEGUNDOS! ¡Escribe lo que sea antes de que suene!',
        fr: 'CINQ SECONDES ! Tapez n’importe quoi avant le gong !',
        de: 'FÜNF SEKUNDEN! Tipp irgendwas, bevor die Zeit abläuft!',
      }),
    },
    {
      id: 'tl-2',
      mood: 'nervous',
      text: () => ({
        en: 'Hurry, hurry! My tiny lavender heart can’t take this suspense!',
        es: '¡Rápido! ¡Mi pequeño corazón lavanda no aguanta tanta tensión!',
        fr: 'Vite, vite ! Mon petit cœur lavande n’en peut plus !',
        de: 'Schnell! Mein kleines Lavendelherz hält diese Spannung kaum aus!',
      }),
    },
  ],
  jinx_detected: [
    {
      id: 'jd-1',
      mood: 'laughing',
      text: (p) => ({
        en: `Bahaha! ${p.splitCount || 2} of you wrote "${p.word}"! Split those points in half!`,
        es: `¡Jajaja! ¡${p.splitCount || 2} escribieron "${p.word}"! ¡A dividir los puntos!`,
        fr: `Hahaha ! ${p.splitCount || 2} joueurs ont mis « ${p.word} » ! On partage !`,
        de: `Hahaha! ${p.splitCount || 2} Leute hatten „${p.word}“! Punkte halbiert!`,
      }),
    },
    {
      id: 'jd-2',
      mood: 'laughing',
      text: (p) => ({
        en: `JINXED on "${p.word}"! Great minds think alike... and lose points together!`,
        es: `¡Choque en "${p.word}"! Mentes iguales pierden puntos juntas.`,
        fr: `DOUBLON sur « ${p.word} » ! Les grands esprits se rencontrent... et divisent !`,
        de: `JINX bei „${p.word}“! Zwei Dumme, ein Gedanke – halbe Punkte!`,
      }),
    },
    {
      id: 'jd-3',
      mood: 'laughing',
      text: (p) => ({
        en: `Oops! "${p.word}" got cloned ${p.splitCount || 2} times. Classic hive-mind moment.`,
        es: `¡Ups! "${p.word}" se repitió ${p.splitCount || 2} veces. Clásico momento colmena.`,
        fr: `Oups ! « ${p.word} » copié ${p.splitCount || 2} fois. Effet mouton garanti.`,
        de: `Ups! „${p.word}“ wurde ${p.splitCount || 2}-mal getippt. Klassischer Schwarm-Moment.`,
      }),
    },
  ],
  rare_answer: [
    {
      id: 'ra-1',
      mood: 'shocked',
      text: (p) => ({
        en: `WAIT WHAT?! "${p.word}" for ${p.points?.toLocaleString() || 'huge'} pts?! Who even knows that?!`,
        es: `¡¿QUÉ?! ¡¿"${p.word}" por ${p.points?.toLocaleString() || 'muchos'} pts?! ¡Increíble!`,
        fr: `QUOI ?! « ${p.word} » pour ${p.points?.toLocaleString() || 'énorme'} pts ?! Incroyable !`,
        de: `WAS?! „${p.word}“ für ${p.points?.toLocaleString() || 'mega'} Punkte?! Wer weiß sowas?!`,
      }),
    },
    {
      id: 'ra-2',
      mood: 'shocked',
      text: (p) => ({
        en: `Hold my fluff! Someone actually pulled out "${p.word}"! Total genius move.`,
        es: `¡Sujeten mi pelusa! ¡Alguien sacó "${p.word}"! Qué jugada maestra.`,
        fr: `Tenez ma fourrure ! Quelqu’un a sorti « ${p.word} » ! Coup de maître.`,
        de: `Haltet meinen Flausch fest! Jemand hat echt „${p.word}“ ausgepackt!`,
      }),
    },
  ],
  winner_announced: [
    {
      id: 'wa-1',
      mood: 'celebration',
      text: (p) => ({
        en: `ALL HAIL ${p.winnerName || 'THE CHAMPION'}! Unstoppable, unjinxable, legendary!`,
        es: `¡SALVE ${p.winnerName || 'EL CAMPEÓN'}! ¡Imparable y legendario!`,
        fr: `VIVE ${p.winnerName || 'LE CHAMPION'} ! Imbattable et légendaire !`,
        de: `HOCH LEBE ${p.winnerName || 'DER CHAMPION'}! Unschlagbar und legendär!`,
      }),
    },
    {
      id: 'wa-2',
      mood: 'celebration',
      text: (p) => ({
        en: `Confetti everywhere! ${p.winnerName || 'The winner'} out-weirded the entire lobby!`,
        es: `¡Confeti por todas partes! ¡${p.winnerName || 'El ganador'} venció a toda la sala!`,
        fr: `Pluie de confettis ! ${p.winnerName || 'Le gagnant'} a surpassé tout le salon !`,
        de: `Konfetti für alle! ${p.winnerName || 'Der Sieger'} hat alle übertrumpft!`,
      }),
    },
  ],
  word_accepted: [
    {
      id: 'wacc-1',
      mood: 'excited',
      text: (p) => ({
        en: `Ooh, "${p.word}" is locked in! Keep ’em coming!`,
        es: `¡"${p.word}" guardada! ¡Sigue así!`,
        fr: `« ${p.word} » enregistré ! Continue !`,
        de: `Oha, „${p.word}“ ist gesichert! Weiter so!`,
      }),
    },
  ],
  word_rejected: [
    {
      id: 'wrej-1',
      mood: 'laughing',
      text: () => ({
        en: 'Nice try, pal! Even I know that one doesn’t count.',
        es: '¡Buen intento! Pero hasta yo sé que esa no vale.',
        fr: 'Bien essayé ! Mais même moi je sais que ça ne compte pas.',
        de: 'Netter Versuch! Aber selbst ich weiß, dass das nicht zählt.',
      }),
    },
  ],
  clicked: [
    {
      id: 'cl-1',
      mood: 'laughing',
      text: () => ({
        en: 'Hey! Watch the fluff, I just conditioned these lavender curls!',
        es: '¡Oye! Cuidado con la pelusa, ¡me acabo de peinar!',
        fr: 'Hé ! Attention à ma fourrure, je viens de me coiffer !',
        de: 'Hey! Vorsicht mit dem Flausch, ich hab mich gerade gekämmt!',
      }),
    },
    {
      id: 'cl-2',
      mood: 'peeking',
      text: () => ({
        en: 'Boop! No, poking me does NOT unlock secret Mythic answers.',
        es: '¡Bup! Tocarme NO desbloquea respuestas míticas secretas.',
        fr: 'Bip ! Me toucher ne débloque PAS de réponses secrètes.',
        de: 'Boop! Mich anzustupsen schaltet KEINE geheimen Antworten frei.',
      }),
    },
    {
      id: 'cl-3',
      mood: 'excited',
      text: () => ({
        en: 'Pro tip: if everyone else thinks of it in 1 second, DO NOT TYPE IT.',
        es: 'Consejo: si todos lo piensan en 1 segundo, NO LO ESCRIBAS.',
        fr: 'Astuce : si tout le monde y pense en 1 seconde, NE L’ÉCRIS PAS.',
        de: 'Profi-Tipp: Wenn es jedem sofort einfällt, TIPP ES NICHT.',
      }),
    },
    {
      id: 'cl-4',
      mood: 'shocked',
      text: () => ({
        en: 'Whoa! Personal space, please! I am 98% pure mischievous fluff.',
        es: '¡Ey, espacio personal! Soy 98% pelusa traviesa.',
        fr: 'Oulah, espace personnel ! Je suis à 98% fait de malice.',
        de: 'Whoa, Sicherheitsabstand! Ich bestehe zu 98 % aus Schabernack.',
      }),
    },
    {
      id: 'cl-5',
      mood: 'welcome',
      text: () => ({
        en: 'You can drag me out of the way anytime. I’m aerodynamic!',
        es: 'Puedes arrastrarme a otro lado cuando quieras. ¡Soy aerodinámico!',
        fr: 'Tu peux me déplacer n’importe où. Je suis aérodynamique !',
        de: 'Du kannst mich jederzeit verschieben. Ich bin aerodynamisch!',
      }),
    },
  ],
};

class MochiDialogueManager {
  private recentByEvent = new Map<MochiEventType, string[]>();

  public pick(
    event: MochiEventType,
    lang: Language,
    payload: MochiDialoguePayload = {}
  ): { id: string; mood: MochiMood; line: string } {
    const options = DIALOGUE_BANK[event];
    const recent = this.recentByEvent.get(event) ?? [];

    let candidates = options.filter((o) => !recent.includes(o.id));
    if (candidates.length === 0) {
      candidates = options;
      this.recentByEvent.set(event, []);
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const updatedRecent = [...(this.recentByEvent.get(event) ?? []), chosen.id].slice(
      -Math.max(1, options.length - 1)
    );
    this.recentByEvent.set(event, updatedRecent);

    return {
      id: chosen.id,
      mood: chosen.mood,
      line: chosen.text(payload)[lang],
    };
  }
}

export const mochiDialogue = new MochiDialogueManager();
