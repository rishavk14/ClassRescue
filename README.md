# ClassRescue — AI Timetable Disruption Recovery

ClassRescue is a college-level AI-powered web application that turns plain-English timetable disruptions (faculty leave, room outages, lab failures) into **conflict-free, deterministically validated schedules** and ready-to-broadcast student notices.

## Features

1. **Operations Dashboard**: KPI overview (total classes, affected classes, available teachers, available rooms/labs), today’s live timetable snapshot, and recent disruption feed.
2. **Master Timetable**: Interactive Grid & Table views with filtering (class, lab, modified, unresolvable), search, and click-to-inspect change reasoning modal.
3. **Natural-Language Disruption Reporting**: Type plain English such as `"Patil sir is on leave after 11"`, `"Lab 2 PCs are down today"`, or `"Joshi sir is unavailable from 12"`.
4. **AI Understanding (Server-side Gemini API)**: Extracts structured JSON (`resourceName`, `resourceType`, `disruptionType`, `unavailableFrom`, `unavailableUntil`, `clarificationRequired`, `clarificationQuestion`) via the official `@google/genai` SDK inside Vercel serverless function `/api/understand`. Requests clarification when ambiguous and **never decides whether a replacement is clash-free**.
5. **Deterministic JavaScript Solver & Independent Validator**: Prevents teacher, room, and class clashes, verifies subject qualifications, enforces lab/software & capacity requirements, and blocks invalid solutions independently of AI.
6. **Chained / Second Disruptions**: Processes subsequent disruptions on top of the updated timetable, preserving earlier valid changes and repairing prior assignments if newly impacted.
7. **Solution Explanation**: Side-by-side Original vs. Proposed cards with clear reasoning for every decision and rejected alternatives.
8. **No-Solution Detection**: Honestly flags classes that cannot be rescheduled (e.g., `"Iyer ma'am is on leave today"`) without inventing resources.
9. **Student Notifications**: Auto-generates concise WhatsApp/email-ready notices containing class, time, subject, and new teacher/room with one-click copy and bulk copy.
10. **Audit Log & Undo**: Full timeline of applied disruptions with Undo Last Disruption and Reset Demo Schedule controls.

## Tech Stack

- React 18 + Vite 6 (JavaScript)
- Tailwind CSS 3 + Lucide React icons
- Gemini API (server-side via Vercel serverless functions)
- Pure JavaScript deterministic solver & conflict validator
- Vercel deployment

## Local Setup

```bash
npm install
npm run test:engine   # Run 12 deterministic engine tests
npm run dev           # Start Vite dev server
npm run build         # Production build to dist/
```

## Security: Server-side Gemini API Key

`GEMINI_API_KEY` is read **exclusively** inside [`api/understand.js`](api/understand.js) using the official `@google/genai` JavaScript SDK. It is never prefixed with `VITE_` and never shipped to the browser.

For local testing of the Gemini serverless function with Vercel CLI:

```bash
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local
npx vercel dev
```

When running plain `npm run dev` (or before adding `GEMINI_API_KEY` on Vercel), ClassRescue automatically uses its safe deterministic fallback parser with the exact same anti-hallucination and clarification rules.

## Deploy on Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project into Vercel (Framework Preset: **Vite**).
3. Add Environment Variable in **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY` = your Google AI Studio Gemini API key
   - `GEMINI_MODEL` = `gemini-2.5-flash` (optional)
4. Deploy! Vercel automatically serves the SPA and mounts `/api/understand`.
