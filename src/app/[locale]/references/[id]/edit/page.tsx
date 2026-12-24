import { notFound } from "next/navigation";
import { ReferenceForm } from "@/components/KnowledgeForms";
import { labInitial, messagesFor, pageContext } from "@/lib/page";
import { getReferenceForUser } from "@/services/knowledge.service";

export default async function EditReferencePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  if (user.role !== "ADMIN") notFound();
  const r = await getReferenceForUser(user.role, id).catch(() => null);
  if (!r) notFound();
  const K = dict.knowledge;
  return (
    <main>
      <section className="card">
        <h1>{K.editReference}</h1>
        <ReferenceForm
          labels={{ ...K, notes: dict.common.notes }}
          messages={messagesFor(dict, [])}
          initial={labInitial(r)}
          endpoint={`/api/v1/references/${id}`}
          method="PATCH"
          redirectTo={`/${locale}/references/${id}`}
          submitLabel={dict.common.save}
          sourceTypeOptions={Object.entries(K.sourceTypes).map(([value, label]) => ({ value, label }))}
        />
      </section>
    </main>
  );
}
