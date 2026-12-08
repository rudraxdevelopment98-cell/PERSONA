"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { Alert, Button, Input, Label, Spinner } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import { useT } from "@/lib/i18n/client";

function safeNext(next: string | null) {
  // Default to "/" so the root route can send the user to the right home
  // (Stories feed when it's on, else the dashboard) without the client knowing the flag.
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === "signup") {
        if (!agree) throw new Error("Please confirm you are 18+ and agree to the Terms and Privacy Policy.");
        if (password.length < 10) throw new Error("Use a password of at least 10 characters.");
        const { error } = await authClient.signUp.email({ email, password, name: name.trim().slice(0, 80) || "Member" });
        if (error) throw new Error(error.message || "Could not create your account.");
        // Record the agreement (if this fails, the app asks again on the first screen).
        await fetch("/api/consent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agree: true }) }).catch(() => {});
        router.replace("/assessment");
        return;
      } else {
        const { error } = await authClient.signIn.email({ email, password });
        if (error) throw new Error(error.status === 401 ? "Incorrect email or password." : error.message || "Could not sign in.");
        router.replace(safeNext(params.get("next")));
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="mb-8 inline-block">
          <Logo />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{mode === "login" ? t("Sign in") : t("Create your account")}</h1>
        <p className="mt-1 text-sm text-muted">
          {mode === "login" ? t("Continue your programme.") : t("Your data is private to you and can be exported or deleted at any time.")}
        </p>

        <form onSubmit={submit} method="post" className="mt-6 space-y-4">
          {mode === "signup" && (
            <div>
              <Label htmlFor="name">{t("First name")}</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="given-name" />
            </div>
          )}
          <div>
            <Label htmlFor="email">{t("Email")}</Label>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <Label htmlFor="password">{t("Password")}</Label>
              {mode === "login" && (
                <Link href="/forgot-password" className="text-xs font-semibold text-primary hover:underline">{t("Forgot password?")}</Link>
              )}
            </div>
            <Input
              id="password"
              type="password"
              required
              minLength={mode === "signup" ? 10 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
          </div>
          {mode === "signup" && (
            <label className="flex items-start gap-2 text-sm">
              <input
                id="agree"
                type="checkbox"
                required
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--color-accent)]"
              />
              <span className="text-muted">{t("I am 18 or older and I agree to the")}{" "}
                <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-2">{t("Terms")}</Link>{" "}{t("and")}{" "}
                <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-2">{t("Privacy Policy")}</Link>.
              </span>
            </label>
          )}
          {error && <Alert tone="danger">{t(error)}</Alert>}
          <Button type="submit" disabled={busy || (mode === "signup" && !agree)} className="w-full">
            {busy && <Spinner />} {mode === "login" ? t("Sign in") : t("Create account")}
          </Button>
        </form>

        <p className="mt-6 text-sm text-muted">
          {mode === "login" ? (
            <>{t("New here?")}{" "}<Link href="/signup" className="font-medium text-primary underline-offset-2 hover:underline">{t("Create an account")}</Link></>
          ) : (
            <>{t("Already registered?")}{" "}<Link href="/login" className="font-medium text-primary underline-offset-2 hover:underline">{t("Sign in")}</Link></>
          )}
        </p>
      </div>
    </div>
  );
}
