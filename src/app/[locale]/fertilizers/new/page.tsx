import { notFound } from "next/navigation";
import { FertilizerForm } from "@/components/KnowledgeForms";
import { messagesFor, pageContext } from "@/lib/page";

export default async function NewFertilizerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  if (user.role !== "ADMIN") notFound();
  const K = dict.knowledge;
  const labels = { ...K, notes: dict.common.notes };
  return (
    <main>
      <section className="card">
        <h1>{K.newFertilizer}</h1>
        <p className="muted">{K.unknownHint}</p>
        <FertilizerForm
          labels={labels}
          messages={messagesFor(dict, [
            "knowledge.compositionSumExceeds100", "knowledge.basisMismatch",
            "knowledge.sourceRequired",
          ])}
          endpoint="/api/v1/fertilizers"
          method="POST"
          redirectTo={`/${locale}/fertilizers`}
          submitLabel={dict.common.create}
          categoryOptions={Object.entries(K.categories).map(([value, label]) => ({ value, label }))}
          physicalFormOptions={Object.entries(K.physicalForms).map(([value, label]) => ({ value, label }))}
          basisOptions={[
            { value: "MASS_PCT", label: K.basisMassPct },
            { value: "MASS_VOLUME", label: K.basisMassVolume },
            { value: "UNKNOWN", label: K.basisUnknown },
          ]}
        />
      </section>
    </main>
  );
}
