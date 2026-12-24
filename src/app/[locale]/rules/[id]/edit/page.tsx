import { notFound } from "next/navigation";
import { RuleForm } from "@/components/KnowledgeForms";
import { labInitial, messagesFor, pageContext } from "@/lib/page";
import { getRuleForUser, listReferencesForUser } from "@/services/knowledge.service";

export default async function EditRulePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  if (user.role !== "ADMIN") notFound();
  const r = await getRuleForUser(user.role, id).catch(() => null);
  if (!r) notFound();
  const K = dict.knowledge;
  const refs = await listReferencesForUser(user.role, {}).catch(() => []);

  return (
    <main>
      <section className="card">
        <h1>{K.editRule}</h1>
        <p className="muted">{K.provisionalHint}</p>
        <RuleForm
          labels={{ ...K, notes: dict.common.notes }}
          messages={messagesFor(dict, [
            "knowledge.invalidReference", "knowledge.ruleCodeTaken", "knowledge.invalidThresholds",
            "knowledge.ruleReferenceRequired", "knowledge.ruleReferenceUnverified",
          ])}
          initial={{
            ...labInitial(r),
            validFrom: r.validFrom ? r.validFrom.toISOString().slice(0, 10) : "",
            validTo: r.validTo ? r.validTo.toISOString().slice(0, 10) : "",
          }}
          selectedReferenceIds={r.ruleRefs.map((l) => l.referenceId)}
          endpoint={`/api/v1/rules/${id}`}
          method="PATCH"
          redirectTo={`/${locale}/rules/${id}`}
          submitLabel={dict.common.save}
          operatorOptions={["LT", "LTE", "GT", "GTE", "BETWEEN"].map((v) => ({ value: v, label: v }))}
          actionOptions={["FLAG", "INFO", "REQUIREMENT", "PRODUCT", "WARNING"].map((v) => ({ value: v, label: v }))}
          referenceOptions={refs.map((ref) => ({
            id: ref.id,
            label: `${ref.title || ref.citationText.slice(0, 70)} — ${K.refStatuses[ref.verificationStatus as keyof typeof K.refStatuses] ?? ref.verificationStatus}`,
          }))}
        />
      </section>
    </main>
  );
}
