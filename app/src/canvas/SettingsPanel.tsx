import { useEffect, useState } from "react";
import appPackage from "../../package.json";
import { ProvidersPanel } from "./ProvidersPanel";
import {
  loadReadingPreference,
  saveReadingPreference,
  loadCardPreference,
  saveCardPreference,
} from "../lib/appConfig";
import type { CardPreference } from "../lib/cardPreference";
import {
  PREVIEW_LINES_CEILING,
  PREVIEW_LINES_FLOOR,
  type ReadingPreference,
} from "../lib/readingPreference";
import { loadTurnSettings, saveTurnSettings } from "../turn/provider";
import {
  managerSelection,
  modelsForMove,
  providerOptions,
  PROVIDER_SENTENCES,
  withLocalIdle,
  withManagerSameAsTask,
  withManagerSelection,
  withSelection,
  type TurnSettings,
} from "../turn/providers";

/**
 * THE SETTINGS SURFACE (Epic 15 story 10) — the app's ONE place to configure
 * anything, reachable from every map.
 *
 * WHY A MODAL AND NOT A PANEL IN THE PLANE: settings are about the app, not
 * about the map on screen. A map surface would be found only on that map, and
 * a panel inside `.plane` would inherit the plane's armed gates; the frame
 * here sits outside all of it, names its sections, and closes when the person
 * is done. Esc, a press outside the block, and the close verb all close it,
 * and closing writes NOTHING (every write in here is a control's own press).
 *
 * WHAT WRITES: only the app config, through the ONE queued read-modify-write
 * in lib/appConfig.ts (turn/provider.ts's saveTurnSettings), and a key only
 * through lib/secret.ts's existing secret commands. This frame knows no
 * workspace path and has no file writer: Settings can never change the map.
 *
 * THE SECTIONS ARE THE FRAME (PROVISIONAL, deliberate room to grow):
 *   - Providers      — the existing ProvidersPanel, moved in whole: rows,
 *                      add/edit/remove, set a key, models with capabilities,
 *                      and the always-on key-store sentence.
 *   - Turn defaults  — the provider:model a new ask starts from (the same
 *                      selection the ask panels carry).
 *   - Reading        — STORY 17 (shortlist items 7–9): the STATED fold
 *                      threshold — how many lines a ground card's face shows
 *                      before its fade and "more". Its own section rather than
 *                      a row under Turn defaults: it is about reading, not
 *                      about the turn, and the check says a person must be
 *                      able to see and change it.
 *   - Local model    — the idle minutes on a row that runs on this machine
 *                      (the row's own field; the shipped default is 10).
 *   - About          — the version and the one-line what-this-is.
 * A later story adds a section by adding one entry and one block; the frame
 * takes no position on how many there may be.
 *
 * PROVISIONAL (ADR-0003's rendering seam): the modal's look, the section
 * order, and the wording. The frame's extensibility is a deliberate seam, not
 * a promise of more settings.
 */

