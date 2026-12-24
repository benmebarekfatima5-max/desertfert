import { notFound } from "next/navigation";
import { FertilizerForm } from "@/components/KnowledgeForms";
import { labInitial, messagesFor, pageContext } from "@/lib/page";
import { getFertilizerForUser } from "@/services/knowledge.service";

export default async function EditFertilizerPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  if (user.role !== "ADMIN") notFound();
  const f = await getFertilizerForUser(user.role, id).catch(() => null);
  if (!f) notFound();
  const K = dict.knowledge;
  return (
    <main>
      <section className="card">
        <h1>{K.editFertilizer}</h1>
        <FertilizerForm
          labels={{ ...K, notes: dict.common.notes }}
          messages={messagesFor(dict, [
            "knowledge.compositionSumExceeds100", "knowledge.basisMismatch", "knowledge.sourceRequired",
          ])}
          initial={labInitial(f)}
          endpoint={`/api/v1/fertilizers/${id}`}
          method="PATCH"
          redirectTo={`/${locale}/fertilizers/${id}`}
          submitLabel={dict.common.save}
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
