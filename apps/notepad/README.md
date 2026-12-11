# Lyricpad notepad

A lyrics notepad with an AI co-writer, built for rap and R&B first. Pads live in the browser's localStorage.

## Run it

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

### Models

The app picks the first model it can reach for each job. You can override the choice per writer in the top bar, or per machine with env vars.

| Job | Default order | Env override |
| --- | --- | --- |
| Five options (Cmd/Ctrl+I), whole-song drafts | `codex:gpt-6.2-astra`, `anthropic:claude-opus-5-5` | `LYRICPAD_LYRICS_MODEL` |
| Quick line (Enter) | `codex:gpt-6.2-sol`, `anthropic:claude-haiku-5-5` | `LYRICPAD_FAST_MODEL` |
| Style card (Inspiration) | `anthropic:claude-opus-5-5`, `codex:gpt-6.2-astra` | `LYRICPAD_RESEARCH_MODEL` |
| Track ideas (Inspiration, New Pad) | `codex:gpt-6.2-sol`, `anthropic:claude-sonnet-5-5` | `LYRICPAD_IDEAS_MODEL` |

- **`codex:*`** runs on your ChatGPT subscription (Plus is enough), not the OpenAI API. The app pins Codex CLI 0.172.0 as a dependency because older CLIs do not list the GPT-6.2 models. Sign in once with `pnpm --filter @lyrics/notepad exec codex login`; it shares `~/.codex` with any other Codex install. Each call runs `codex exec` with the lyric prompt in place of Codex's coding instructions, with your Codex config, rules, hooks, plugins and AGENTS.md switched off, and with its shell, file, browser and web tools disabled. It runs on your machine, so it is for local use.
- **`anthropic:*`** needs `ANTHROPIC_API_KEY`. Opus and Sonnet calls use Anthropic's server-side refusal fallback.

Optional keys go in `apps/notepad/.env.local`:

```bash
ANTHROPIC_API_KEY=...       # optional: Claude models, and Claude for style cards
GENIUS_ACCESS_TOKEN=...     # optional: lets the style card study a few short excerpts
CODEX_BIN=...               # optional: use a different codex binary
```

Speed on a Plus subscription, measured on 2026-11-29: a quick line takes about 5 s, five options take 7–9 s, a style card takes about 20 s.

## How suggestions work

1. The client works out the **section** (from `[Verse]`, `[Hook]`, `[Bridge]` labels), a **syllable target** (median of the last four lines, or your lock), and a **rhyme target** (the first line of the current couplet, or your pinned word).
2. It sends those with the text on both sides of the caret, up to 40 of your own lines from other pads as the **voice reference**, the inspiration brief and style card, and the lines you rejected this session.
3. The server builds a genre-specific prompt (`src/lib/lyrics/prompt.ts`) and asks for one line (Enter) or, on Cmd/Ctrl+I, eight lines, each from a different move: the natural next line plus seven drawn at random from a bank of 13 (say it plain, admission, brag, quoted speech, question, time jump, callback, one detail, number, internal rhyme, flip, breath line, self-roast). Each press draws a new set.
4. It cleans the candidates, drops any that repeat your lines or a rejected line, and scores the rest on stock-imagery hits, syllable fit and rhyme fit (`src/lib/lyrics/candidates.ts`). It then keeps five, one at a time, marking down any line that shares a word with one already kept (words from your pad don't count), so the five are five different ideas. If fewer than four survive, it asks once more.

**Track ideas.** New Pad opens Inspiration and pitches six starting points in the pad's genre (a new pad keeps the last pad's genre; pick another at the top of Inspiration to re-pitch in it): a title, what just happened and to whom, four concrete details, a sound with reference artists, and a tempo. They lean on your own lines from other pads and on anything already in the brief box. Cycle with the arrows or Alt+[ / Alt+]; More pitches six new ones without repeating titles. Start from this puts the idea in the brief box and sets the BPM; save to build its style card. Ideas take about 25 s.

**Write song** drafts the whole song with section labels, in a default shape per genre (R&B: verse, pre-hook, hook, verse, pre-hook, hook, bridge, hook). It reads the brief, style card, BPM and your lines from other pads, and keeps every line already in the pad word for word. Add a direction ("shorter hook, pettier verse 2") and Write another for a different draft. Before you accept, lines with stock imagery or copied from another pad are highlighted, and the modal warns if the draft changed any of your lines. Replace pad with this draft swaps it in; Undo song draft in the status bar puts your pad back. A draft takes about 20 s.

**Inspiration** turns a brief into a style card: the model names the artists, reads up to three 12-line excerpts per artist from Genius (when a token is set), and describes voice, subjects, vocabulary, rhyme, flow and signatures. Lyrics are never stored or sent with suggestions, and any card line that shares five words with an excerpt is removed.

## Writing tools

- Syllable count, rhyme-scheme letter and multisyllabic rhyme length in the right margin.
- Words that rhyme with a nearby word are highlighted in the same color.
- Stress of the current line in the status bar (`/` stressed, `x` unstressed).
- Rhyme finder (Alt+R): perfect and slant rhymes for the word at the caret, common words first.

All of it comes from the CMU Pronouncing Dictionary plus a slang and number layer in `src/lib/phonetics/`, loaded in the background after the page opens.

## Keys

| Key | Does |
| --- | --- |
| Enter | New line, then a quick suggestion (turn off with "Suggest on Enter") |
| Cmd/Ctrl+I | Five options for the caret; press again for a fresh five |
| Alt+] / Alt+[ | Next / previous option |
| Tab | Accept |
| Esc | Dismiss (the line is sent back as rejected next time) |
| Alt+R | Rhyme finder |
| Alt+] / Alt+[ (Inspiration open) | Next / previous track idea |
| Cmd/Ctrl+S | Save now |

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```
