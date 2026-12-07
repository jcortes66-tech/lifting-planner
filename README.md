# Lifting Overload Generator

A mobile app that helps lifters track their workouts and tells them how much to progressively overload based on their logged lifts — built as a CSC/CTC 492 Senior Design capstone project.

## What it does

- Email/password accounts, with a one-time onboarding questionnaire (name, fitness level, goals) for new signups
- Log sets by exercise (weight, reps, optional RPE), organized by muscle group
- A progressive-overload recommendation: after picking an exercise you've logged before, the app suggests what to lift today based on how hard your last set felt
- An Overview dashboard (lifts logged, training days, personal bests, fitness goals)
- A Progress feed of everything you've logged
- Exercise guides with setup, movement cues, and common mistakes for each lift
- An editable Profile (name, email, fitness level, goals)

## Tech stack

- **Mobile app:** React Native + Expo (Expo Router), TypeScript
- **Backend:** Node.js + Express, SQLite (`better-sqlite3`), `bcryptjs` for password hashing
- **Auth:** email/password with server-issued session tokens, stored on-device with `expo-secure-store`

## Repository structure

```text
.
├── backend/        Node/Express API + SQLite database
├── mobile-app/      Expo/React Native app (iOS/Android/web)
└── docs/
    └── background-studies.md   Early-phase research notes
```

## Running it locally

**Backend:**
```bash
cd backend
npm install
npm start
```
Runs on `http://localhost:8080`.

**Mobile app:**
```bash
cd mobile-app
npm install
npm start
```
Opens Expo's dev tools — scan the QR code with Expo Go on your phone. Update `API_BASE_URL` in `mobile-app/src/constants/api.ts` to your machine's local network IP so the phone can reach the backend.

## Project details

- **Course:** CSC/CTC 492 Senior Design
- **Instructor:** Dr. Brad Hollister
- **Team:** Janet Cortes
- **Status:** Core features complete (auth, logging, progressive overload recommendations, progress tracking, exercise guides, profile); preparing final presentation