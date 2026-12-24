import { notFound } from "next/navigation";
import { SoilAnalysisForm } from "@/components/LabForms";
import { EC_METHODS } from "@/lib/validation";
import { EC_UNITS, labLabels, measurementStatusOptions, messagesFor, pageContext, SOIL_UNITS, WATER_UNITS } from "@/lib/page";
import { getOwnedPlot } from "@/services/lab.service";

export default async function NewSoilAnalysisPage({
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
        <h1>{dict.labs.newSoil}</h1>
        <p className="muted">{dict.plots.name}: {plot.name}</p>
        <SoilAnalysisForm
          labels={labLabels(dict)}
          messages={messagesFor(dict, [
            "labs.statusMismatch", "labs.eceDerivationNoteRequired",
            "labs.sarLabValueRequired", "labs.invalidDate",
          ])}
          endpoint={`/api/v1/plots/${id}/soil-analyses`}
          redirectTo={`/${locale}/plots/${id}/soil-analyses`}
          submitLabel={dict.common.create}
          statusOptions={measurementStatusOptions(dict)}
          ecMethodOptions={EC_METHODS.map((m) => ({ value: m, label: dict.labs.ecMethods[m] ?? m }))}
          ecUnitOptions={EC_UNITS}
          soilUnitOptions={SOIL_UNITS}
          waterUnitOptions={WATER_UNITS}
        />
      </section>
    </main>
  );
}
