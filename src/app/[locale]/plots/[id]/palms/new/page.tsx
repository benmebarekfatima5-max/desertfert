import { notFound } from "next/navigation";
import { PalmForm } from "@/components/FarmForms";
import { cultivarOptions, measurementStatusOptions, messagesFor, pageContext } from "@/lib/page";
import { getOwnedPlot, listCultivars, listPalmGroups } from "@/services/farm.service";

export default async function NewPalmPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const [cultivars, groups] = await Promise.all([
    listCultivars().catch(() => []),
    listPalmGroups(user.id, id).catch(() => []),
  ]);

  const labels = {
    label: dict.palms.label, cultivar: dict.common.cultivar, group: dict.palms.group,
    ageYears: dict.palmStatuses.ageYears, ageStatus: dict.palmStatuses.ageStatus,
    plantingDate: dict.palmStatuses.plantingDate, healthStatus: dict.palmStatuses.healthStatus,
    productionStatus: dict.palmStatuses.productionStatus, healthNotes: dict.palmStatuses.healthNotes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.palms.new}</h1>
        <p className="muted">{dict.plots.name}: {plot.name}</p>
        <PalmForm
          labels={labels}
          messages={messagesFor(dict, ["cultivar.invalid", "palms.invalidGroup"])}
          endpoint={`/api/v1/plots/${id}/palms`}
          method="POST"
          redirectTo={`/${locale}/plots/${id}`}
          submitLabel={dict.common.create}
          cultivarOptions={cultivarOptions(cultivars, locale, dict)}
          groupOptions={groups.map((g) => ({ id: g.id, label: g.label }))}
          statusOptions={measurementStatusOptions(dict)}
          healthOptions={Object.entries(dict.palmStatuses.health).map(([value, label]) => ({ value, label }))}
          productionOptions={Object.entries(dict.palmStatuses.production).map(([value, label]) => ({ value, label }))}
          noneLabel={dict.common.none}
        />
      </section>
    </main>
  );
}
