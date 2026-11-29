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
| Five options (Cmd/Ctrl+I) | `codex:gpt-6.1-sol`, `openai:gpt-6.2-sol`, `anthropic:claude-opus-5-5` | `LYRICPAD_LYRICS_MODEL` |
| Quick line (Enter) | `codex:gpt-6-luna`, `openai:gpt-6-luna`, `anthropic:claude-haiku-5-5` | `LYRICPAD_FAST_MODEL` |
| Style card (Inspiration) | `anthropic:claude-opus-5-5`, `codex:gpt-6.1-sol`, `openai:gpt-6.2-sol` | `LYRICPAD_RESEARCH_MODEL` |

- **`codex:*`** runs on your ChatGPT subscription through the local Codex CLI. Install it and run `codex login` once. Each call runs `codex exec` with the lyric prompt in place of Codex's coding instructions, and with your Codex config, rules, hooks, plugins and AGENTS.md switched off. It only works where the CLI is installed, so it is for local use.
- **`openai:*`** needs `OPENAI_API_KEY`.
- **`anthropic:*`** needs `ANTHROPIC_API_KEY`. Opus and Sonnet calls use Anthropic's server-side refusal fallback.

Put keys in `apps/notepad/.env.local`:

```bash
OPENAI_API_KEY=...          # optional
ANTHROPIC_API_KEY=...       # optional
GENIUS_ACCESS_TOKEN=...     # optional: lets the style card study a few short excerpts
```

Speed on the ChatGPT subscription, measured on 2026-11-29: a quick line takes about 4 s, five options take 17–28 s, a style card takes about 17 s.

## How suggestions work

1. The client works out the **section** (from `[Verse]`, `[Hook]`, `[Bridge]` labels), a **syllable target** (median of the last four lines, or your lock), and a **rhyme target** (the first line of the current couplet, or your pinned word).
2. It sends those with the text on both sides of the caret, up to 40 of your own lines from other pads as the **voice reference**, the inspiration brief and style card, and the lines you rejected this session.
3. The server builds a genre-specific prompt (`src/lib/lyrics/prompt.ts`) and asks for one line (Enter) or five lines with different strategies (Cmd/Ctrl+I): natural, internal rhyme, concrete image, flip, breath line.
4. It cleans the candidates, drops any that repeat your lines or a rejected line, and ranks the rest by stock-imagery hits, syllable fit and rhyme fit (`src/lib/lyrics/candidates.ts`).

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
| Cmd/Ctrl+S | Save now |

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```
