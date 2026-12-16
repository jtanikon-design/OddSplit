import type { Language } from '../../shared/types.ts';

export type MochiMood =
  | 'idle'
  | 'welcome'
  | 'excited'
  | 'nervous'
  | 'laughing'
  | 'shocked'
  | 'celebration'
  | 'peeking'
  | 'curious'
  | 'sad'
  | 'proud'
  | 'sleepy';

export type MochiEventType =
  | 'home_greet'
  | 'play_hover'
  | 'player_joined'
  | 'lobby_crowded'
  | 'lobby_banter'
  | 'round_start'
  | 'gameplay_thinking'
  | 'gameplay_streak'
  | 'timer_low'
  | 'round_ended'
  | 'jinx_detected'
  | 'rare_answer'
  | 'reveal_calm'
  | 'winner_announced'
  | 'clicked'
  | 'word_accepted'
  | 'word_rejected';

export interface MochiDialoguePayload {
  playerName?: string;
  playerCount?: number;
  word?: string;
  splitCount?: number;
  points?: number;
  winnerName?: string;
  streakCount?: number;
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
        en: 'Welcome to OddSplit! Let’s see what those brains can do.',
        es: '¡Bienvenidos a OddSplit! Veamos qué saben hacer esas mentes.',
        fr: 'Bienvenue sur OddSplit ! Voyons ce que vos cerveaux ont dans le ventre.',
        de: 'Willkommen bei OddSplit! Zeigt mal, was in euren Köpfen steckt.',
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
  play_hover: [
    {
      id: 'ph-1',
      mood: 'excited',
      text: () => ({
        en: 'Ooh, rounding up the crew? Let’s wreck some friendships!',
        es: '¿Reuniendo al grupo? ¡Hora de poner a prueba esas mentes!',
        fr: 'Oh, on rassemble l’équipe ? Allons tester ces amitiés !',
        de: 'Oho, wird die Truppe zusammengetrommelt? Auf geht’s!',
      }),
    },
    {
      id: 'ph-2',
      mood: 'welcome',
      text: () => ({
        en: 'Yes! Start a room—I promise I’ll only laugh a little when you Jinx.',
        es: '¡Sí! Crea una sala, prometo reírme solo un poquito cuando coincidan.',
        fr: 'Oui ! Crée un salon, je promets de ne rire qu’un peu aux doublons.',
        de: 'Ja! Mach einen Raum auf – ich lache auch nur kurz bei Dopplungen.',
      }),
    },
  ],
  player_joined: [
    {
      id: 'pj-1',
      mood: 'welcome',
      text: (p) => ({
        en: `Oho! Another victim! Welcome, ${p.playerName || 'challenger'}!`,
        es: `¡Ojo, otra víctima! ¡Bienvenido, ${p.playerName || 'retador'}!`,
        fr: `Ohé, une autre victime ! Bienvenue ${p.playerName || 'l’ami'} !`,
        de: `Oho! Noch ein Opfer! Willkommen, ${p.playerName || 'Gast'}!`,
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
  lobby_crowded: [
    {
      id: 'lc-1',
      mood: 'excited',
      text: () => ({
        en: 'Ooooh, the gang is here! This room is about to get wonderfully chaotic.',
        es: '¡Ooooh, llegó toda la pandilla! Esta sala se va a poner caótica.',
        fr: 'Ooooh, toute la bande est là ! Ce salon va être délicieusement chaotique.',
        de: 'Ooooh, die ganze Truppe ist da! Gleich wird es herrlich chaotisch.',
      }),
    },
    {
      id: 'lc-2',
      mood: 'laughing',
      text: (p) => ({
        en: `More players, more chaos! With ${p.playerCount || 'this many'} brains, Jinxes are guaranteed!`,
        es: `¡Más jugadores, más caos! ¡Con ${p.playerCount || 'tantos'}, los choques están asegurados!`,
        fr: `Plus de joueurs, plus de chaos ! À ${p.playerCount || 'autant'}, les doublons sont garantis !`,
        de: `Mehr Spieler, mehr Chaos! Bei ${p.playerCount || 'so vielen'} Köpfen knallt der Jinx garantiert!`,
      }),
    },
    {
      id: 'lc-3',
      mood: 'excited',
      text: (p) => ({
        en: `Whoa, ${p.playerCount || 'a full'} squad in here! Good luck avoiding each other’s answers!`,
        es: `¡Vaya, ${p.playerCount || 'tremendo'} grupo! ¡Buena suerte evitando repetirse!`,
        fr: `Waouh, ${p.playerCount || 'quel'} groupe ! Bonne chance pour éviter les doublons !`,
        de: `Oha, ${p.playerCount || 'eine riesige'} Runde! Viel Glück beim Ausweichen!`,
      }),
    },
  ],
  lobby_banter: [
    {
      id: 'lb-1',
      mood: 'curious',
      text: () => ({
        en: 'Everyone ready? Probably not!',
        es: '¿Todos listos? ¡Seguramente no!',
        fr: 'Tout le monde est prêt ? Probablement pas !',
        de: 'Alle bereit? Wahrscheinlich nicht!',
      }),
    },
    {
      id: 'lb-2',
      mood: 'peeking',
      text: () => ({
        en: 'Psst... if you type "Apple" on a fruit round, I am legally required to giggle.',
        es: 'Pssst... si escribes "Manzana" en frutas, me veré obligado a reírme.',
        fr: 'Chut... si tu tapes « Pomme » en manche fruits, je suis obligé de glousser.',
        de: 'Psst... wer bei Obst „Apfel“ tippt, wird offiziell von mir ausgelacht.',
      }),
    },
    {
      id: 'lb-3',
      mood: 'proud',
      text: () => ({
        en: 'Friendly reminder: obvious answers split points. Weird brains win crowns!',
        es: 'Recordatorio: lo obvio divide puntos. ¡Las mentes raras ganan coronas!',
        fr: 'Rappel amical : les évidences partagent les points. Les esprits bizarres gagnent !',
        de: 'Kurze Erinnerung: Offensichtliches teilt Punkte. Schräge Köpfe holen Kronen!',
      }),
    },
    {
      id: 'lb-4',
      mood: 'sleepy',
      text: () => ({
        en: '*tiny lavender stretch* Just warming up my giggles for your first Jinx...',
        es: '*estiramiento lavanda* Calentando mis risitas para su primer choque...',
        fr: '*petit étirement lavande* Je prépare mes fous rires pour votre premier doublon...',
        de: '*kleines Lavendel-Strecken* Ich wärme schon mal mein Kichern für den ersten Jinx auf...',
      }),
    },
  ],
  round_start: [
    {
      id: 'rs-1',
      mood: 'excited',
      text: () => ({
        en: 'Let’s see what those brains can do. Dodge the obvious!',
        es: '¡Veamos qué hacen esas mentes! ¡Esquiva lo obvio!',
        fr: 'Voyons ce que vos cerveaux valent ! Évitez les évidences !',
        de: 'Zeigt, was eure Gehirne draufhaben! Meidet das Offensichtliche!',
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
  gameplay_thinking: [
    {
      id: 'gt-1',
      mood: 'curious',
      text: () => ({
        en: 'Hmm... what sneaky word are you cooking up over there?',
        es: 'Mmm... ¿qué palabra astuta estás cocinando por ahí?',
        fr: 'Hmm... quel mot rusé es-tu en train de mijoter ?',
        de: 'Hmm... was für ein schlaues Wort kochst du da gerade aus?',
      }),
    },
    {
      id: 'gt-2',
      mood: 'curious',
      text: () => ({
        en: 'Ooh, I can almost hear the gears turning! Think weirder than everyone else!',
        es: '¡Uy, casi oigo girar esos engranajes! ¡Piensa más raro que los demás!',
        fr: 'Oh, j’entends presque les rouages tourner ! Pense plus bizarre que les autres !',
        de: 'Oh, ich hör förmlich die Zahnräder rattern! Denk schräger als die anderen!',
      }),
    },
    {
      id: 'gt-3',
      mood: 'curious',
      text: () => ({
        en: 'Wait... are they copying your idea right now?! Quick, add an obscure backup!',
        es: 'Espera... ¿estarán copiando tu idea?! ¡Rápido, agrega otra opción rara!',
        fr: 'Attends... quelqu’un copie ton idée là ?! Vite, ajoute un mot obscur !',
        de: 'Warte... tippt jemand gerade das Gleiche?! Schnell, noch ein Geheimwort!',
      }),
    },
  ],
  gameplay_streak: [
    {
      id: 'gs-1',
      mood: 'proud',
      text: (p) => ({
        en: `${p.streakCount || 3} words locked in! Look at that trivia brain go!`,
        es: `¡${p.streakCount || 3} palabras guardadas! ¡Qué velocidad mental!`,
        fr: `${p.streakCount || 3} mots validés ! Quel cerveau en feu !`,
        de: `${p.streakCount || 3} Wörter gesichert! Was für ein Turbo-Hirn!`,
      }),
    },
    {
      id: 'gs-2',
      mood: 'excited',
      text: () => ({
        en: 'Ooh, on a roll! Surely nobody else thought of ALL of those... right?',
        es: '¡En racha! Seguro nadie más pensó en TODAS esas... ¿verdad?',
        fr: 'En pleine série ! Personne n’a pensé à TOUT ça... pas vrai ?',
        de: 'Richtiger Lauf! Die hat bestimmt niemand ALLE erraten... oder?',
      }),
    },
  ],
  timer_low: [
    {
      id: 'tl-1',
      mood: 'nervous',
      text: () => ({
        en: 'HELLO?! TIME IS RUNNING OUT!',
        es: '¡¿HOLA?! ¡SE ACABA EL TIEMPO!',
        fr: 'ALLÔ ?! LE TEMPS PRESSE !',
        de: 'HALLO?! DIE ZEIT LÄUFT AB!',
      }),
    },
    {
      id: 'tl-2',
      mood: 'nervous',
      text: () => ({
        en: 'FIVE SECONDS! Type literally anything before the bell rings!',
        es: '¡CINCO SEGUNDOS! ¡Escribe lo que sea antes de que suene!',
        fr: 'CINQ SECONDES ! Tapez n’importe quoi avant le gong !',
        de: 'FÜNF SEKUNDEN! Tipp irgendwas, bevor die Zeit abläuft!',
      }),
    },
    {
      id: 'tl-3',
      mood: 'nervous',
      text: () => ({
        en: 'Hurry, hurry! My tiny lavender heart can’t take this suspense!',
        es: '¡Rápido! ¡Mi pequeño corazón lavanda no aguanta tanta tensión!',
        fr: 'Vite, vite ! Mon petit cœur lavande n’en peut plus !',
        de: 'Schnell! Mein kleines Lavendelherz hält diese Spannung kaum aus!',
      }),
    },
  ],
  round_ended: [
    {
      id: 're-1',
      mood: 'proud',
      text: () => ({
        en: 'Phew! Time’s up—hands off the keyboard! Let’s see the damage...',
        es: '¡Uf! ¡Se acabó el tiempo, manos arriba! Veamos qué pasó...',
        fr: 'Ouf ! Temps écoulé, lâchez le clavier ! Voyons les dégâts...',
        de: 'Puh! Zeit um – Hände weg von der Tastatur! Mal sehen, was passiert ist...',
      }),
    },
    {
      id: 're-2',
      mood: 'idle',
      text: () => ({
        en: 'Whew! We survived that countdown! Now show me the weird answers!',
        es: '¡Uf, sobrevivimos la cuenta regresiva! ¡Muéstrenme esas palabras raras!',
        fr: 'Ouf, on a survécu au chrono ! Montrez-moi vos mots bizarres !',
        de: 'Puh, den Countdown überlebt! Zeigt her eure schrägsten Antworten!',
      }),
    },
    {
      id: 're-3',
      mood: 'sleepy',
      text: () => ({
        en: 'Phew... my heart is finally slowing down. Time for the big reveal!',
        es: 'Uf... ya respiro tranquilo. ¡Llegó la hora de la verdad!',
        fr: 'Ouf... mon cœur ralentit enfin. Place à la révélation !',
        de: 'Puh... mein Puls beruhigt sich wieder. Zeit für die Auflösung!',
      }),
    },
  ],
  jinx_detected: [
    {
      id: 'jd-1',
      mood: 'laughing',
      text: (p) => ({
        en: `STOP COPYING EACH OTHER! ${p.splitCount || 2} of you wrote "${p.word}"!`,
        es: `¡DEJEN DE COPIARSE! ¡${p.splitCount || 2} escribieron "${p.word}"!`,
        fr: `ARRÊTEZ DE VOUS COPIER ! ${p.splitCount || 2} ont mis « ${p.word} » !`,
        de: `HÖRT AUF ABZUSCHREIBEN! ${p.splitCount || 2} Leute hatten „${p.word}“!`,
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
        en: `Bahaha! "${p.word}" got cloned ${p.splitCount || 2} times. Classic hive-mind moment.`,
        es: `¡Jajaja! "${p.word}" se repitió ${p.splitCount || 2} veces. Clásico momento colmena.`,
        fr: `Hahaha ! « ${p.word} » copié ${p.splitCount || 2} fois. Effet mouton garanti.`,
        de: `Hahaha! „${p.word}“ wurde ${p.splitCount || 2}-mal getippt. Klassischer Schwarm-Moment.`,
      }),
    },
  ],
  rare_answer: [
    {
      id: 'ra-1',
      mood: 'shocked',
      text: (p) => ({
        en: `WAIT... HOW DID YOU KNOW "${p.word}"?! Worth ${p.points?.toLocaleString() || 'huge'} pts!`,
        es: `ESPERA... ¡¿CÓMO SABÍAS "${p.word}"?! ¡${p.points?.toLocaleString() || 'Muchos'} pts!`,
        fr: `ATTENDS... COMMENT TU CONNAIS « ${p.word} » ?! ${p.points?.toLocaleString() || 'Énorme'} pts !`,
        de: `WARTE... WOHER KENNST DU „${p.word}“?! ${p.points?.toLocaleString() || 'Mega'} Pkt!`,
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
  reveal_calm: [
    {
      id: 'rc-1',
      mood: 'proud',
      text: () => ({
        en: 'Phew! Zero Jinxes! Everyone actually stayed original this round!',
        es: '¡Uf, cero choques! ¡Todos fueron originales esta ronda!',
        fr: 'Ouf, zéro doublon ! Tout le monde a été original sur cette manche !',
        de: 'Puh, kein einziger Jinx! Diesmal waren alle richtig originell!',
      }),
    },
    {
      id: 'rc-2',
      mood: 'curious',
      text: () => ({
        en: 'Wait—not a single duplicate?! Who are you people and what happened to the chaos?',
        es: 'Espera... ¿ninguna repetida?! ¿Qué pasó con el caos?',
        fr: 'Attendez... aucun doublon ?! Mais où est passé le chaos ?',
        de: 'Moment – keine einzige Dopplung?! Wo ist denn das Chaos hin?',
      }),
    },
  ],
  winner_announced: [
    {
      id: 'wa-1',
      mood: 'celebration',
      text: (p) => ({
        en: `I KNEW YOU HAD IT IN YOU, ${p.winnerName || 'CHAMP'}! Unstoppable!`,
        es: `¡SABÍA QUE PODÍAS, ${p.winnerName || 'CAMPEÓN'}! ¡Imparable!`,
        fr: `JE SAVAIS QUE TU L’AVAIS EN TOI, ${p.winnerName || 'CHAMPION'} !`,
        de: `ICH WUSSTE, DU HAST ES DRAUF, ${p.winnerName || 'CHAMP'}! Unschlagbar!`,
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
        en: `Ooh, "${p.word}" is sneaky! Keep ’em coming!`,
        es: `¡"${p.word}" es muy astuta! ¡Sigue así!`,
        fr: `« ${p.word} », bien joué ! Continue !`,
        de: `Oha, „${p.word}“ ist gerissen! Weiter so!`,
      }),
    },
    {
      id: 'wacc-2',
      mood: 'welcome',
      text: (p) => ({
        en: `Locked "${p.word}"! Now think even weirder!`,
        es: `¡"${p.word}" guardada! ¡Ahora piensa más raro!`,
        fr: `« ${p.word} » validé ! Vise encore plus rare !`,
        de: `„${p.word}“ gesichert! Jetzt noch seltener denken!`,
      }),
    },
  ],
  word_rejected: [
    {
      id: 'wrej-1',
      mood: 'sad',
      text: () => ({
        en: 'Aww, nice try! That word doesn’t count for this one.',
        es: '¡Ay, buen intento! Esa palabra no cuenta aquí.',
        fr: 'Oh, bien essayé ! Ce mot ne compte pas ici.',
        de: 'Aww, netter Versuch! Das Wort zählt hier leider nicht.',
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
      mood: 'curious',
      text: () => ({
        en: 'Boop! Does poking me give bonus points? Hmm... nope, just giggles!',
        es: '¡Bup! ¿Tocarme da puntos extra? Mmm... ¡no, solo risitas!',
        fr: 'Bip ! Me toucher donne des points bonus ? Hmm... non, juste des rires !',
        de: 'Boop! Gibt Stupsen Extrapunkte? Hmm... nö, nur Kichern!',
      }),
    },
    {
      id: 'cl-3',
      mood: 'excited',
      text: () => ({
        en: 'Pro tip: if everyone else thinks of it in 1 second, DO NOT TYPE IT!',
        es: 'Consejo: si todos lo piensan en 1 segundo, ¡NO LO ESCRIBAS!',
        fr: 'Astuce : si tout le monde y pense en 1 seconde, NE L’ÉCRIS PAS !',
        de: 'Profi-Tipp: Wenn es jedem sofort einfällt, TIPP ES NICHT!',
      }),
    },
    {
      id: 'cl-4',
      mood: 'shocked',
      text: () => ({
        en: 'Whoa! Surprise boop! I’m 98% pure lavender squish!',
        es: '¡Whoa, susto sorpresa! ¡Soy 98% pura ternura lavanda!',
        fr: 'Oulah, surprise ! Je suis fait à 98% de douceur lavande !',
        de: 'Whoa, Überraschung! Ich bestehe zu 98 % aus Lavendel-Flausch!',
      }),
    },
    {
      id: 'cl-5',
      mood: 'proud',
      text: () => ({
        en: 'Hehe, I believe in you! Go snatch that Crown Bonus!',
        es: 'Jeje, ¡confío en ti! ¡Ve por ese Bono Corona!',
        fr: 'Héhé, je crois en toi ! Va chercher ce Bonus Couronne !',
        de: 'Hehe, ich glaub an dich! Hol dir den Kronen-Bonus!',
      }),
    },
    {
      id: 'cl-6',
      mood: 'sleepy',
      text: () => ({
        en: '*yawn* Wait, is it my turn to think of rare fruits already?',
        es: '*bostezo* ¿Ya me toca pensar en frutas raras?',
        fr: '*bâillement* C’est déjà à moi de trouver des mots rares ?',
        de: '*gähn* Bin ich etwa schon dran mit seltenen Wörtern?',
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
