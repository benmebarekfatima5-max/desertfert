import { notFound } from "next/navigation";
import { CultivarForm } from "@/components/FarmForms";
import { VerifyCultivarButton } from "@/components/VerifyCultivar";
import { messagesFor, pageContext } from "@/lib/page";
import { getCultivar } from "@/services/farm.service";

export default async function EditCultivarPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  if (user.role !== "ADMIN") notFound();
  const cultivar = await getCultivar(id).catch(() => null);
  if (!cultivar) notFound();

  const labels = {
    scientificName: dict.cultivars.scientificName, nameAr: dict.cultivars.nameAr,
    nameEn: dict.cultivars.nameEn, localNames: dict.cultivars.localNames,
    description: dict.cultivars.description, origin: dict.cultivars.origin,
    sourceNote: dict.cultivars.sourceNote, notes: dict.common.notes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.cultivars.editTitle}</h1>
        <p>
          {dict.cultivars.verification}:{" "}
          <span className="badge">
            {dict.cultivars.statuses[cultivar.verificationStatus as keyof typeof dict.cultivars.statuses] ?? cultivar.verificationStatus}
          </span>
        </p>
        {cultivar.verificationStatus !== "VERIFIED" ? (
          <p>{dict.cultivars.unverifiedHint}</p>
        ) : null}
        <CultivarForm
          labels={labels}
          messages={messagesFor(dict, [])}
          values={{
            scientificName: cultivar.scientificName, nameAr: cultivar.nameAr,
            nameEn: cultivar.nameEn, localNames: cultivar.localNames,
            description: cultivar.description, origin: cultivar.origin,
            sourceNote: cultivar.sourceNote, notes: cultivar.notes,
          }}
          endpoint={`/api/v1/cultivars/${id}`}
          method="PATCH"
          redirectTo={`/${locale}/cultivars`}
          submitLabel={dict.common.save}
        />
        {cultivar.verificationStatus !== "VERIFIED" ? (
          <div style={{ marginBlockStart: "1rem" }}>
            <VerifyCultivarButton
              cultivarId={id}
              label={dict.cultivars.statuses.VERIFIED}
              errorLabel={dict.errors.generic}
            />
          </div>
        ) : null}
      </section>
    </main>
  );
}
