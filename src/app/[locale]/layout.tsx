import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { getCurrentUser } from "@/lib/auth";
import { dirFor, getDictionary, isLocale } from "@/lib/i18n";
import "../globals.css";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const user = await getCurrentUser().catch(() => null);

  return (
    <html lang={locale} dir={dirFor(locale)}>
      <body>
        <Header
          locale={locale}
          appName={dict.appName}
          labels={dict.nav}
          isAuthed={Boolean(user)}
        />
        {children}
      </body>
    </html>
  );
}
