import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, isLocale } from "@/lib/i18n";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  return (
    <main>
      <section className="card">
        <h1>{dict.home.title}</h1>
        <p>{dict.home.body}</p>
        <Link className="btn" href={`/${locale}/register`}>
          {dict.home.cta}
        </Link>
      </section>
      <p>{dict.tagline}</p>
    </main>
  );
}
