import { notFound } from "next/navigation";
import { WaterAnalysisForm } from "@/components/LabForms";
import { EC_UNITS, labLabels, measurementStatusOptions, messagesFor, pageContext, SOIL_UNITS, WATER_UNITS } from "@/lib/page";
import { getOwnedPlot } from "@/services/lab.service";

export default async function NewWaterAnalysisPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();

  return (
    <main>
      <section className="card">
        <h1>{dict.labs.newWater}</h1>
        <p className="muted">{dict.plots.name}: {plot.name}</p>
        <WaterAnalysisForm
          labels={labLabels(dict)}
          messages={messagesFor(dict, [
            "labs.statusMismatch", "labs.sarLabValueRequired", "labs.invalidDate",
          ])}
          endpoint={`/api/v1/plots/${id}/water-analyses`}
          redirectTo={`/${locale}/plots/${id}/water-analyses`}
          submitLabel={dict.common.create}
          statusOptions={measurementStatusOptions(dict)}
          ecMethodOptions={[]}
          ecUnitOptions={EC_UNITS}
          soilUnitOptions={SOIL_UNITS}
          waterUnitOptions={WATER_UNITS}
        />
      </section>
    </main>
  );
}
