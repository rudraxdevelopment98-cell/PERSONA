"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, AtSign, Check, Globe, Loader2, Lock, Sparkles } from "lucide-react";
import { Alert, Button, Spinner, cx } from "@/components/ui";
import { FaceAvatar } from "@/components/moments";
import { FollowButton } from "@/components/stories";
import { useT } from "@/lib/i18n/client";
import { haptic } from "@/components/motion";
import { AVATAR_EMOJIS, COVERS, coverBg } from "@/lib/domain/moments";
import { DEFAULT_PUBLIC_ITEMS, PUBLIC_ITEMS, type PublicItem } from "@/lib/domain/profile";
import { checkUsernameAction } from "@/app/(app)/discover-actions";
import type { PersonResult } from "@/lib/server/discover";
import { finishProfileSetupAction, skipProfileSetupAction } from "./actions";

const BIO_MAX = 80;

type Current = { username: string | null; isPublic: boolean; items: PublicItem[]; bio: string; avatar: string | null; cover: string };

export function GettingStarted({ name: name0, current, people, showFollow }: { name: string; current: Current; people: PersonResult[]; showFollow: boolean }) {
  const t = useT();
  const router = useRouter();

  const steps = ["welcome", "profile", "username", "bio", ...(showFollow ? ["follow"] : [])] as const;
  const [step, setStep] = useState(0);
  const last = steps.length - 1;

  const [name, setName] = useState(name0 === "You" ? "" : name0);
  const [avatar, setAvatar] = useState<string | null>(current.avatar);
  const [cover, setCover] = useState<string>(current.cover);
  const [username, setUsername] = useState(current.username ?? "");
  const [isPublic, setIsPublic] = useState(current.isPublic);
  const [items, setItems] = useState<PublicItem[]>(current.items.length ? current.items : DEFAULT_PUBLIC_ITEMS);
  const [bio, setBio] = useState(current.bio);

  const [avail, setAvail] = useState<{ ok: boolean; error?: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const seq = useRef(0);

  const handle = username.trim().toLowerCase();
  useEffect(() => {
    if (!handle) { setAvail(null); setChecking(false); return; }
    setChecking(true);
    const id = ++seq.current;
    const tmr = setTimeout(async () => {
      const r = await checkUsernameAction(handle);
      if (id === seq.current) { setAvail(r); setChecking(false); }
    }, 350);
    return () => clearTimeout(tmr);
  }, [handle]);

  const toggleItem = (id: PublicItem) => setItems((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));

  const current3 = steps[step];
  const usernameBlocked = current3 === "username" && ((isPublic && !handle) || checking || (handle !== "" && avail?.ok === false));

  const finish = () => {
    haptic();
    start(async () => {
      setError(null);
      const r = await finishProfileSetupAction({ name, avatar, cover, bio, username: handle || undefined, isPublic, items });
      if (r.error) {
        setError(r.error);
        if (/username/i.test(r.error)) setStep(steps.indexOf("username"));
      } else {
        router.replace("/assessment");
      }
    });
  };

  const skip = () => start(async () => { await skipProfileSetupAction(); router.replace("/assessment"); });

  const next = () => {
    haptic();
    if (step === last) finish();
    else setStep((s) => Math.min(s + 1, last));
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <main className="flex min-h-screen flex-col bg-bg px-5 py-6">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col">
        {/* progress */}
        <div className="mb-8 flex items-center gap-3">
          {step > 0 ? (
            <button type="button" onClick={back} aria-label={t("Back")} className="rounded-full p-1.5 text-muted transition hover:bg-surface hover:text-ink"><ArrowLeft className="size-5" /></button>
          ) : <span className="size-8" />}
          <div className="flex flex-1 gap-1.5">
            {steps.map((_, i) => (
              <span key={i} className={cx("h-1.5 flex-1 rounded-full transition-colors", i <= step ? "bg-primary" : "bg-line")} />
            ))}
          </div>
          {step < last ? (
            <button type="button" onClick={skip} disabled={pending} className="text-sm font-semibold text-muted transition hover:text-ink">{t("Skip")}</button>
          ) : <span className="w-8" />}
        </div>

        <div className="flex flex-1 flex-col">
          {/* 0 — welcome */}
          {current3 === "welcome" && (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <div className="relative mb-6">
                <FaceAvatar name={name || name0} emoji={avatar} cover={cover} size="xl" />
                <span className="absolute -right-1 -top-1 flex size-8 items-center justify-center rounded-full bg-sun text-lg shadow-card">👋</span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t("Welcome to PERSONA")}</h1>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">{t("Let's set up your profile in a few quick steps — you can change anything later in Settings.")}</p>
            </div>
          )}

          {/* 1 — profile (name, avatar, cover) */}
          {current3 === "profile" && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t("Make it yours")}</h1>
              <p className="mt-1 text-sm text-muted">{t("Pick an avatar and a cover colour.")}</p>
              <div className="mt-5 flex flex-col items-center">
                <FaceAvatar name={name || name0} emoji={avatar} cover={cover} size="xl" />
              </div>
              <label htmlFor="gs-name" className="mt-5 block text-sm font-medium">{t("Display name")}</label>
              <input id="gs-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={name0}
                className="mt-1 h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-primary" />
              <p className="mt-5 mb-2 text-xs font-bold uppercase tracking-wide text-muted">{t("Avatar")}</p>
              <div className="grid grid-cols-8 gap-1.5">
                {AVATAR_EMOJIS.map((e) => (
                  <button key={e} type="button" onClick={() => { haptic(); setAvatar(e); }} aria-pressed={avatar === e}
                    className={cx("flex aspect-square items-center justify-center rounded-xl text-xl transition", avatar === e ? "scale-110 bg-primary-soft ring-2 ring-primary" : "bg-surface hover:bg-line")}>{e}</button>
                ))}
              </div>
              <p className="mt-5 mb-2 text-xs font-bold uppercase tracking-wide text-muted">{t("Cover")}</p>
              <div className="grid grid-cols-8 gap-1.5">
                {COVERS.map((c) => (
                  <button key={c.id} type="button" onClick={() => { haptic(); setCover(c.id); }} aria-label={c.label} aria-pressed={cover === c.id}
                    className={cx("aspect-square rounded-xl transition", cover === c.id ? "scale-110 ring-2 ring-primary ring-offset-2 ring-offset-bg" : "")} style={{ background: coverBg(c.id) }} />
                ))}
              </div>
            </div>
          )}

          {/* 2 — username + privacy */}
          {current3 === "username" && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t("Choose a username")}</h1>
              <p className="mt-1 text-sm text-muted">{t("This is how people find and @mention you.")}</p>
              <div className="relative mt-5">
                <AtSign className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input value={username} onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase())} maxLength={20} placeholder="riya_patel"
                  className="h-11 w-full rounded-lg border border-line bg-surface pl-9 pr-10 text-sm outline-none focus:border-primary" />
                {checking && <Spinner className="absolute right-3 top-1/2 -translate-y-1/2" />}
                {!checking && handle && avail?.ok && <Check className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-accent" />}
              </div>
              {handle && avail?.error && <p className="mt-1 text-xs text-danger">{t(avail.error)}</p>}
              {handle && avail?.ok && <p className="mt-1 text-xs text-accent">{t("Available!")}</p>}

              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => setIsPublic(false)} className={cx("rounded-2xl border-2 p-4 text-left transition", !isPublic ? "border-primary bg-primary-soft" : "border-line hover:border-primary/40")}>
                  <Lock className="size-5 text-muted" />
                  <p className="mt-2 font-bold">{t("Private")}</p>
                  <p className="text-xs text-muted">{t("Only followers you approve can see your profile.")}</p>
                </button>
                <button type="button" onClick={() => setIsPublic(true)} className={cx("rounded-2xl border-2 p-4 text-left transition", isPublic ? "border-primary bg-primary-soft" : "border-line hover:border-primary/40")}>
                  <Globe className="size-5 text-primary" />
                  <p className="mt-2 font-bold">{t("Public")}</p>
                  <p className="text-xs text-muted">{t("Anyone can find you and follow instantly.")}</p>
                </button>
              </div>
              {isPublic && (
                <div className="mt-4 rounded-xl border border-line p-3">
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">{t("Show publicly")}</p>
                  <p className="mb-2 text-xs text-muted">{t("Your name and avatar are always shown.")}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {PUBLIC_ITEMS.map((it) => (
                      <label key={it.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" className="size-4 accent-[var(--color-primary)]" checked={items.includes(it.id)} onChange={() => toggleItem(it.id)} />
                        {t(it.label)}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {isPublic && !handle && <div className="mt-3"><Alert tone="warning">{t("Pick a username to make your profile public.")}</Alert></div>}
            </div>
          )}

          {/* 3 — bio */}
          {current3 === "bio" && (
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{t("Add a short bio")}</h1>
              <p className="mt-1 text-sm text-muted">{t("One line about you and what you're working on.")}</p>
              <textarea value={bio} onChange={(e) => setBio(e.target.value.slice(0, BIO_MAX))} rows={3} maxLength={BIO_MAX} placeholder={t("One line about you (optional)")}
                className="mt-5 w-full resize-none rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary" />
              <p className="mt-1 text-right text-xs text-muted">{bio.length}/{BIO_MAX}</p>
            </div>
          )}

          {/* 4 — follow people */}
          {current3 === "follow" && (
            <div className="flex flex-1 flex-col">
              <h1 className="text-2xl font-extrabold tracking-tight">{t("Follow a few people")}</h1>
              <p className="mt-1 text-sm text-muted">{t("Their stories and progress show up in your feed.")}</p>
              {people.length === 0 ? (
                <div className="mt-6 flex flex-1 flex-col items-center justify-center gap-2 text-center text-muted">
                  <Sparkles className="size-7" />
                  <p className="text-sm">{t("No one to suggest yet — you can find people in Search any time.")}</p>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                  {people.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                      <FaceAvatar name={p.name} emoji={p.avatar_emoji} cover={p.cover} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-ink">{p.name}</p>
                        <p className="truncate text-xs text-muted">@{p.username}{p.reason ? ` · ${t(p.reason)}` : ""}</p>
                      </div>
                      <FollowButton authorId={p.id} following={p.isFollowing} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {error && <div className="mt-4"><Alert tone="danger">{t(error)}</Alert></div>}

        {/* footer nav */}
        <div className="mt-6">
          <Button className="w-full" disabled={pending || usernameBlocked} onClick={next}>
            {pending ? <><Loader2 className="size-4 animate-spin" /> {t("Setting up…")}</>
              : step === last ? t("Finish")
              : step === 0 ? <>{t("Get started")} <ArrowRight className="size-4" /></>
              : <>{t("Continue")} <ArrowRight className="size-4" /></>}
          </Button>
        </div>
      </div>
    </main>
  );
}
