import { notFound } from "next/navigation";
import { PlotForm } from "@/components/FarmForms";
import { cultivarOptions, measurementStatusOptions, messagesFor, pageContext } from "@/lib/page";
import { getOwnedFarm, listCultivars } from "@/services/farm.service";

export default async function NewPlotPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const farm = await getOwnedFarm(user.id, id).catch(() => null);
  if (!farm) notFound();
  const cultivars = await listCultivars().catch(() => []);

  const labels = {
    name: dict.plots.name, cultivar: dict.common.cultivar, areaHa: dict.plots.areaHa,
    palmCount: dict.plots.palmCount,
    soilTexture: dict.plots.soilTexture, irrigationMethod: dict.plots.irrigationMethod,
    irrigationFrequency: dict.plots.irrigationFrequency,
    plantingDensity: dict.plots.plantingDensity, densityStatus: dict.plots.densityStatus,
    notes: dict.common.notes,
  };
  const methodOptions = Object.entries(dict.plots.methods).map(([value, label]) => ({ value, label }));

  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.plots.new}</h1>
        <p className="muted">{dict.farms.name}: {farm.name}</p>
        <PlotForm
          labels={labels}
          messages={messagesFor(dict, ["cultivar.invalid"])}
          endpoint={`/api/v1/farms/${id}/plots`}
          method="POST"
          redirectTo={`/${locale}/farms/${id}`}
          submitLabel={dict.common.create}
          cultivarOptions={cultivarOptions(cultivars, locale, dict)}
          methodOptions={methodOptions}
          statusOptions={measurementStatusOptions(dict)}
          noneLabel={dict.common.none}
        />
      </section>
    </main>
  );
}
