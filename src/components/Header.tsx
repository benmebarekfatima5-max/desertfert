"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";

export function Header({
  locale,
  appName,
  labels,
  isAuthed,
}: {
  locale: Locale;
  appName: string;
  labels: { home: string; dashboard: string; farms?: string; cultivars?: string; knowledge?: string; login: string; register: string };
  isAuthed: boolean;
}) {
  const pathname = usePathname() ?? `/${locale}`;
  const other: Locale = locale === "ar" ? "en" : "ar";
  const otherPath = pathname.replace(/^\/(ar|en)(?=\/|$)/, `/${other}`);

  return (
    <header className="site-header">
      <div className="bar">
        <Link className="brand" href={`/${locale}`}>
          {appName}
        </Link>
        <nav aria-label="main">
          <Link href={`/${locale}`}>{labels.home}</Link>
          {isAuthed ? (
            <>
              <Link href={`/${locale}/dashboard`}>{labels.dashboard}</Link>
              {labels.farms ? <Link href={`/${locale}/farms`}>{labels.farms}</Link> : null}
              {labels.cultivars ? <Link href={`/${locale}/cultivars`}>{labels.cultivars}</Link> : null}
              {labels.knowledge ? <Link href={`/${locale}/knowledge`}>{labels.knowledge}</Link> : null}
            </>
          ) : (
            <>
              <Link href={`/${locale}/login`}>{labels.login}</Link>
              <Link href={`/${locale}/register`}>{labels.register}</Link>
            </>
          )}
          <Link href={otherPath} hrefLang={other}>
            {other === "ar" ? "العربية" : "English"}
          </Link>
        </nav>
      </div>
    </header>
  );
}
