"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Lock, Plus, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { Button, Input, Select, Textarea, cx } from "@/components/ui";
import { COVERS } from "@/lib/domain/moments";
import { LANGUAGES } from "@/lib/domain/languages";
import { StoryCover } from "@/components/stories";
import { CONTENT_RATINGS, type ContentRating } from "@/lib/domain/identity";
import { createStoryAction, updateStoryAction, savePartAction, deletePartAction, publishStoryAction, assistAction } from "../stories-actions";
import { useT } from "@/lib/i18n/client";

type Part = { id?: string; title: string; body: string; isLocked?: boolean };
type Initial = { id: string; title: string; summary: string; cover: string | null; language: string; tags: string[]; kind: "story" | "series"; rating?: ContentRating; parts: Part[] } | null;

export function StoryEditor({ initial, defaultLanguage, canMature = false }: { initial: Initial; defaultLanguage: string; canMature?: boolean }) {
  const t = useT();
  const router = useRouter();
  const [storyId, setStoryId] = useState<string | null>(initial?.id ?? null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [cover, setCover] = useState(initial?.cover ?? "teal");
  const [language, setLanguage] = useState(initial?.language ?? defaultLanguage);
  const [tags, setTags] = useState((initial?.tags ?? []).join(", "));
  const [kind, setKind] = useState<"story" | "series">(initial?.kind ?? "story");
  const [rating, setRating] = useState<ContentRating>(initial?.rating ?? "everyone");
  const [parts, setParts] = useState<Part[]>(initial?.parts?.length ? initial.parts : [{ title: "", body: "" }]);
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(!initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [titleIdeas, setTitleIdeas] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const notesRef = useRef<HTMLTextAreaElement>(null);

  const setPart = (i: number, p: Partial<Part>) => setParts((prev) => prev.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const ai = async (label: string, fn: () => Promise<{ error?: string } | undefined>) => {
    setBusy(label); setError(null);
    try { const r = await fn(); if (r?.error) setError(r.error); } finally { setBusy(null); }
  };

  const draftFromNotes = () =>
    ai("draft", async () => {
      const r = await assistAction("draft", { text: notes });
      if (r.error) return r;
      const d = r.data!;
      const body = d.body ?? "";
      if (!title && d.title) setTitle(d.title);
      if (!summary && d.summary) setSummary(d.summary);
      setParts((prev) => (prev.length === 1 && !prev[0].body ? [{ title: "", body }] : [...prev, { title: "", body }]));
      setShowNotes(false);
      return undefined;
    });

  const continuePart = (i: number) =>
    ai(`cont-${i}`, async () => {
      const r = await assistAction("continue", { text: parts[i].body });
      if (r.error) return r;
      setPart(i, { body: `${parts[i].body}\n\n${r.data!.body ?? ""}`.trim() });
      return undefined;
    });

  const polishPart = (i: number) =>
    ai(`polish-${i}`, async () => {
      const r = await assistAction("polish", { text: parts[i].body });
      if (r.error) return r;
      setPart(i, { body: r.data!.body ?? "" });
      return undefined;
    });

  const suggestTitles = () =>
    ai("titles", async () => {
      const r = await assistAction("titles", { text: parts.map((p) => p.body).join("\n").slice(0, 4000) || notes });
      if (r.error) return r;
      setTitleIdeas(r.data!.titles ?? []);
      return undefined;
    });

  async function saveAll(): Promise<string | null> {
    setError(null);
    if (!title.trim()) { setError(t("Give your story a title.")); return null; }
    const meta = { title, summary, cover, language, tags: tags.split(",").map((x) => x.trim()).filter(Boolean), kind, rating };
    let id = storyId;
    if (!id) {
      const r = await createStoryAction(meta);
      if (r.error || !r.data) { setError(r.error ?? t("Could not save.")); return null; }
      id = r.data.id; setStoryId(id);
    } else {
      const r = await updateStoryAction(id, meta);
      if (r.error) { setError(r.error); return null; }
    }
    const next = [...parts];
    for (let i = 0; i < next.length; i++) {
      if (!next[i].body.trim()) continue;
      const r = await savePartAction(id, { id: next[i].id, title: next[i].title || undefined, body: next[i].body, isLocked: Boolean(next[i].isLocked) });
      if (r.error || !r.data) { setError(r.error ?? t("Could not save.")); return null; }
      next[i] = { ...next[i], id: r.data.id };
    }
    setParts(next);
    return id;
  }

  const onSaveDraft = () => start(async () => { const id = await saveAll(); if (id) { setSaved(true); setTimeout(() => setSaved(false), 1500); router.refresh(); } });
  const onPublish = () => start(async () => {
    const id = await saveAll();
    if (!id) return;
    const r = await publishStoryAction(id);
    if (r.error) { setError(r.error); return; }
    router.push(`/stories/${id}`);
  });

  const addPart = () => { setKind("series"); setParts((p) => [...p, { title: "", body: "" }]); };
  const removePart = (i: number) => {
    const p = parts[i];
    if (p.id) start(async () => { await deletePartAction(p.id!); });
    setParts((prev) => prev.filter((_, j) => j !== i));
  };

  return (
    <div className="space-y-5 pb-28">
      {/* AI jump-start */}
      {showNotes ? (
        <section className="rounded-2xl border border-accent/30 bg-accent-soft/50 p-4">
          <div className="mb-2 flex items-center gap-2 font-bold text-ink"><Sparkles className="size-5 text-accent" /> {t("Start from a real moment")}</div>
          <p className="mb-2 text-sm text-muted">{t("Tell me what happened in a few lines — I'll turn it into a story you can edit.")}</p>
          <Textarea ref={notesRef} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("e.g. Today I finally spoke up in a meeting when...")} className="min-h-28 bg-surface" />
          <div className="mt-2 flex items-center gap-2">
            <Button onClick={draftFromNotes} disabled={busy === "draft" || !notes.trim()}>
              {busy === "draft" ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} {t("Write it for me")}
            </Button>
            <button type="button" onClick={() => setShowNotes(false)} className="text-sm font-semibold text-muted hover:text-ink">{t("I'll write myself")}</button>
          </div>
        </section>
      ) : (
        <button type="button" onClick={() => setShowNotes(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-accent/40 py-2.5 text-sm font-bold text-accent">
          <Sparkles className="size-4" /> {t("Need a jump-start? Let AI draft it")}
        </button>
      )}

      {/* metadata */}
      <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-sm font-semibold">{t("Title")}</label>
            <button type="button" onClick={suggestTitles} disabled={busy === "titles"} className="inline-flex items-center gap-1 text-xs font-bold text-accent">
              {busy === "titles" ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} {t("Title ideas")}
            </button>
          </div>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={t("A title that pulls people in")} />
          {titleIdeas.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {titleIdeas.map((ti) => (
                <button key={ti} type="button" onClick={() => { setTitle(ti); setTitleIdeas([]); }} className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-ink hover:bg-accent-soft">{ti}</button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold">{t("One-line summary")}</label>
          <Input value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={300} placeholder={t("What is it about? (optional)")} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-sm font-semibold">{t("Language")}</label>
            <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">{t("Tags")}</label>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder={t("confidence, work")} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold">{t("Cover")}</label>
          <div className="flex flex-wrap gap-2">
            {COVERS.map((c) => (
              <button key={c.id} type="button" aria-label={c.label} onClick={() => setCover(c.id)} className={cx("size-9 rounded-lg ring-2 ring-offset-2 ring-offset-surface transition", cover === c.id ? "ring-accent" : "ring-transparent")} style={{ background: c.bg }}>
                {cover === c.id && <Check className="mx-auto size-4 text-white" />}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold">{t("Audience")}</label>
          <div className="flex flex-wrap gap-2">
            {CONTENT_RATINGS.map((r) => {
              const locked = r.id === "mature" && !canMature;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={locked}
                  onClick={() => setRating(r.id)}
                  className={cx("rounded-full border px-3 py-1.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", rating === r.id ? "border-accent bg-accent-soft text-accent" : "border-line hover:border-line-strong")}
                >
                  {t(r.label)}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-muted">{t(CONTENT_RATINGS.find((r) => r.id === rating)?.hint ?? "")}</p>
          {!canMature && <p className="mt-1 text-xs text-muted">{t("Only adults (18+) can publish Mature stories.")}</p>}
        </div>
      </section>

      {/* preview cover */}
      <StoryCover cover={cover} className="h-20 items-center rounded-2xl p-4">
        <span className="line-clamp-1 text-lg font-extrabold text-ink">{title || t("Your story")}</span>
      </StoryCover>

      {/* parts */}
      {parts.map((p, i) => (
        <section key={i} className="space-y-2 rounded-2xl border border-line bg-surface p-4">
          {(kind === "series" || parts.length > 1) && (
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-ink">{t("Part {0}", i + 1)}</span>
              <Input value={p.title} onChange={(e) => setPart(i, { title: e.target.value })} placeholder={t("Part title (optional)")} className="h-8 flex-1" />
              {parts.length > 1 && <button type="button" onClick={() => removePart(i)} aria-label={t("Remove part")} className="text-muted hover:text-danger"><Trash2 className="size-4" /></button>}
            </div>
          )}
          <Textarea value={p.body} onChange={(e) => setPart(i, { body: e.target.value })} placeholder={t("Write your story…")} className="min-h-48" />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => continuePart(i)} disabled={busy === `cont-${i}` || !p.body.trim()} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-50">
              {busy === `cont-${i}` ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5 text-accent" />} {t("Continue")}
            </button>
            <button type="button" onClick={() => polishPart(i)} disabled={busy === `polish-${i}` || !p.body.trim()} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-xs font-bold text-ink disabled:opacity-50">
              {busy === `polish-${i}` ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5 text-accent" />} {t("Polish")}
            </button>
            {i > 0 && (
              <button type="button" onClick={() => setPart(i, { isLocked: !p.isLocked })} className={cx("inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition", p.isLocked ? "border-accent bg-accent-soft text-accent" : "border-line text-muted")}>
                <Lock className="size-3.5" /> {p.isLocked ? t("Premium · locked") : t("Make premium")}
              </button>
            )}
            <span className="ml-auto text-xs text-muted">{p.body.length}</span>
          </div>
        </section>
      ))}

      <button type="button" onClick={addPart} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line py-2.5 text-sm font-bold text-muted hover:text-ink">
        <Plus className="size-4" /> {t("Add another part")}
      </button>

      {error && <p className="flex items-center gap-1.5 text-sm font-medium text-danger"><X className="size-4" /> {error}</p>}

      {/* sticky save bar */}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:bottom-0 lg:left-60">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <Button variant="secondary" onClick={onSaveDraft} disabled={pending} className="flex-1">
            {pending ? <Loader2 className="size-4 animate-spin" /> : saved ? <Check className="size-4" /> : null} {saved ? t("Saved") : t("Save draft")}
          </Button>
          <Button onClick={onPublish} disabled={pending} className="flex-1">{t("Publish")}</Button>
        </div>
      </div>
    </div>
  );
}
