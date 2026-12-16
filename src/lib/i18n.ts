import type { Language, RarityTier, ScoringPreset } from '../../shared/types.ts';

export const LANGUAGE_LABELS: Record<Language, string> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
};

export const TIER_LABELS: Record<Language, Record<RarityTier, string>> = {
  en: { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', mythic: 'Mythic' },
  es: { common: 'Común', uncommon: 'Poco común', rare: 'Raro', epic: 'Épico', mythic: 'Mítico' },
  fr: { common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', mythic: 'Mythique' },
  de: { common: 'Häufig', uncommon: 'Selten', rare: 'Rar', epic: 'Episch', mythic: 'Mythisch' },
};

export const SCORING_PRESET_LABELS: Record<
  Language,
  Record<ScoringPreset, { name: string; range: string }>
> = {
  en: {
    classic: { name: 'Classic', range: '1,000 – 8,000 pts' },
    high_stakes: { name: 'High Stakes', range: '1,000 – 12,000 pts' },
    balanced: { name: 'Balanced', range: '1,000 – 5,000 pts' },
  },
  es: {
    classic: { name: 'Clásico', range: '1.000 – 8.000 pts' },
    high_stakes: { name: 'Alto Riesgo', range: '1.000 – 12.000 pts' },
    balanced: { name: 'Equilibrado', range: '1.000 – 5.000 pts' },
  },
  fr: {
    classic: { name: 'Classique', range: '1 000 – 8 000 pts' },
    high_stakes: { name: 'Gros Enjeux', range: '1 000 – 12 000 pts' },
    balanced: { name: 'Équilibré', range: '1 000 – 5 000 pts' },
  },
  de: {
    classic: { name: 'Klassisch', range: '1.000 – 8.000 Pkt' },
    high_stakes: { name: 'Hoher Einsatz', range: '1.000 – 12.000 Pkt' },
    balanced: { name: 'Ausgewogen', range: '1.000 – 5.000 Pkt' },
  },
};

export const UI_TEXT: Record<
  Language,
  {
    navHowTo: string;
    navPacks: string;
    navDaily: string;
    navRooms: string;
    createRoom: string;
    leaveRoom: string;
    heroHeadline: string;
    heroSubhead: string;
    nicknameLabel: string;
    nicknamePlaceholder: string;
    randomName: string;
    joinRoom: string;
    roomCodePlaceholder: string;
    quickPlay: string;
    dailyChallenge: string;
    soundOn: string;
    soundMuted: string;
    exampleHeader: string;
    examplePrompt: string;
    exampleJinxNote: string;
    exampleCrownNote: string;
    howToTitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    packsTitle: string;
    packsSubtitle: string;
    hostWithPack: string;
    promptsCount: string;
    openRoomsTitle: string;
    openRoomsEmpty: string;
    refreshRooms: string;
    joinBtn: string;
    lobbyTitle: string;
    copyInvite: string;
    copiedInvite: string;
    playersLabel: string;
    hostTag: string;
    youTag: string;
    offlineTag: string;
    kickBtn: string;
    settingsTitle: string;
    roundsLabel: string;
    timerLabel: string;
    scoringLabel: string;
    packsSelectLabel: string;
    lateJoinLabel: string;
    privacyLabel: string;
    publicLabel: string;
    privateLabel: string;
    enabledLabel: string;
    disabledLabel: string;
    startGame: string;
    waitingHost: string;
    roundOf: string;
    secondsLeft: string;
    typeAnswerPlaceholder: string;
    submitBtn: string;
    acceptedMsg: string;
    duplicateMsg: string;
    invalidMsg: string;
    yourLockedAnswers: string;
    noAnswersYet: string;
    playersActivity: string;
    answersCount: string;
    revealTitle: string;
    jinxSplitLabel: string;
    uniqueLabel: string;
    apexCrownLabel: string;
    missedGemsTitle: string;
    standingsTitle: string;
    nextRound: string;
    finalResults: string;
    gameOverTitle: string;
    playAgain: string;
    backHome: string;
    awardsTitle: string;
    awardLoneWolf: string;
    awardJinxMagnet: string;
    awardWordsmith: string;
    dailyTitle: string;
    dailySubtitle: string;
    startDaily: string;
    dailyLeaderboard: string;
    dailyEmptyBoard: string;
    roundScore: string;
    totalScore: string;
    getReady: string;
    goPrompt: string;
    roundBannerSub: string;
    timesUp: string;
    tallyingAnswers: string;
    revealingCue: string;
    returnToLobby: string;
    skipIntro: string;
  }
> = {
  en: {
    navHowTo: 'How to Play',
    navPacks: 'Question Packs',
    navDaily: 'Daily Challenge',
    navRooms: 'Open Rooms',
    createRoom: 'Play with Friends',
    leaveRoom: 'Leave Room',
    heroHeadline: "Think Different. Get Rarer. Don't Get Jinxed.",
    heroSubhead:
      'Race the clock to type as many valid answers as you can. Rare words score huge—unless another player typed the exact same thing.',
    nicknameLabel: 'Your Nickname',
    nicknamePlaceholder: 'Enter nickname...',
    randomName: 'Randomize',
    joinRoom: 'Join Room',
    roomCodePlaceholder: 'CODE',
    quickPlay: 'Quick Play',
    dailyChallenge: 'Daily Challenge',
    soundOn: 'Sound On',
    soundMuted: 'Muted',
    exampleHeader: 'How Rarity & Jinx Splitting Work',
    examplePrompt: 'Prompt: Name a fruit',
    exampleJinxNote: '3 players typed Mango -> Split 2,000 ÷ 3 = 667 pts each',
    exampleCrownNote: 'Highest unique answer wins +1,500 Crown Bonus',
    howToTitle: 'Three Steps to Win',
    step1Title: '01. Beat the Countdown',
    step1Desc:
      'Everyone sees the same category at once. Type as many valid answers as fast as you can before time runs out.',
    step2Title: '02. Keep It Secret, Keep It Rare',
    step2Desc:
      'Submissions stay hidden during the round. Common answers score 1,000 pts, while Mythic words reach 8,000+ pts.',
    step3Title: '03. Dodge the Split',
    step3Desc:
      'All answers reveal together. Matching friends splits the points—only unique answers keep the full reward and chase the Crown Bonus.',
    packsTitle: 'Available Question Packs',
    packsSubtitle: 'Mix any combination of packs when hosting a room, or jump straight in with one below.',
    hostWithPack: 'Host with Pack',
    promptsCount: 'categories',
    openRoomsTitle: 'Open Public Rooms',
    openRoomsEmpty: 'No public rooms active right now. Create one or hit Quick Play!',
    refreshRooms: 'Refresh',
    joinBtn: 'Join',
    lobbyTitle: 'Game Lobby',
    copyInvite: 'Copy Invite Link',
    copiedInvite: 'Invite Link Copied',
    playersLabel: 'Players',
    hostTag: 'Host',
    youTag: 'You',
    offlineTag: 'Reconnecting',
    kickBtn: 'Remove',
    settingsTitle: 'Room Rules',
    roundsLabel: 'Rounds',
    timerLabel: 'Round Timer',
    scoringLabel: 'Rarity Scale',
    packsSelectLabel: 'Question Packs',
    lateJoinLabel: 'Late Join',
    privacyLabel: 'Visibility',
    publicLabel: 'Public',
    privateLabel: 'Private',
    enabledLabel: 'Allowed',
    disabledLabel: 'Locked',
    startGame: 'Start Game',
    waitingHost: 'Waiting for host to start the match...',
    roundOf: 'Round',
    secondsLeft: 's left',
    typeAnswerPlaceholder: 'Type an answer and press Enter...',
    submitBtn: 'Submit',
    acceptedMsg: 'Locked in!',
    duplicateMsg: 'Already submitted this round',
    invalidMsg: 'Not recognized in this category',
    yourLockedAnswers: 'Your Private Answers',
    noAnswersYet: 'Type your first answer above—your words stay hidden until reveal.',
    playersActivity: 'Room Activity',
    answersCount: 'locked',
    revealTitle: 'Simultaneous Reveal',
    jinxSplitLabel: 'JINX SPLIT',
    uniqueLabel: 'UNIQUE',
    apexCrownLabel: 'CROWN BONUS',
    missedGemsTitle: 'Rare Gems Nobody Guessed',
    standingsTitle: 'Leaderboard',
    nextRound: 'Next Round',
    finalResults: 'Final Podium',
    gameOverTitle: 'Final Standings',
    playAgain: 'Play Again',
    backHome: 'Back to Home',
    awardsTitle: 'Match Highlights',
    awardLoneWolf: 'Lone Wolf (Most Unique)',
    awardJinxMagnet: 'Jinx Magnet (Most Splits)',
    awardWordsmith: 'Top Wordsmith (Best Single Answer)',
    dailyTitle: 'Daily Challenge',
    dailySubtitle: '3 curated categories per day. Score as high as you can solo and climb today’s board.',
    startDaily: 'Start Today’s Run',
    dailyLeaderboard: 'Today’s Leaderboard',
    dailyEmptyBoard: 'No scores recorded yet today. Set the benchmark!',
    roundScore: 'Round',
    totalScore: 'Total Score',
    getReady: 'Get Ready!',
    goPrompt: 'GO!',
    roundBannerSub: 'Think rare. Keep it secret.',
    timesUp: "Time's Up!",
    tallyingAnswers: 'Locking in answers...',
    revealingCue: 'Revealing Answers...',
    returnToLobby: 'Return to Lobby',
    skipIntro: 'Skip',
  },
  es: {
    navHowTo: 'Cómo Jugar',
    navPacks: 'Paquetes',
    navDaily: 'Reto Diario',
    navRooms: 'Salas Públicas',
    createRoom: 'Crear Sala',
    leaveRoom: 'Salir',
    heroHeadline: 'Piensa raro. Evita dividir.',
    heroSubhead:
      'Compite contra el reloj para escribir respuestas válidas. Las palabras raras valen oro, salvo que alguien más escriba lo mismo.',
    nicknameLabel: 'Tu Apodo',
    nicknamePlaceholder: 'Escribe tu apodo...',
    randomName: 'Aleatorio',
    joinRoom: 'Unirse',
    roomCodePlaceholder: 'CÓDIGO',
    quickPlay: 'Partida Rápida',
    dailyChallenge: 'Reto Diario',
    soundOn: 'Sonido',
    soundMuted: 'Silencio',
    exampleHeader: 'Cómo Funciona la Rareza y la División',
    examplePrompt: 'Categoría: Nombra una fruta',
    exampleJinxNote: '3 jugadores pusieron Mango -> 2.000 ÷ 3 = 667 pts c/u',
    exampleCrownNote: 'La respuesta única más alta gana +1.500 pts extra',
    howToTitle: 'Tres Pasos para Ganar',
    step1Title: '01. Vence al Reloj',
    step1Desc:
      'Todos ven la misma categoría. Escribe tantas respuestas válidas como puedas antes de que acabe el tiempo.',
    step2Title: '02. Secreto y Rareza',
    step2Desc:
      'Tus respuestas son privadas durante la ronda. Las comunes valen 1.000 pts; las míticas superan los 8.000 pts.',
    step3Title: '03. Evita Coincidir',
    step3Desc:
      'Al revelar, coincidir con amigos divide los puntos. Solo las respuestas únicas conservan el premio completo.',
    packsTitle: 'Paquetes de Preguntas',
    packsSubtitle: 'Combina los paquetes que quieras al crear una sala o empieza directamente con uno.',
    hostWithPack: 'Crear con Paquete',
    promptsCount: 'categorías',
    openRoomsTitle: 'Salas Públicas Abiertas',
    openRoomsEmpty: 'No hay salas públicas activas ahora. ¡Crea una o usa Partida Rápida!',
    refreshRooms: 'Actualizar',
    joinBtn: 'Entrar',
    lobbyTitle: 'Sala de Espera',
    copyInvite: 'Copiar Enlace',
    copiedInvite: 'Enlace Copiado',
    playersLabel: 'Jugadores',
    hostTag: 'Anfitrión',
    youTag: 'Tú',
    offlineTag: 'Reconectando',
    kickBtn: 'Expulsar',
    settingsTitle: 'Reglas de la Sala',
    roundsLabel: 'Rondas',
    timerLabel: 'Tiempo',
    scoringLabel: 'Escala',
    packsSelectLabel: 'Paquetes',
    lateJoinLabel: 'Entrada Tardía',
    privacyLabel: 'Visibilidad',
    publicLabel: 'Pública',
    privateLabel: 'Privada',
    enabledLabel: 'Permitida',
    disabledLabel: 'Bloqueada',
    startGame: 'Iniciar Partida',
    waitingHost: 'Esperando a que el anfitrión inicie...',
    roundOf: 'Ronda',
    secondsLeft: 's',
    typeAnswerPlaceholder: 'Escribe una respuesta y pulsa Enter...',
    submitBtn: 'Enviar',
    acceptedMsg: '¡Guardada!',
    duplicateMsg: 'Ya enviaste esa palabra',
    invalidMsg: 'No reconocida en esta categoría',
    yourLockedAnswers: 'Tus Respuestas Privadas',
    noAnswersYet: 'Escribe tu primera respuesta arriba; permanecerán ocultas hasta el final.',
    playersActivity: 'Actividad en Sala',
    answersCount: 'enviadas',
    revealTitle: 'Revelación Simultánea',
    jinxSplitLabel: 'DIVIDIDA',
    uniqueLabel: 'ÚNICA',
    apexCrownLabel: 'BONO CORONA',
    missedGemsTitle: 'Joyas Raras que Nadie Dijo',
    standingsTitle: 'Clasificación',
    nextRound: 'Siguiente Ronda',
    finalResults: 'Podio Final',
    gameOverTitle: 'Resultados Finales',
    playAgain: 'Jugar de Nuevo',
    backHome: 'Volver al Inicio',
    awardsTitle: 'Premios de la Partida',
    awardLoneWolf: 'Lobo Solitario (Más Únicas)',
    awardJinxMagnet: 'Imán de Choques (Más Divididas)',
    awardWordsmith: 'Mejor Palabra Única',
    dailyTitle: 'Reto Diario',
    dailySubtitle: '3 categorías al día. Consigue la mayor puntuación en solitario y sube al ranking.',
    startDaily: 'Empezar Reto de Hoy',
    dailyLeaderboard: 'Ranking de Hoy',
    dailyEmptyBoard: 'Aún no hay puntuaciones hoy. ¡Sé el primero!',
    roundScore: 'Ronda',
    totalScore: 'Puntuación Total',
    getReady: '¡Prepárate!',
    goPrompt: '¡YA!',
    roundBannerSub: 'Piensa raro. Guárdalo en secreto.',
    timesUp: '¡Tiempo!',
    tallyingAnswers: 'Cerrando respuestas...',
    revealingCue: 'Revelando respuestas...',
    returnToLobby: 'Volver a la Sala',
    skipIntro: 'Saltar',
  },
  fr: {
    navHowTo: 'Règles',
    navPacks: 'Thèmes',
    navDaily: 'Défi du Jour',
    navRooms: 'Salons Ouverts',
    createRoom: 'Créer un Salon',
    leaveRoom: 'Quitter',
    heroHeadline: 'Pensez rare. Évitez le partage.',
    heroSubhead:
      'Affrontez le chrono et trouvez un maximum de réponses valides. Les mots rares rapportent gros, sauf si un ami écrit le même.',
    nicknameLabel: 'Votre Pseudo',
    nicknamePlaceholder: 'Entrez un pseudo...',
    randomName: 'Aléatoire',
    joinRoom: 'Rejoindre',
    roomCodePlaceholder: 'CODE',
    quickPlay: 'Partie Rapide',
    dailyChallenge: 'Défi du Jour',
    soundOn: 'Son Activé',
    soundMuted: 'Muet',
    exampleHeader: 'Rareté & Partage des Points',
    examplePrompt: 'Thème : Citez un fruit',
    exampleJinxNote: '3 joueurs ont mis Mangue -> 2 000 ÷ 3 = 667 pts chacun',
    exampleCrownNote: 'La meilleure réponse unique gagne +1 500 pts bonus',
    howToTitle: 'Comment Gagner en 3 Étapes',
    step1Title: '01. Battez le Chrono',
    step1Desc:
      'Tout le monde voit le même thème. Tapez un maximum de réponses valides avant la fin du temps imparti.',
    step2Title: '02. Restez Discret et Rare',
    step2Desc:
      'Vos réponses restent secrètes pendant la manche. Les mots communs valent 1 000 pts, les mythiques 8 000+ pts.',
    step3Title: '03. Évitez les Doublons',
    step3Desc:
      'À la révélation, les réponses identiques se partagent les points. Seuls les mots uniques gardent tout.',
    packsTitle: 'Packs de Questions',
    packsSubtitle: 'Mélangez les packs de votre choix ou lancez directement un salon.',
    hostWithPack: 'Créer avec ce Pack',
    promptsCount: 'catégories',
    openRoomsTitle: 'Salons Publics Ouverts',
    openRoomsEmpty: 'Aucun salon public actif. Créez-en un ou lancez une Partie Rapide !',
    refreshRooms: 'Actualiser',
    joinBtn: 'Rejoindre',
    lobbyTitle: 'Salon d’Attente',
    copyInvite: 'Copier le Lien',
    copiedInvite: 'Lien Copié',
    playersLabel: 'Joueurs',
    hostTag: 'Hôte',
    youTag: 'Vous',
    offlineTag: 'Reconnexion',
    kickBtn: 'Exclure',
    settingsTitle: 'Paramètres',
    roundsLabel: 'Manches',
    timerLabel: 'Durée',
    scoringLabel: 'Barème',
    packsSelectLabel: 'Packs Actifs',
    lateJoinLabel: 'Arrivée Tardive',
    privacyLabel: 'Visibilité',
    publicLabel: 'Public',
    privateLabel: 'Privé',
    enabledLabel: 'Autorisée',
    disabledLabel: 'Verrouillée',
    startGame: 'Lancer la Partie',
    waitingHost: 'En attente du lancement par l’hôte...',
    roundOf: 'Manche',
    secondsLeft: 's',
    typeAnswerPlaceholder: 'Tapez une réponse et appuyez sur Entrée...',
    submitBtn: 'Valider',
    acceptedMsg: 'Enregistré !',
    duplicateMsg: 'Déjà soumis cette manche',
    invalidMsg: 'Non reconnu dans cette catégorie',
    yourLockedAnswers: 'Vos Réponses Secrètes',
    noAnswersYet: 'Tapez votre première réponse ci-dessus — tout reste caché jusqu’à la fin.',
    playersActivity: 'Activité du Salon',
    answersCount: 'mots',
    revealTitle: 'Révélation Simultanée',
    jinxSplitLabel: 'PARTAGÉ',
    uniqueLabel: 'UNIQUE',
    apexCrownLabel: 'BONUS COURONNE',
    missedGemsTitle: 'Perles Rares Manquées',
    standingsTitle: 'Classement',
    nextRound: 'Manche Suivante',
    finalResults: 'Podium Final',
    gameOverTitle: 'Classement Final',
    playAgain: 'Rejouer',
    backHome: 'Accueil',
    awardsTitle: 'Distinctions',
    awardLoneWolf: 'Loup Solitaire (Plus d’Uniques)',
    awardJinxMagnet: 'Aimant à Doublons',
    awardWordsmith: 'Meilleur Mot Unique',
    dailyTitle: 'Défi du Jour',
    dailySubtitle: '3 catégories quotidiennes en solo. Visez le sommet du classement du jour.',
    startDaily: 'Lancer le Défi',
    dailyLeaderboard: 'Classement du Jour',
    dailyEmptyBoard: 'Aucun score aujourd’hui. Soyez le premier !',
    roundScore: 'Manche',
    totalScore: 'Score Total',
    getReady: 'Préparez-vous !',
    goPrompt: 'PARTEZ !',
    roundBannerSub: 'Pensez rare. Restez secret.',
    timesUp: 'Temps écoulé !',
    tallyingAnswers: 'Verrouillage des réponses...',
    revealingCue: 'Révélation des réponses...',
    returnToLobby: 'Retour au Salon',
    skipIntro: 'Passer',
  },
  de: {
    navHowTo: 'Spielregeln',
    navPacks: 'Themenpakete',
    navDaily: 'Tages-Challenge',
    navRooms: 'Offene Räume',
    createRoom: 'Raum erstellen',
    leaveRoom: 'Verlassen',
    heroHeadline: 'Denke selten. Teile nicht.',
    heroSubhead:
      'Tippe gegen die Uhr so viele gültige Antworten wie möglich. Seltene Begriffe bringen hohe Punkte – außer jemand anderes hatte dieselbe Idee.',
    nicknameLabel: 'Dein Name',
    nicknamePlaceholder: 'Spitzname eingeben...',
    randomName: 'Zufall',
    joinRoom: 'Beitreten',
    roomCodePlaceholder: 'CODE',
    quickPlay: 'Schnelles Spiel',
    dailyChallenge: 'Tages-Challenge',
    soundOn: 'Ton An',
    soundMuted: 'Stumm',
    exampleHeader: 'Seltenheit & Punkte-Teilung',
    examplePrompt: 'Kategorie: Nenne eine Frucht',
    exampleJinxNote: '3 Spieler tippen Mango -> 2.000 ÷ 3 = 667 Pkt pro Person',
    exampleCrownNote: 'Die beste einzigartige Antwort erhält +1.500 Kronen-Bonus',
    howToTitle: 'In 3 Schritten zum Sieg',
    step1Title: '01. Gegen die Uhr',
    step1Desc:
      'Alle sehen dieselbe Kategorie. Tippe so viele gültige Begriffe wie möglich, bevor der Timer abläuft.',
    step2Title: '02. Geheim & Selten',
    step2Desc:
      'Eingaben bleiben geheim. Häufige Wörter geben 1.000 Pkt, mythische Begriffe bis zu 8.000+ Pkt.',
    step3Title: '03. Dopplungen meiden',
    step3Desc:
      'Bei der Auflösung teilen doppelte Wörter ihre Punkte. Nur einzigartige Antworten behalten alles.',
    packsTitle: 'Verfügbare Themenpakete',
    packsSubtitle: 'Kombiniere beliebige Pakete im Raum oder starte direkt mit einem Paket.',
    hostWithPack: 'Mit Paket starten',
    promptsCount: 'Kategorien',
    openRoomsTitle: 'Offene Räume',
    openRoomsEmpty: 'Gerade keine öffentlichen Räume aktiv. Erstelle einen oder nutze Schnelles Spiel!',
    refreshRooms: 'Aktualisieren',
    joinBtn: 'Beitreten',
    lobbyTitle: 'Spiellobby',
    copyInvite: 'Einladungslink kopieren',
    copiedInvite: 'Link kopiert',
    playersLabel: 'Spieler',
    hostTag: 'Host',
    youTag: 'Du',
    offlineTag: 'Verbindet',
    kickBtn: 'Entfernen',
    settingsTitle: 'Raumregeln',
    roundsLabel: 'Runden',
    timerLabel: 'Rundenzeit',
    scoringLabel: 'Punkteskala',
    packsSelectLabel: 'Pakete',
    lateJoinLabel: 'Später Beitritt',
    privacyLabel: 'Sichtbarkeit',
    publicLabel: 'Öffentlich',
    privateLabel: 'Privat',
    enabledLabel: 'Erlaubt',
    disabledLabel: 'Gesperrt',
    startGame: 'Spiel starten',
    waitingHost: 'Warte darauf, dass der Host startet...',
    roundOf: 'Runde',
    secondsLeft: 's',
    typeAnswerPlaceholder: 'Antwort tippen und Enter drücken...',
    submitBtn: 'Senden',
    acceptedMsg: 'Gesichert!',
    duplicateMsg: 'Bereits eingegeben',
    invalidMsg: 'In dieser Kategorie nicht erkannt',
    yourLockedAnswers: 'Deine geheimen Antworten',
    noAnswersYet: 'Tippe oben deine erste Antwort ein – alles bleibt bis zur Auflösung geheim.',
    playersActivity: 'Raum-Aktivität',
    answersCount: 'gesichert',
    revealTitle: 'Gemeinsame Auflösung',
    jinxSplitLabel: 'GETEILT',
    uniqueLabel: 'EINZIGARTIG',
    apexCrownLabel: 'KRONEN-BONUS',
    missedGemsTitle: 'Seltene Schätze, die niemand nannte',
    standingsTitle: 'Rangliste',
    nextRound: 'Nächste Runde',
    finalResults: 'Endergebnis',
    gameOverTitle: 'Endstand',
    playAgain: 'Nochmal spielen',
    backHome: 'Zur Startseite',
    awardsTitle: 'Spiel-Auszeichnungen',
    awardLoneWolf: 'Einsamer Wolf (Meiste Unikate)',
    awardJinxMagnet: 'Doppel-Magnet',
    awardWordsmith: 'Bester Einzelbegriff',
    dailyTitle: 'Tages-Challenge',
    dailySubtitle: '3 tägliche Kategorien im Solo-Modus. Erziele den Tages-Highscore.',
    startDaily: 'Heutigen Lauf starten',
    dailyLeaderboard: 'Heutige Bestenliste',
    dailyEmptyBoard: 'Heute noch keine Einträge. Setze die Bestmarke!',
    roundScore: 'Runde',
    totalScore: 'Gesamtpunkte',
    getReady: 'Mach dich bereit!',
    goPrompt: 'LOS!',
    roundBannerSub: 'Denk selten. Bleib geheim.',
    timesUp: 'Zeit um!',
    tallyingAnswers: 'Antworten werden ausgewertet...',
    revealingCue: 'Auflösung läuft...',
    returnToLobby: 'Zurück zur Lobby',
    skipIntro: 'Überspringen',
  },
};
