"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useStoredPad } from "../hooks/useStoredPad";
import { useTextareaAutosize } from "../hooks/useTextareaAutosize";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { useDictionary } from "../hooks/useDictionary";
import { usePrefs } from "../hooks/usePrefs";
import { useSuggestions } from "../hooks/useSuggestions";
import { useTrackIdeas } from "../hooks/useTrackIdeas";
import { useSongDraft } from "../hooks/useSongDraft";
import { SongDraftModal } from "../components/SongDraftModal";
import type { TrackIdea } from "~/lib/lyrics/ideas";
import { LineOverlay } from "../components/LineOverlay";
import { RhymeHighlights } from "../components/RhymeHighlights";
import { SuggestionOverlay } from "../components/SuggestionOverlay";
import { InspirationModal } from "../components/InspirationModal";
import { RhymeFinder } from "../components/RhymeFinder";
import { SessionBar } from "../components/SessionBar";
import { EDITOR_TEXT } from "../components/rhymeColors";
import { computeWordCount } from "~/lib/word-count";
import { countLineSyllables, lineStress } from "~/lib/phonetics";
import { caretContext, resolveTargets } from "~/lib/lyrics/context";
import { collectVoiceLines } from "~/lib/pads";
import { readAllPads } from "~/lib/storage";
import type { Genre, InspirationResponse, SuggestMode } from "~/lib/lyrics/types";

const pill =
  "rounded-full border border-foreground/[0.08] bg-background/70 px-3 py-1.5 text-xs text-foreground/80 shadow-sm backdrop-blur hover:bg-foreground/5";

