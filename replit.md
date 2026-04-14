# Workspace

## Overview

pnpm workspace monorepo using TypeScript. A Quran guessing game called **QuranQuiz** — players listen to Quranic recitation clips and guess the Surah, the Reciter, or Both. Beautiful Islamic-inspired design with dark mode support.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui + Framer Motion

## Artifacts

- `artifacts/api-server` — Express 5 REST API, serves at `/api`
- `artifacts/quran-quiz` — React + Vite frontend, serves at `/`

## Features

- **Game modes**: Guess the Surah, Guess the Reciter, Guess Both, Continue the Ayah
- **Difficulty levels**: Easy, Normal, Hafiz Mode (12s clips)
- **Juz filter**: All, Last 5, Last 10, Last 15, Juz 30 Only
- **Audio**: Fetches real audio clips from Al-Quran Cloud API (free, no auth)
- **Leaderboard**: Top scores filterable by game mode (4 tabs) and difficulty
- **Stats**: Overall game statistics
- **Dark mode**: Toggle with localStorage persistence
- **Scores**: Submitted to PostgreSQL via REST API (includes difficulty)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally
- `pnpm --filter @workspace/quran-quiz run dev` — run frontend locally

## DB Schema

- `scores` table: id, player_name, score, total_questions, correct_answers, game_mode (enum: surah/reciter/both/continue), difficulty_level (enum: easy/normal/hard, nullable), created_at

## API Routes

- `GET /api/healthz` — health check
- `GET /api/scores` — list recent scores (query: limit, gameMode, difficulty)
- `POST /api/scores` — submit a score (body includes optional difficulty)
- `GET /api/leaderboard` — top scores (query: gameMode, difficulty, limit)
- `GET /api/stats` — overall game statistics

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
