import { notFound } from "next/navigation";
import { PalmGroupForm } from "@/components/FarmForms";
import { cultivarOptions, measurementStatusOptions, messagesFor, pageContext } from "@/lib/page";
import { getOwnedPlot, listCultivars } from "@/services/farm.service";

export default async function NewPalmGroupPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const cultivars = await listCultivars().catch(() => []);

  const labels = {
    label: dict.palmGroups.label, cultivar: dict.common.cultivar, count: dict.palmGroups.count,
    ageYears: dict.palmStatuses.ageYears, ageStatus: dict.palmStatuses.ageStatus,
    plantingDate: dict.palmStatuses.plantingDate, notes: dict.common.notes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.palmGroups.new}</h1>
        <p className="muted">{dict.plots.name}: {plot.name}</p>
        <PalmGroupForm
          labels={labels}
          messages={messagesFor(dict, ["cultivar.invalid"])}
          endpoint={`/api/v1/plots/${id}/palm-groups`}
          method="POST"
          redirectTo={`/${locale}/plots/${id}`}
          submitLabel={dict.common.create}
          cultivarOptions={cultivarOptions(cultivars, locale, dict)}
          statusOptions={measurementStatusOptions(dict)}
          noneLabel={dict.common.none}
        />
      </section>
    </main>
  );
}
