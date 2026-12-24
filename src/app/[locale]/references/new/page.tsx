import { notFound } from "next/navigation";
import { ReferenceForm } from "@/components/KnowledgeForms";
import { messagesFor, pageContext } from "@/lib/page";

export default async function NewReferencePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  if (user.role !== "ADMIN") notFound();
  const K = dict.knowledge;
  return (
    <main>
      <section className="card">
        <h1>{K.newReference}</h1>
        <ReferenceForm
          labels={{ ...K, notes: dict.common.notes }}
          messages={messagesFor(dict, [])}
          endpoint="/api/v1/references"
          method="POST"
          redirectTo={`/${locale}/references`}
          submitLabel={dict.common.create}
          sourceTypeOptions={Object.entries(K.sourceTypes).map(([value, label]) => ({ value, label }))}
        />
      </section>
    </main>
  );
}
