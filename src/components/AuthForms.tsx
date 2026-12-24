"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary, Locale } from "@/lib/i18n";

type AuthDict = Dictionary["auth"];

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as
    | { error?: { messageKey?: string } }
    | null;
  return { ok: res.ok, messageKey: data?.error?.messageKey };
}

export function LoginForm({ dict, locale }: { dict: AuthDict; locale: Locale }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    try {
      const r = await postJson("/api/v1/auth/login", {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      if (!r.ok) {
        setError(r.messageKey === "auth.invalidCredentials" ? dict.invalidCredentials : dict.invalidInput);
        return;
      }
      router.push(`/${locale}/dashboard`);
      router.refresh();
    } catch {
      setError(dict.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {error ? (
        <div className="alert-error" role="alert">{error}</div>
      ) : null}
      <label className="field">
        <span>{dict.email}</span>
        <input name="email" type="email" dir="ltr" required autoComplete="email" />
      </label>
      <label className="field">
        <span>{dict.password}</span>
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <button className="btn" type="submit" disabled={busy}>{dict.submitLogin}</button>
    </form>
  );
}

export function RegisterForm({ dict, locale }: { dict: AuthDict; locale: Locale }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirmPassword") ?? "");
    if (password.length < 8) return setError(dict.passwordTooShort), setBusy(false);
    if (password !== confirm) return setError(dict.passwordMismatch), setBusy(false);
    try {
      const r = await postJson("/api/v1/auth/register", {
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        password,
        preferredLocale: locale,
        farmName: String(form.get("farmName") ?? "") || undefined,
        location: String(form.get("location") ?? "") || undefined,
      });
      if (!r.ok) {
        setError(r.messageKey === "auth.emailTaken" ? dict.emailTaken : dict.invalidInput);
        return;
      }
      router.push(`/${locale}/dashboard`);
      router.refresh();
    } catch {
      setError(dict.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {error ? (
        <div className="alert-error" role="alert">{error}</div>
      ) : null}
      <label className="field">
        <span>{dict.name}</span>
        <input name="name" required minLength={2} autoComplete="name" />
      </label>
      <label className="field">
        <span>{dict.email}</span>
        <input name="email" type="email" dir="ltr" required autoComplete="email" />
      </label>
      <label className="field">
        <span>{dict.password}</span>
        <input name="password" type="password" required autoComplete="new-password" />
      </label>
      <label className="field">
        <span>{dict.confirmPassword}</span>
        <input name="confirmPassword" type="password" required autoComplete="new-password" />
      </label>
      <label className="field">
        <span>{dict.farmName}</span>
        <input name="farmName" autoComplete="organization" />
      </label>
      <label className="field">
        <span>{dict.location}</span>
        <input name="location" />
      </label>
      <button className="btn" type="submit" disabled={busy}>{dict.submitRegister}</button>
    </form>
  );
}
