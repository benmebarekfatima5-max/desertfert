import { notFound } from "next/navigation";
import { SoilAnalysisForm } from "@/components/LabForms";
import { EC_METHODS } from "@/lib/validation";
import { EC_UNITS, labInitial, labLabels, measurementStatusOptions, messagesFor, pageContext, SOIL_UNITS, WATER_UNITS } from "@/lib/page";
import { getSoilAnalysis } from "@/services/lab.service";

export default async function CorrectSoilAnalysisPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; analysisId: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id, analysisId } = await params;
  const rec = await getSoilAnalysis(user.id, analysisId).catch(() => null);
  if (!rec || rec.plotId !== id) notFound();

  return (
    <main>
      <section className="card">
        <h1>{dict.labs.correctSoil}</h1>
        <SoilAnalysisForm
          labels={labLabels(dict)}
          messages={messagesFor(dict, [
            "labs.statusMismatch", "labs.eceDerivationNoteRequired",
            "labs.sarLabValueRequired", "labs.invalidDate",
          ])}
          initial={labInitial(rec)}
          endpoint={`/api/v1/soil-analyses/${analysisId}/correct`}
          redirectTo={`/${locale}/plots/${id}/soil-analyses`}
          submitLabel={dict.common.save}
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