function wordAt(text: string, caret: number): string | null {
  const left = /[A-Za-z']*$/.exec(text.slice(0, caret))?.[0] ?? "";
  const right = /^[A-Za-z']*/.exec(text.slice(caret))?.[0] ?? "";
  const word = (left + right).replace(/^'+|'+$/g, "");
  return word.length > 1 ? word : null;
}

function Editor() {
  const router = useRouter();
  const pad = useStoredPad();
  const { content, setContent, settings, currentPadId } = pad;
  const { textareaRef } = useTextareaAutosize(content);
  const dict = useDictionary();
  const { prefs, updatePrefs, models } = usePrefs();
  const suggestions = useSuggestions(currentPadId);
  const trackIdeas = useTrackIdeas();
  const [caret, setCaret] = useState(0);
  const [hasFocus, setHasFocus] = useState(false);
  const [isInspirationOpen, setIsInspirationOpen] = useState(false);
  const [isBuildingStyle, setIsBuildingStyle] = useState(false);
  const [showRhymes, setShowRhymes] = useState(false);
  const songDraft = useSongDraft();
  const [isSongOpen, setIsSongOpen] = useState(false);
  const [songVoiceLines, setSongVoiceLines] = useState<string[]>([]);
  /** Pad text from before a song draft replaced it, for one-step undo. */
  const [undoContent, setUndoContent] = useState<string | null>(null);

  useKeyboardShortcuts(pad.save);

  const countSyllables = useCallback((line: string) => countLineSyllables(line, dict), [dict]);
  const wordCount = useMemo(() => computeWordCount(content), [content]);

  const targets = useMemo(
    () => resolveTargets(content.slice(0, caret), countSyllables, settings),
    [content, caret, countSyllables, settings],
  );
  const currentLine = useMemo(() => caretContext(content.slice(0, caret)).partial, [content, caret]);
  const caretWord = useMemo(() => wordAt(content, caret), [content, caret]);

  const syncCaret = useCallback(() => setCaret(textareaRef.current?.selectionStart ?? 0), [textareaRef]);

  /** The writer's own lines from other pads; empty when storage is blocked. */
  const readVoiceLines = useCallback(
    (max: number, genre: Genre = settings.genre) => {
      try {
        return collectVoiceLines(
          readAllPads().map((p) => ({ ...p, genre: p.settings?.genre ?? "" })),
          currentPadId,
          genre,
          max,
        );
      } catch {
        return [];
      }
    },
    [currentPadId, settings.genre],
  );

  const pitchIdeas = useCallback(
    (steer: string, genre: Genre = settings.genre) =>
      void trackIdeas.pitch({ genre, steer, voiceLines: readVoiceLines(20, genre) }),
    [trackIdeas, settings.genre, readVoiceLines],
  );

  /** Picking a genre in Inspiration re-pitches ideas in it, replacing any pitch still in flight. */
  const handleGenreChange = useCallback(
    (genre: Genre, steer: string) => {
      pad.updateSettings({ genre });
      pitchIdeas(steer, genre);
    },
    [pad, pitchIdeas],
  );

  const requestSuggestions = useCallback(
    (mode: SuggestMode, before: string, after: string) => {
      const t = resolveTargets(before, countSyllables, settings);
      const voiceLines = readVoiceLines(40);
      void suggestions.request({
        mode,
        before,
        after,
        genre: settings.genre,
        section: t.section,
        targetSyllables: t.targetSyllables,
        rhymeTarget: t.rhymeTarget,
        bpm: settings.bpm,
        brief: pad.brief,
        styleCard: pad.styleCard,
        voiceLines,
        model: (mode === "full" ? prefs.lyricsModel : prefs.fastModel) || undefined,
      });
    },
    [countSyllables, settings, readVoiceLines, suggestions, pad.brief, pad.styleCard, prefs.lyricsModel, prefs.fastModel],
  );

  const insertAtCaret = useCallback(
    (text: string, opts: { spaceBefore: boolean }) => {
      const el = textareaRef.current;
      const at = el?.selectionStart ?? content.length;
      const end = el?.selectionEnd ?? at;
      const before = content.slice(0, at);
      const gap = opts.spaceBefore && before && !/\s$/.test(before) && !/^[,.!?;:)'’]/.test(text) ? " " : "";
      setContent(before + gap + text + content.slice(end));
      const caretAt = at + gap.length + text.length;
      requestAnimationFrame(() => {
        el?.setSelectionRange(caretAt, caretAt);
        el?.focus();
        setCaret(caretAt);
      });
    },
    [content, setContent, textareaRef],
  );

  const acceptSuggestion = useCallback(() => {
    if (!suggestions.current) return;
    const partial = caretContext(content.slice(0, textareaRef.current?.selectionStart ?? 0)).partial;
    insertAtCaret(suggestions.current.text, { spaceBefore: partial.trim() !== "" });
    suggestions.clear();
  }, [suggestions, content, textareaRef, insertAtCaret]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget;
      const mod = e.metaKey || e.ctrlKey;

      if (e.key === "Tab" && suggestions.current) {
        e.preventDefault();
        acceptSuggestion();
        return;
      }
      if (e.key === "Escape") {
        if (showRhymes) setShowRhymes(false);
        else if (suggestions.current || suggestions.loading || suggestions.error) suggestions.dismiss();
        return;
      }
      if (e.altKey && (e.code === "BracketRight" || e.code === "BracketLeft") && suggestions.candidates.length > 1) {
        e.preventDefault();
        suggestions.cycle(e.code === "BracketRight" ? 1 : -1);
        return;
      }
      if (e.altKey && e.code === "KeyR") {
        e.preventDefault();
        setShowRhymes((v) => !v);
        return;
      }
      if (mod && e.key.toLowerCase() === "i") {
        e.preventDefault();
        suggestions.rejectAll();
        requestSuggestions("full", content.slice(0, el.selectionStart), content.slice(el.selectionEnd));
        return;
      }
      if (e.key === "Enter" && !e.shiftKey && !mod && !e.altKey) {
        suggestions.clear();
        if (prefs.suggestOnEnter) {
          requestSuggestions("fast", content.slice(0, el.selectionStart) + "\n", content.slice(el.selectionEnd));
        }
      }
    },
    [suggestions, acceptSuggestion, showRhymes, requestSuggestions, content, prefs.suggestOnEnter],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setContent(e.target.value);
      setCaret(e.target.selectionStart);
      // Typing over a suggestion means the writer is writing their own line.
      if (!(e.nativeEvent as InputEvent).inputType?.startsWith("insertLineBreak")) suggestions.clear();
    },
    [setContent, suggestions],
  );

  /** A new track starts with fresh ideas to pick from; earlier ones stay in the cycle. */
  const handleNewPad = useCallback(() => {
    pad.createNewPad();
    songDraft.clear();
    setUndoContent(null);
    router.push("/");
    setIsInspirationOpen(true);
    pitchIdeas("");
  }, [pad, songDraft, router, pitchIdeas]);

  const writeSong = useCallback(
    (note: string, voiceLines = songVoiceLines) =>
      void songDraft.write(
        {
          genre: settings.genre,
          bpm: settings.bpm,
          brief: pad.brief,
          styleCard: pad.styleCard,
          existing: content,
          voiceLines,
          note,
          model: prefs.lyricsModel || undefined,
        },
        songDraft.draft,
      ),
    [songDraft, settings.genre, settings.bpm, pad.brief, pad.styleCard, content, songVoiceLines, prefs.lyricsModel],
  );

  /** Opening the dialog starts a draft straight away unless one is already there or on its way. */
  const openSongDraft = useCallback(() => {
    const voiceLines = readVoiceLines(40);
    setSongVoiceLines(voiceLines);
    setIsSongOpen(true);
    if (!songDraft.draft && !songDraft.loading) writeSong("", voiceLines);
  }, [readVoiceLines, songDraft.draft, songDraft.loading, writeSong]);

  const acceptSongDraft = useCallback(
    (text: string) => {
      setUndoContent(content);
      setContent(text);
      setIsSongOpen(false);
      suggestions.clear();
    },
    [content, setContent, suggestions],
  );

  const ideasForModal = useMemo(
    () => ({
      current: trackIdeas.current,
      index: trackIdeas.index,
      total: trackIdeas.ideas.length,
      loading: trackIdeas.loading,
      error: trackIdeas.error,
      cycle: trackIdeas.cycle,
      more: pitchIdeas,
    }),
    [trackIdeas, pitchIdeas],
  );

  const handleIdeaChosen = useCallback(
    (idea: TrackIdea) => {
      if (idea.bpm) pad.updateSettings({ bpm: idea.bpm });
    },
    [pad],
  );

  const handleInspirationSave = useCallback(
    async (brief: string): Promise<string | null> => {
      const padId = currentPadId; // the result belongs to this pad even if the writer moves on
      if (!brief.trim()) {
        pad.setStyle(padId, "", "", []);
        return null;
      }
      setIsBuildingStyle(true);
      try {
        const res = await fetch("/api/inspiration", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ brief }),
        });
        const data = (await res.json().catch(() => null)) as (InspirationResponse & { error?: string }) | null;
        if (!res.ok || !data) {
          pad.setStyle(padId, brief, "", []);
          return `${data?.error ?? `Style card failed (${res.status}).`} The brief is saved and still guides suggestions.`;
        }
        pad.setStyle(padId, brief, data.styleCard, data.sources);
        return null;
      } catch {
        pad.setStyle(padId, brief, "", []);
        return "Could not reach the server. The brief is saved and still guides suggestions.";
      } finally {
        setIsBuildingStyle(false);
      }
    },
    [pad, currentPadId],
  );

  const lineSyllables = countSyllables(currentLine);
  const stress = dict && currentLine.trim() ? lineStress(currentLine, dict) : "";

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4">
        <SessionBar
          settings={settings}
          onSettings={pad.updateSettings}
          prefs={prefs}
          onPrefs={updatePrefs}
          models={models}
        />
        <div className="flex items-center gap-2">
          <button onClick={openSongDraft} className={pill}>
            Write song
          </button>
          <button onClick={() => setShowRhymes((v) => !v)} className={pill}>
            Rhymes
          </button>
          <button onClick={() => router.push("/history")} className={pill}>
            History
          </button>
          <button onClick={handleNewPad} className={pill}>
            New Pad
          </button>
          <button onClick={() => setIsInspirationOpen(true)} className={pill}>
            {pad.brief ? "Inspiration ✓" : "Inspiration"}
          </button>
        </div>
      </div>

      <main className="relative mx-auto w-full max-w-3xl px-4 pb-24 sm:px-0">
        <div className="relative">
          <RhymeHighlights content={content} dict={dict} />
          <textarea
            id="lyrics"
            ref={textareaRef}
            aria-label="Lyrics notepad"
            spellCheck={false}
            value={content}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onKeyUp={syncCaret}
            onClick={syncCaret}
            onSelect={syncCaret}
            onFocus={() => setHasFocus(true)}
            onBlur={() => setHasFocus(false)}
            placeholder={"Start writing your lyrics…\n\nLabel sections with [Verse], [Hook] or [Bridge]."}
            className={`relative block w-full resize-none border-0 bg-transparent caret-foreground outline-none placeholder:opacity-40 selection:bg-foreground/10 ${EDITOR_TEXT}`}
          />
          <LineOverlay content={content} dict={dict} textareaRef={textareaRef} />
          {hasFocus && (
            <SuggestionOverlay
              content={content}
              candidate={suggestions.current}
              index={suggestions.index}
              total={suggestions.candidates.length}
              loading={suggestions.loading}
              error={suggestions.error}
              textareaRef={textareaRef}
            />
          )}
        </div>
      </main>

      {showRhymes && (
        <RhymeFinder
          word={caretWord}
          dict={dict}
          onPick={(w) => insertAtCaret(w, { spaceBefore: true })}
          onClose={() => setShowRhymes(false)}
        />
      )}

      <div className="fixed bottom-4 right-4 flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-end gap-x-2 gap-y-1 rounded-2xl border border-foreground/[0.08] bg-background/70 px-3 py-1.5 text-xs text-foreground/70 shadow-sm backdrop-blur">
        <span className="inline-flex items-center gap-1">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${pad.saveState === "saving" ? "animate-pulse bg-foreground/40" : "bg-foreground/30"}`}
          />
          {pad.saveState === "saving" ? "Saving…" : "Saved"}
        </span>
        <span className="tabular-nums">{wordCount} words</span>
        {undoContent !== null && (
          <button
            onClick={() => {
              setContent(undoContent);
              setUndoContent(null);
            }}
            className="rounded-full border border-foreground/[0.08] px-2 py-0.5 hover:bg-foreground/5"
          >
            Undo song draft
          </button>
        )}
        <span className="tabular-nums" title="Section, syllable target and rhyme target for the next suggestion">
          {targets.section} · {currentLine.trim() ? `${lineSyllables}/` : ""}
          {targets.targetSyllables ?? "–"} syl{targets.rhymeTarget ? ` · rhyme “${targets.rhymeTarget}”` : ""}
        </span>
        {stress && (
          <span className="font-mono tracking-tight" title="Stress of the current line: / stressed, x unstressed, ? unknown word">
            {stress.replace(/1/g, "/").replace(/0/g, "x")}
          </span>
        )}
        <span className="opacity-70">
          {suggestions.current
            ? `Tab accept · ${suggestions.candidates.length > 1 ? "Alt+[ ] cycle · " : ""}Esc dismiss · `
            : ""}
          {prefs.suggestOnEnter ? "Enter quick line · " : ""}Cmd/Ctrl+I five options · Alt+R rhymes
        </span>
      </div>

      <InspirationModal
        isOpen={isInspirationOpen}
        onClose={() => setIsInspirationOpen(false)}
        onSave={handleInspirationSave}
        brief={pad.brief}
        styleCard={pad.styleCard}
        sources={pad.styleSources}
        isLoading={isBuildingStyle}
        ideas={ideasForModal}
        onIdeaChosen={handleIdeaChosen}
        genre={settings.genre}
        onGenreChange={handleGenreChange}
      />

      <SongDraftModal
        isOpen={isSongOpen}
        onClose={() => setIsSongOpen(false)}
        draft={songDraft.draft}
        loading={songDraft.loading}
        error={songDraft.error}
        genre={settings.genre}
        existing={content}
        voiceLines={songVoiceLines}
        hasInspiration={Boolean(pad.brief.trim())}
        onWrite={writeSong}
        onUse={acceptSongDraft}
      />
    </div>
  );
}

/** useSearchParams (in useStoredPad) needs a Suspense boundary for the static build. */
export default function Home() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}