/** The sections the frame knows. Ordered as they render. */
export const SETTINGS_SECTIONS = [
  { id: "providers", label: "Providers" },
  { id: "defaults", label: "Turn defaults" },
  { id: "reading", label: "Reading" },
  { id: "cards", label: "Cards" },
  { id: "local", label: "Local model" },
  { id: "about", label: "About" },
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["id"];

/**
 * STORY 17.12 — THE TWO ROWS' ONE-LINE EXPLANATIONS (ADR-0037 decision 1). The
 * wording is the user's ruling, verbatim: a second model setting nobody
 * understands is worse than none, so each row says what its model is FOR and
 * the manager row says outright that it may be the same model.
 */
export const TASK_MODEL_TOOLTIP =
  "the model that does the work: answers the question, using the context you wired in.";

export const MANAGER_MODEL_TOOLTIP =
  "the model that writes the brief and, after the answer, distils the reply into a card. It can be the same model — a smaller one is often enough for distillation.";

export function SettingsPanel({
  section,
  onSection,
  onClose,
  onChanged,
  onReadingChanged,
  onCardsChanged,
}: {
  /** The section on screen (the ask's shortcut opens Providers). */
  section: SettingsSection;
  /** Switch the section (frame navigation only; nothing is written). */
  onSection: (section: SettingsSection) => void;
  /** Close the modal. Closing writes nothing. */
  onClose: () => void;
  /** A provider row or the selection changed (the app re-reads its facts). */
  onChanged?: () => void;
  /**
   * STORY 17: the stated fold threshold changed, so the app re-reads it and
   * every ground card re-crops behind the modal. Optional so a frame test
   * needs no app chrome.
   */
  onReadingChanged?: () => void;
  /** STORY 25-14: the cards' look changed (the app re-applies its vars). */
  onCardsChanged?: () => void;
}) {
  // Esc closes the whole modal. One listener, on the window, because the
  // modal's own controls are many and focus may be anywhere inside it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="settings-backdrop"
      // A press that lands on the backdrop itself (never inside the block)
      // closes; presses inside bubble to children, whose target is not this.
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="settings-panel"
        role="dialog"
        aria-modal="true"
        aria-label="settings"
      >
        <div className="settings-head">
          <span className="settings-title">settings</span>
          <button
            type="button"
            className="settings-close"
            aria-label="close settings"
            title="close"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="settings-body">
          <nav className="settings-nav" aria-label="settings sections">
            {SETTINGS_SECTIONS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={
                  "settings-nav-item" +
                  (entry.id === section ? " active" : "")
                }
                aria-pressed={entry.id === section}
                onClick={() => onSection(entry.id)}
              >
                {entry.label}
              </button>
            ))}
          </nav>
          <div className="settings-section" data-section={section}>
            {section === "providers" && <ProvidersPanel onChanged={onChanged} />}
            {section === "defaults" && (
              <TurnDefaults onSection={onSection} onChanged={onChanged} />
            )}
            {section === "reading" && (
              <ReadingFold onReadingChanged={onReadingChanged} />
            )}
            {section === "cards" && (
              <CardsFold onCardsChanged={onCardsChanged} />
            )}
            {section === "local" && (
              <LocalModel onSection={onSection} onChanged={onChanged} />
            )}
            {section === "about" && <About />}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * TURN DEFAULTS — the provider:model a new ask starts from. It is the SAME
 * selection an ask's own selector writes (the config has one selection, not a
 * per-surface copy), so changing it here changes what the next ask offers; a
 * row added or removed in Providers is reflected here without a second list.
 */
