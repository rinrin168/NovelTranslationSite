# Novel Translator

A private website that translates Chinese web novels into English with Google's free Gemini models. One person signs in, pastes a chapter, and reads the English as it arrives part by part.

This repository holds phases 1 and 2 of [the technical design](docs/TECHNICAL-DESIGN.md). The pages follow [the UI blueprint](DESIGN.md).

| Folder | What it is |
| --- | --- |
| `novel-test/` | Phase 1: a single-file script for trying translations on your own computer |
| `apps/web` | The website (Next.js): library, novel, add, reader and settings pages, plus the API |
| `apps/worker` | Runs on your computer. Takes translation jobs from the queue and saves each part as it goes |
| `packages/translate` | Splitting into parts, the Gemini prompt, the checks, and the three-attempt rule |
| `packages/db` | Database schema (`sql/0001_schema.sql`), Drizzle tables and shared queries |
| `packages/shared` | Request shapes, limits and text helpers used by both sides |

## Phase 1: translation test

You need Node.js 22.12 or newer and a free Google AI Studio API key, with billing left off.

1. In `novel-test`, copy `.env.example` to `.env` and put your key in it.
2. Make `novels/my-novel/raw/` and save a Chinese chapter there as `001.txt`.
3. Open a terminal in `novel-test` and run:

   ```
   node --env-file=.env translate.mjs my-novel 001
   ```

The English goes to `novels/my-novel/english/001.txt`. The design's Phase 1 section lists the other commands and what to do if the script stops.

## Phase 2: the website

### 1. Install

Install pnpm (`npm install -g pnpm`), then run this in the main folder:

```
pnpm install
```

### 2. Supabase (database and sign-in)

1. Create a free Supabase project.
2. Copy `.env.example` to `.env` in the main folder. Fill in:
   - `DATABASE_URL`: Project settings > Database > Connection string > **Session pooler**
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Project settings > API
   - `OWNER_EMAIL`: your email address
   - `GEMINI_API_KEY`: your AI Studio key
3. Create the tables:

   ```
   pnpm db:migrate
   ```

   This runs each file in `packages/db/sql` once.
4. In Authentication:
   - Under Users, add yourself with the same email as `OWNER_EMAIL`.
   - Under Sign In / Providers, turn off **Allow new users to sign up**.
   - Under URL Configuration, add `http://localhost:3000/auth/callback` to the redirect URLs. Add your Vercel address with `/auth/callback` later.
5. Copy the `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_*` and `OWNER_EMAIL` lines into `apps/web/.env.local`. The website reads that file. The Gemini key stays only in `.env`, for the worker.

### 3. Run it on your computer

Use two terminals in the main folder:

```
pnpm dev
```

```
pnpm worker
```

Open http://localhost:3000, ask for a sign-in link, and add a chapter. The worker's window shows each part as it is saved. When the worker is off, the reader says "Your computer isn't translating right now." Chapters already saved stay readable.

To look at the pages before Supabase is set up, put these lines in `apps/web/.env.local`. Point `DATABASE_URL` at any Postgres you have, then run `pnpm db:migrate`.

```
DATABASE_URL=postgresql://...
LOCAL_DEV_NO_AUTH=1
```

`LOCAL_DEV_NO_AUTH` turns off the owner check. It works only under `pnpm dev`, never in a production build, and `pnpm dev` accepts connections from this computer only. Delete the line if you want sign-in on your computer too.

### 4. Put the website on Vercel

1. Push this repository to GitHub and import it in Vercel.
2. Set **Root Directory** to `apps/web`.
3. Add the environment variables `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `OWNER_EMAIL`. For `DATABASE_URL`, Supabase's **Transaction pooler** (port 6543) suits Vercel best. Do not add the Gemini key, because the website never calls Gemini.
4. Add `https://<your-site>.vercel.app/auth/callback` to Supabase's redirect URLs.

The worker keeps running on your computer with `pnpm worker`. New chapters translate only while it is on.

### Phase 2 test

From the design:

- Paste a chapter on your phone and watch it appear part by part.
- Stop the worker halfway (Ctrl+C), start it again, and check the chapter finishes with no repeated paragraphs.

Also from the design's checks:

- A different email address cannot sign in.
- Signed-out visitors see only the sign-in page.

## Checks for developers

```
pnpm test        # shared, translate and worker tests (the worker tests use an in-memory Postgres)
pnpm typecheck
pnpm lint
pnpm build
```

## Not in this version

These come in later phases, as the design lays out:

- Chapter links (phase 3).
- The glossary page, previous and next buttons, paragraph editing, font settings and backups (phase 4).
- The browser extension and ePub (phase 5).
