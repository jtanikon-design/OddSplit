# 🎮 OddSplit

### Think fast. Pick rare. Outsmart your friends.

OddSplit is a real-time multiplayer party game where players compete to submit unusual answers to everyday trivia prompts. The goal is simple: choose answers that are valid but less common than everyone else's.

Challenge your friends, discover unexpected answers, and earn points based on answer rarity!

**Live Game:** https://odd-split.vercel.app

---

## ✨ Features

- **Real-Time Multiplayer:** Play with friends in synchronized game rooms.
- **Private & Public Rooms:** Create public rooms or invite friends through private room links.
- **Up to 20 Players:** Compete with a group of friends.
- **Multiple Question Packs:** Explore different trivia categories.
- **Rarity-Based Scoring:** Earn points for submitting uncommon answers.
- **Customizable Room Rules:** Configure rounds, timers, visibility, late joining, and rarity scales.
- **Multiple Languages:** Choose supported prompt languages.
- **Daily Challenge:** Take on a daily trivia challenge.
- **Mochi:** Enjoy a playful mascot that brings personality to the game.
- **Reconnection Support:** Recover room state when reconnecting.
- **No Account Required:** Jump into a game without creating an account.

---

## 🕹️ How to Play

1. Create a room or join an existing room using an invite link.
2. Invite your friends.
3. The host configures the game rules and question packs.
4. The host starts the game.
5. Each player submits an answer before the timer runs out.
6. Answers are evaluated and scored according to the game's rarity system.
7. Compare scores and compete across multiple rounds.
8. The player with the highest score wins!

---

## 🎯 Question Categories

OddSplit includes different question packs:

| Pack | Topics |
|---|---|
| Everyday Chaos | Fruits, animals, kitchens, wardrobes, and colors |
| Pop Culture & Stage | Music, instruments, sports, games, superheroes, and cinema |
| World Wonders | Countries, capitals, monuments, currencies, languages, and rivers |
| Science & Mind | Elements, space, dinosaurs, anatomy, gemstones, and inventions |

### Rarity Scales

Players can choose different scoring styles:

- **Classic:** 1,000–8,000 points
- **High Stakes:** 1,000–12,000 points
- **Balanced:** 1,000–5,000 points

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React 19 | User interface |
| TypeScript | Type safety |
| Vite | Development and production builds |
| Tailwind CSS | Styling |
| Three.js | 3D visuals and animations |
| React Three Fiber | Three.js integration with React |
| Recharts | Data visualization |
| Vercel | Hosting and serverless API deployment |
| Upstash Redis | Shared room state and persistent game data |
| Ably | Real-time multiplayer communication |

---

## 🏗️ Architecture

OddSplit uses a serverless architecture designed to run on Vercel.

- **Frontend:** React application deployed on Vercel.
- **API:** Vercel Serverless Functions handle game operations.
- **Database:** Upstash Redis stores shared room state and game data.
- **Real-Time Communication:** Ably provides WebSocket-based communication between players.
- **Game Logic:** Server-authoritative game operations manage rounds, submissions, and scoring.

### Multiplayer Flow

1. A player creates or joins a room.
2. The server stores the room state in Redis.
3. Players connect to the room's Ably channel.
4. Game events are published to connected players.
5. The server manages authoritative game state and round timing.
6. All players synchronize with the same round information.

---

## 🚀 Getting Started

### Prerequisites

- Node.js
- Bun package manager
- Git
- An Upstash Redis database
- An Ably account

### 1. Clone the repository

```bash
git clone https://github.com/jtanikon-design/OddSplit.git
cd OddSplit
```

### 2. Install dependencies

```bash
bun install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

Add the following variables:

```env
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
ABLY_API_KEY=
```

Obtain the credentials from your respective Upstash and Ably dashboards.

**Important:** Keep all secret keys private. Never commit `.env.local` or expose server-side credentials in frontend code.

### 4. Run the development server

```bash
bun run dev
```

### 5. Build for production

```bash
bun run build
```

---

## ☁️ Deployment

OddSplit is deployed using **Vercel**.

Deployment overview:

1. Push the project to GitHub.
2. Import the repository into Vercel.
3. Configure the required environment variables in Vercel.
4. Deploy the project.
5. Test the production application.

The application uses Vercel Serverless Functions for backend operations, Upstash Redis for shared state, and Ably for real-time communication.

---

## 🔐 Security & Reliability

- Server-side credentials are kept out of the frontend.
- Redis provides shared room state across serverless instances.
- Ably handles real-time communication.
- Server-authoritative game state prevents clients from independently controlling round timing and scoring.
- Room synchronization supports reconnecting players.
- Round timestamps are shared across players to maintain fair answering time.

---

## 🎨 Design Philosophy

OddSplit combines a playful visual identity with competitive multiplayer gameplay.

The interface features:

- A lavender and violet visual theme.
- Mochi, the game's playful mascot.
- Animated 3D elements.
- Interactive game rooms.
- Responsive layouts.
- Sound and visual feedback.

The goal is to make every game session feel lively, social, and unpredictable.

---

## 📌 Project Information

| Detail | Value |
|---|---|
| Project | OddSplit |
| Type | Real-Time Multiplayer Party Game |
| Repository | [GitHub – OddSplit](https://github.com/jtanikon-design/OddSplit) |
| Live Application | [odd-split.vercel.app](https://odd-split.vercel.app) |
| Hosting | Vercel |
| Database | Upstash Redis |
| Real-Time Service | Ably |
| License | Not yet specified |

---

## 💜 Play OddSplit

Gather your friends, think outside the box, and see who can come up with the rarest answers.

**Think different. Score higher. Stay odd!**