function TurnDefaults({
  onSection,
  onChanged,
}: {
  onSection: (section: SettingsSection) => void;
  onChanged?: () => void;
}) {
  const [settings, setSettings] = useState<TurnSettings | null>(null);
  const [sentence, setSentence] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadTurnSettings().then((loaded) => {
      if (alive) setSettings(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  /**
   * ONE write path for BOTH rows: every change is the config's existing queued
   * merge (turn/provider.ts), so the task and manager rows can never be saved
   * by two different mechanisms or interleave under each other.
   */
  async function persist(next: TurnSettings): Promise<void> {
    if (settings === null || busy) return;
    setSettings(next);
    setSentence(null);
    setBusy(true);
    try {
      await saveTurnSettings(next);
      onChanged?.();
    } catch (error) {
      const text = String(error).replace(/\s+/g, " ").trim();
      setSentence(text === "" ? "the default could not be saved" : text);
    } finally {
      setBusy(false);
    }
  }

  async function choose(providerId: string, modelId: string): Promise<void> {
    if (settings === null) return;
    await persist(withSelection(settings, providerId, modelId));
  }

  async function chooseManager(
    providerId: string,
    modelId: string,
  ): Promise<void> {
    if (settings === null) return;
    await persist(withManagerSelection(settings, providerId, modelId));
  }

  async function sameAsTask(same: boolean): Promise<void> {
    if (settings === null) return;
    if (same) {
      await persist(withManagerSameAsTask(settings));
      return;
    }
    // Turning "same" OFF states the current model explicitly, so the row keeps
    // its meaning while the person picks a different one.
    const chosen = managerSelection(settings);
    await persist(withManagerSelection(settings, chosen.providerId, chosen.modelId));
  }

  if (settings === null) {
    return <div className="settings-note">reading the turn settings…</div>;
  }

  const options = providerOptions(settings);
  const selected =
    settings.providers.find((row) => row.id === settings.providerId) ?? null;
  const models = selected === null ? [] : modelsForMove(selected, {});
  // STORY 17.12 — THE MANAGER ROW. "Same as the task model" is the EMPTY pair
  // (managerSelection reads it), so the default needs no copied value. The row
  // still SHOWS the provider and model it means, so the state is legible at a
  // glance; unticking it states the current choice explicitly.
  const managerSame =
    settings.managerProviderId === "" || settings.managerModelId === "";
  const managerChosen = managerSelection(settings);
  const managerRow =
    settings.providers.find((row) => row.id === managerChosen.providerId) ??
    null;
  const managerModels =
    managerRow === null ? [] : modelsForMove(managerRow, {});

  return (
    <div className="settings-block">
      <p className="settings-prose">
        Two models, two rows. They may be the same model; the manager row
        starts that way.
      </p>
      {options.length === 0 ? (
        <>
          <div className="settings-note">{PROVIDER_SENTENCES.nothing}</div>
          <button
            type="button"
            className="settings-link"
            onClick={() => onSection("providers")}
          >
            open providers
          </button>
        </>
      ) : (
        <>
          <p className="settings-row-title">
            Task model
            <span
              className="settings-help"
              role="note"
              aria-label={TASK_MODEL_TOOLTIP}
              title={TASK_MODEL_TOOLTIP}
            >
              ?
            </span>
          </p>
          <p className="settings-row-note">{TASK_MODEL_TOOLTIP}</p>
          <label className="settings-field">
            <span>provider</span>
            <select
              value={settings.providerId}
              disabled={busy}
              aria-label="the default provider"
              onChange={(e) => {
                const row = settings.providers.find(
                  (provider) => provider.id === e.target.value,
                );
                void choose(e.target.value, row?.models[0]?.id ?? "");
              }}
            >
              <option value="">nothing selected</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="settings-field">
            <span>model</span>
            <select
              value={settings.modelId}
              disabled={busy}
              aria-label="the default model"
              onChange={(e) =>
                void choose(settings.providerId, e.target.value)
              }
            >
              <option value="">no model</option>
              {models.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
          </label>

          <p className="settings-row-title">
            Manager model
            <span
              className="settings-help"
              role="note"
              aria-label={MANAGER_MODEL_TOOLTIP}
              title={MANAGER_MODEL_TOOLTIP}
            >
              ?
            </span>
          </p>
          <p className="settings-row-note">{MANAGER_MODEL_TOOLTIP}</p>
          <label className="settings-field settings-field-inline">
            <input
              type="checkbox"
              checked={managerSame}
              disabled={busy}
              aria-label="the manager model is the task model"
              onChange={(e) => void sameAsTask(e.target.checked)}
            />
            <span>same as the task model</span>
          </label>
          <label className="settings-field">
            <span>provider</span>
            <select
              value={managerChosen.providerId}
              disabled={busy || managerSame}
              aria-label="the manager provider"
              onChange={(e) => {
                const row = settings.providers.find(
                  (provider) => provider.id === e.target.value,
                );
                void chooseManager(e.target.value, row?.models[0]?.id ?? "");
              }}
            >
              <option value="">nothing selected</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="settings-field">
            <span>model</span>
            <select
              value={managerChosen.modelId}
              disabled={busy || managerSame}
              aria-label="the manager model"
              onChange={(e) =>
                void chooseManager(managerChosen.providerId, e.target.value)
              }
            >
              <option value="">no model</option>
              {managerModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {sentence !== null && (
        <div className="settings-note settings-note-problem" role="status">
          {sentence}
        </div>
      )}
    </div>
  );
}

/**
 * CARDS — STORY 25-14 (ADR-0047's settings): the person's three knobs. The
 * frames' weight, the ink settle's speed, and the three VOICE STACKS — the
 * fonts the hand, the press and the draft read in. System stacks only: the
 * hard constraint stands, and no webfont is ever fetched. (The reading's crop
 * count is the READING section's, below — the fold's stated threshold.)
 *
 * Every control writes through the config's one queued merge on the "keep"
 * press, and what is shown after a save is what LANDED. PROVISIONAL: the
 * labels, the options and the wording.
 */
function CardsFold({ onCardsChanged }: { onCardsChanged?: () => void }) {
  const [preference, setPreference] = useState<CardPreference | null>(null);
  const [drafts, setDrafts] = useState<CardPreference | null>(null);
  const [sentence, setSentence] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadCardPreference().then((loaded) => {
      if (!alive) return;
      setPreference(loaded);
      setDrafts(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function keep(): Promise<void> {
    if (drafts === null || busy) return;
    setSentence(null);
    setBusy(true);
    try {
      const saved = await saveCardPreference(drafts);
      setPreference(saved);
      setDrafts(saved);
      onCardsChanged?.();
    } catch (error) {
      const text = String(error).replace(/\s+/g, " ").trim();
      setSentence(text === "" ? "the cards' look could not be saved" : text);
    } finally {
      setBusy(false);
    }
  }

  const choice = <T extends string | number>(
    label: string,
    key: "frameWeight" | "settleSpeed",
    options: readonly T[],
    words: Readonly<Record<string, string>>,
  ) => (
    <div className="settings-field settings-field-inline">
      <span>{label}</span>
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          className={
            String(drafts?.[key]) === String(option)
              ? "settings-choice settings-choice-on"
              : "settings-choice"
          }
          disabled={busy}
          onClick={() => {
            if (drafts === null) return;
            setDrafts({ ...drafts, [key]: option } as CardPreference);
            if (sentence !== null) setSentence(null);
          }}
        >
          {words[String(option)] ?? String(option)}
        </button>
      ))}
    </div>
  );

  const stack = (label: string, key: "voiceHand" | "voicePress" | "voiceDraft", aria: string) => (
    <label className="settings-field settings-field-inline">
      <span>{label}</span>
      <input
        type="text"
        value={drafts?.[key] ?? ""}
        disabled={busy}
        aria-label={aria}
        onChange={(e) => {
          if (drafts === null) return;
          setDrafts({ ...drafts, [key]: e.target.value });
          if (sentence !== null) setSentence(null);
        }}
      />
    </label>
  );

  if (preference === null || drafts === null) {
    return <div className="settings-note">reading the cards' look…</div>;
  }

  return (
    <div className="settings-block">
      <p className="settings-prose">
        How the cards look and read. A token's reading crops at the lines the
        Reading section states, and its fade ends in one quiet verb; a pinned
        window shows the whole reading, scrolled. The frames' weight draws
        every card's edge, and the ink settle is how a card's words land.
        The three stacks are the fonts your words, the agent's words and the
        words of absence read in — system fonts only.
      </p>
      {choice("frames", "frameWeight", ["thin", "medium", "thick"] as const, {})}
      {choice(
        "ink settle",
        "settleSpeed",
        ["quick", "gentle", "slow"] as const,
        { quick: "quick", gentle: "gentle", slow: "slow" },
      )}
      {stack("your words", "voiceHand", "the font stack for the person's words")}
      {stack("the agent's words", "voicePress", "the font stack for the agent's words")}
      {stack("words of absence", "voiceDraft", "the font stack for the words of absence")}
      <button
        type="button"
        className="settings-save"
        disabled={busy}
        onClick={() => void keep()}
      >
        keep
      </button>
      {sentence !== null && (
        <div className="settings-note" role="status">
          {sentence}
        </div>
      )}
    </div>
  );
}

/**
 * READING — STORY 17 (shortlist items 7–9): the STATED fold threshold.
 *
 * Two bounded counts — how many lines of a card's reading, and how many of its
 * note, the face shows before it folds. They are the SAME numbers the crop and
 * the CSS clamp read (lib/readingPreference.ts owns the bounds, the ground
 * layer consumes them), so what is shown here is what is used; changing them
 * re-crops every ground card behind this modal on the "keep" press, and the
 * write is the config's one queued merge. It is a PREFERENCE, not a counter:
 * nothing here counts lines read, time spent or cards opened, and the map
 * shows no number at all — only its fade and its "more" verb.
 *
 * A value that is not a whole line in the stated bounds is refused in one
 * sentence and NOTHING is written, so a typo can never become a stated
 * threshold. PROVISIONAL (story 17): the section, the bounds and the wording.
 */
function ReadingFold({
  onReadingChanged,
}: {
  onReadingChanged?: () => void;
}) {
  const [preference, setPreference] = useState<ReadingPreference | null>(null);
  const [drafts, setDrafts] = useState<{
    previewLines: string;
    noteLines: string;
  } | null>(null);
  const [sentence, setSentence] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadReadingPreference().then((loaded) => {
      if (!alive) return;
      setPreference(loaded);
      setDrafts({
        previewLines: String(loaded.previewLines),
        noteLines: String(loaded.noteLines),
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  /** One field as a whole line count in the bounds, or null when it is not. */
  function whole(value: string): number | null {
    if (!/^\d+$/.test(value.trim())) return null;
    const lines = Number(value.trim());
    return lines >= PREVIEW_LINES_FLOOR && lines <= PREVIEW_LINES_CEILING
      ? lines
      : null;
  }

  async function keep(): Promise<void> {
    if (preference === null || drafts === null || busy) return;
    const previewLines = whole(drafts.previewLines);
    const noteLines = whole(drafts.noteLines);
    if (previewLines === null || noteLines === null) {
      setSentence(
        "preview lines are a whole number from " +
          PREVIEW_LINES_FLOOR +
          " to " +
          PREVIEW_LINES_CEILING +
          ".",
      );
      return;
    }
    setSentence(null);
    setBusy(true);
    try {
      const saved = await saveReadingPreference({ previewLines, noteLines });
      // What LANDED is what this block shows — never the typed string.
      setPreference(saved);
      setDrafts({
        previewLines: String(saved.previewLines),
        noteLines: String(saved.noteLines),
      });
      onReadingChanged?.();
    } catch (error) {
      const text = String(error).replace(/\s+/g, " ").trim();
      setSentence(text === "" ? "the threshold could not be saved" : text);
    } finally {
      setBusy(false);
    }
  }

  if (preference === null || drafts === null) {
    return <div className="settings-note">reading the fold threshold…</div>;
  }

  const field = (label: string, key: "previewLines" | "noteLines", aria: string) => (
    <label className="settings-field settings-field-inline">
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={drafts[key]}
        disabled={busy}
        aria-label={aria}
        onChange={(e) => {
          const value = e.target.value;
          setDrafts({ ...drafts, [key]: value });
          if (sentence !== null) setSentence(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          void keep();
        }}
      />
    </label>
  );

  return (
    <div className="settings-block">
      <p className="settings-prose">
        How many lines a ground card's face shows before it folds. The cut ends
        in a soft fade, and "more" opens the card. The number here is the number
        the crop uses.
      </p>
      {field("reading lines", "previewLines", "preview lines for a card's reading")}
      {field("note lines", "noteLines", "preview lines for a card's note")}
      <button
        type="button"
        className="settings-save"
        disabled={busy}
        onClick={() => void keep()}
      >
        keep
      </button>
      {sentence !== null && (
        <div className="settings-note settings-note-problem" role="status">
          {sentence}
        </div>
      )}
    </div>
  );
}

/**
 * LOCAL MODEL — the idle window on a row that runs on this machine. It edits
 * the ROW'S field (the host kills that child after this many quiet minutes),
 * never a global setting: two local rows may run with different windows. The
 * shipped default is 10 minutes; a value below one is refused in words.
 */
function LocalModel({
  onSection,
  onChanged,
}: {
  onSection: (section: SettingsSection) => void;
  onChanged?: () => void;
}) {
  const [settings, setSettings] = useState<TurnSettings | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sentence, setSentence] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadTurnSettings().then((loaded) => {
      if (!alive) return;
      setSettings(loaded);
      const minutes: Record<string, string> = {};
      for (const row of loaded.providers) {
        if (row.kind === "local") minutes[row.id] = String(row.idleMinutes);
      }
      setDrafts(minutes);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function save(providerId: string, minutes: number): Promise<void> {
    if (settings === null || busy) return;
    const next = withLocalIdle(settings, providerId, minutes);
    if ("kind" in next) {
      setSentence(next.sentence);
      return;
    }
    setSentence(null);
    setBusy(true);
    try {
      await saveTurnSettings(next);
      setSettings(next);
      onChanged?.();
    } catch (error) {
      const text = String(error).replace(/\s+/g, " ").trim();
      setSentence(text === "" ? "the idle window could not be saved" : text);
    } finally {
      setBusy(false);
    }
  }

  if (settings === null) {
    return <div className="settings-note">reading the local rows…</div>;
  }

  const locals = settings.providers.filter((row) => row.kind === "local");

  return (
    <div className="settings-block">
      <p className="settings-prose">
        A model on this machine is stopped after this many minutes with no turn.
      </p>
      {locals.length === 0 ? (
        <>
          <div className="settings-note">
            no model on this machine is configured yet.
          </div>
          <button
            type="button"
            className="settings-link"
            onClick={() => onSection("providers")}
          >
            open providers
          </button>
        </>
      ) : (
        locals.map((row) => (
          <div className="settings-local-row" key={row.id}>
            <span className="settings-local-name">{row.name}</span>
            <label className="settings-field settings-field-inline">
              <span>idle minutes</span>
              <input
                type="text"
                inputMode="numeric"
                value={drafts[row.id] ?? String(row.idleMinutes)}
                disabled={busy}
                aria-label={"idle minutes for " + row.name}
                onChange={(e) =>
                  setDrafts((current) => ({
                    ...current,
                    [row.id]: e.target.value,
                  }))
                }
              />
            </label>
            <button
              type="button"
              className="settings-save"
              disabled={busy}
              onClick={() =>
                void save(row.id, Number(drafts[row.id] ?? row.idleMinutes))
              }
            >
              keep
            </button>
          </div>
        ))
      )}
      {sentence !== null && (
        <div className="settings-note settings-note-problem" role="status">
          {sentence}
        </div>
      )}
    </div>
  );
}

/** ABOUT — the version and one line. Nothing else, no links to maintain. */
function About() {
  return (
    <div className="settings-block">
      <p className="settings-version">Attentioneer {appPackage.version}</p>
      <p className="settings-prose">
        A map you author of references and distances, where cheap models act as
        bounded delegates.
      </p>
    </div>
  );
}
