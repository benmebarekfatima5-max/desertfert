import Link from "next/link";
import { notFound } from "next/navigation";
import { CultivarForm } from "@/components/FarmForms";
import { messagesFor, pageContext } from "@/lib/page";

export default async function NewCultivarPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  if (user.role !== "ADMIN") notFound();

  const labels = {
    scientificName: dict.cultivars.scientificName, nameAr: dict.cultivars.nameAr,
    nameEn: dict.cultivars.nameEn, localNames: dict.cultivars.localNames,
    description: dict.cultivars.description, origin: dict.cultivars.origin,
    sourceNote: dict.cultivars.sourceNote, notes: dict.common.notes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.cultivars.new}</h1>
        <p className="muted">{dict.cultivars.unverifiedHint}</p>
        <CultivarForm
          labels={labels}
          messages={messagesFor(dict, [])}
          endpoint="/api/v1/cultivars"
          method="POST"
          redirectTo={`/${locale}/cultivars`}
          submitLabel={dict.common.create}
        />
        <p>
          <Link href={`/${locale}/cultivars`}>{dict.common.back}</Link>
        </p>
      </section>
    </main>
  );
}
