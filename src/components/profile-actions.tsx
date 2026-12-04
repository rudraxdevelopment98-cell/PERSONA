"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { cx } from "./ui";
import { useT } from "@/lib/i18n/client";

export function ProfileActions({ username }: { username: string | null }) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  const share = async () => {
    if (!username) return;
    const url = `${location.origin}/stories/by/${username}`;
    try {
      if (navigator.share) await navigator.share({ title: "PERSONA 90", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="mb-5 grid grid-cols-2 gap-2">
      <Link href="/friends/profile" className="flex items-center justify-center rounded-xl bg-primary-soft py-2 text-sm font-bold text-ink transition active:scale-[0.98] hover:bg-primary-soft/70">
        {t("Edit profile")}
      </Link>
      {username ? (
        <button type="button" onClick={share} className="flex items-center justify-center gap-1.5 rounded-xl bg-primary-soft py-2 text-sm font-bold text-ink transition active:scale-[0.98] hover:bg-primary-soft/70">
          {copied ? <><Check className="size-4 text-success" /> {t("Copied")}</> : <><Share2 className="size-4" /> {t("Share profile")}</>}
        </button>
      ) : (
        <Link href="/settings/profile" className={cx("flex items-center justify-center rounded-xl bg-primary-soft py-2 text-sm font-bold text-ink transition active:scale-[0.98] hover:bg-primary-soft/70")}>
          {t("Set username")}
        </Link>
      )}
    </div>
  );
}
