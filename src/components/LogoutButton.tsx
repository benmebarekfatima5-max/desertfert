"use client";

import { useRouter } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export function LogoutButton({ locale, label }: { locale: Locale; label: string }) {
  const router = useRouter();
  return (
    <button
      className="btn secondary"
      type="button"
      onClick={async () => {
        await fetch("/api/v1/auth/logout", { method: "POST" }).catch(() => undefined);
        router.push(`/${locale}/login`);
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
