import { notFound } from "next/navigation";
import { PlotForm } from "@/components/FarmForms";
import { cultivarOptions, measurementStatusOptions, messagesFor, pageContext } from "@/lib/page";
import { getOwnedPlot, listCultivars } from "@/services/farm.service";

export default async function EditPlotPage({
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
        <h1>{dict.plots.editTitle}</h1>
        <PlotForm
          labels={labels}
          messages={messagesFor(dict, ["cultivar.invalid"])}
          values={{
            name: plot.name, cultivarId: plot.cultivarId, areaHa: plot.areaHa,
            palmCount: plot.palmCount,
            soilTextureClass: plot.soilTextureClass, irrigationMethod: plot.irrigationMethod,
            irrigationFrequencyPerWeek: plot.irrigationFrequencyPerWeek,
            plantingDensityPerHa: plot.plantingDensityPerHa,
            plantingDensityStatus: plot.plantingDensityStatus, notes: plot.notes,
          }}
          endpoint={`/api/v1/plots/${id}`}
          method="PATCH"
          redirectTo={`/${locale}/plots/${id}`}
          submitLabel={dict.common.save}
          cultivarOptions={cultivarOptions(cultivars, locale, dict)}
          methodOptions={methodOptions}
          statusOptions={measurementStatusOptions(dict)}
          noneLabel={dict.common.none}
        />
      </section>
    </main>
  );
}
