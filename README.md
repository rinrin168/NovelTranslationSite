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
3. Add the environment variables `DATABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `OWNER_EMAIL`. For `DATABASE_URL`, Supabase's **Transaction pooler** (port 6543) suits Vercel best. If you use the browser extension online, add `EXTENSION_TOKEN` too. Do not add the Gemini key, because the website never calls Gemini.
4. Sign-in is email and password. In Supabase open Authentication, then Users, and add a user with your `OWNER_EMAIL` and a password (tick auto-confirm). Only that address can sign in.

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

- The glossary page, previous and next buttons, paragraph editing, font settings and backups (phase 4).
- The browser extension and ePub (phase 5).

## Phase 3: chapter links

On **Add a chapter**, paste a chapter's address and choose **Get text**. Check the text, then translate.
Sites that refuse, need a sign-in or build the page with scripts still need pasting.
To rule a site out, set `BLOCKED_SITES=example.com,other.cn` in `apps/web/.env.local`.

## Phase 4: daily use

- **Glossary** tab on each novel: add, edit, confirm, remove, and import or export CSV.
- **Edit text** in the reader fixes an English paragraph by hand.
- **Backups:** `pnpm worker` saves one each week in `backups/` and keeps the last eight.
  `pnpm backup` saves one now; `pnpm backup --check` also proves it restores.
  To restore into a new, empty database: `pnpm db:migrate`, then `pnpm restore backups/<file>`.

## Lore wiki

After a chapter is translated, the worker reads it once more and adds what it learned to the novel's lore wiki: characters (who they are, relationships, background), places, groups, items, and how any power system works. Names already in the wiki get a fuller description as more chapters are read; their English name and confirmed mark are never changed. This uses one extra request per chapter (`LORE_AUTO=off` in `.env` turns it off). To fill the wiki from chapters translated earlier, run `pnpm lore` (all novels) or `pnpm lore <novel id>`.

## Reading tools

- **Pinyin:** the translate button in the reader bar offers English only, with the Chinese, or with the Chinese and pinyin above each character (worked out in your browser; a character's reading follows its word).
- **Wiki without spoilers:** the reader's Lore wiki hides entries from chapters you haven't reached and shows each description as it stood at this chapter. A switch turns this off.
- **Characters from the wiki:** the Characters tab lists wiki characters not added yet, with one click to add.
- **Mark a paragraph:** the flag beside a paragraph marks it as badly translated. "Translate again" redoes only the parts those paragraphs are in and tells the AI what was wrong.
- **Reading stats:** words and chapters read today, this week and in all, and the days in a row, on the library page. A chapter counts when you scroll to its end.
- **ePub:** "Download as ePub" on a novel's page makes a book of its translated chapters, with the cover.
- **Several chapters at once:** on the add page, "Several chapters" takes one start link and a number (the "next chapter" links are followed) or a list of up to 50 links. The worker fetches them a few seconds apart and queues each translation. It stops, and says why, when a site refuses.

- **Pairs under each sentence:** with the Chinese on, each English sentence has its Chinese (and pinyin) right under it. The translation keeps no record of which sentence became which, so they are matched by length; a few unusual paragraphs may pair slightly off.
- **Tap a word:** with the Chinese on, tap a Chinese word to see its pinyin and meaning from the offline CC-CEDICT dictionary (no AI request). The text is cut into the longest dictionary words, so a name the dictionary lacks shows its characters one by one. "Save to study" keeps the word with its sentence.
- **Your words:** the Words page lists the saved words, reviews them with spaced repetition (Again, Good, Easy), and exports them as a text file Anki can import.
- **Bookmarks:** the bookmark beside a paragraph saves it, with an optional note. The Saved page lists them and each one opens its paragraph in the chapter.
- **Search:** the Search page finds a name or phrase in the English or the Chinese of every chapter.

The dictionary is CC-CEDICT (https://cc-cedict.org), licensed CC BY-SA 4.0, used through the `cedict-json` package.

## Browser extension

`extension/` holds a small Chrome/Edge extension that sends the chapter page you are reading to your own site, so sites that refuse link fetching (hetushu, 69shuba) still work. Set `EXTENSION_TOKEN` in `apps/web/.env.local`, then follow `extension/README.md`.

## Importing a book

The Import page (link on the library and Add novel pages) takes a PDF or an ePub from your computer. The file is read in your browser, split into chapters (from the ePub's own chapters, or from "Chapter 12" / "第12章" headings in a PDF, or into parts when there are none), and sent to the site in small batches. A Chinese book is saved with the first chapters you choose queued for translation; the others wait, and the novel's page offers "Translate the next 10 chapters" (a single chapter has "Translate this chapter"). An English book is saved already finished and read as it is. A PDF made of scanned pictures has no text to read and needs text recognition first.

## A second translation service

Gemini is sometimes busy, and its free requests run out each day. If you set `FALLBACK_API_KEY`, `FALLBACK_BASE_URL` and `FALLBACK_MODEL` in `.env`, the worker switches to that service when Gemini stops a chapter, and leaves Gemini alone for 10 minutes before trying it again. It works with any service that uses the common "chat completions" format, such as Groq, OpenRouter or Mistral, many of which have a free plan. Chapters translated this way show the fallback model's name in their details. Free models can translate more roughly than Gemini, so check the first few chapters.
