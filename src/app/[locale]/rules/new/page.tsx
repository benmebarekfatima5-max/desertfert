import { notFound } from "next/navigation";
import { RuleForm } from "@/components/KnowledgeForms";
import { messagesFor, pageContext } from "@/lib/page";
import { listReferencesForUser } from "@/services/knowledge.service";

export default async function NewRulePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  if (user.role !== "ADMIN") notFound();
  const K = dict.knowledge;
  const refs = await listReferencesForUser(user.role, {}).catch(() => []);

  return (
    <main>
      <section className="card">
        <h1>{K.newRule}</h1>
        <p className="muted">{K.provisionalHint}</p>
        <RuleForm
          labels={{ ...K, notes: dict.common.notes }}
          messages={messagesFor(dict, [
            "knowledge.invalidReference", "knowledge.ruleCodeTaken", "knowledge.invalidThresholds",
            "knowledge.ruleReferenceRequired", "knowledge.ruleReferenceUnverified",
          ])}
          endpoint="/api/v1/rules"
          method="POST"
          redirectTo={`/${locale}/rules`}
          submitLabel={dict.common.create}
          operatorOptions={["LT", "LTE", "GT", "GTE", "BETWEEN"].map((v) => ({ value: v, label: v }))}
          actionOptions={["FLAG", "INFO", "REQUIREMENT", "PRODUCT", "WARNING"].map((v) => ({ value: v, label: v }))}
          referenceOptions={refs.map((r) => ({
            id: r.id,
            label: `${r.title || r.citationText.slice(0, 70)} — ${K.refStatuses[r.verificationStatus as keyof typeof K.refStatuses] ?? r.verificationStatus}`,
          }))}
        />
      </section>
    </main>
  );
}
