import { notFound } from "next/navigation";
import { DeleteButton, PalmGroupForm } from "@/components/FarmForms";
import { cultivarOptions, measurementStatusOptions, messagesFor, pageContext } from "@/lib/page";
import { prisma } from "@/lib/db";
import { getOwnedPlot, listCultivars } from "@/services/farm.service";

export default async function EditPalmGroupPage({
  params,
}: {
  params: Promise<{ locale: string; id: string; groupId: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id, groupId } = await params;
  const plot = await getOwnedPlot(user.id, id).catch(() => null);
  if (!plot) notFound();
  const group = await prisma.palmGroup
    .findFirst({ where: { id: groupId, plotId: id } })
    .catch(() => null);
  if (!group) notFound();
  const cultivars = await listCultivars().catch(() => []);

  const labels = {
    label: dict.palmGroups.label, cultivar: dict.common.cultivar, count: dict.palmGroups.count,
    ageYears: dict.palmStatuses.ageYears, ageStatus: dict.palmStatuses.ageStatus,
    plantingDate: dict.palmStatuses.plantingDate, notes: dict.common.notes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.palmGroups.editTitle}</h1>
        <PalmGroupForm
          labels={labels}
          messages={messagesFor(dict, ["cultivar.invalid"])}
          values={{
            label: group.label, cultivarId: group.cultivarId, count: group.count,
            ageYears: group.ageYears, ageStatus: group.ageStatus,
            plantingDate: group.plantingDate ? group.plantingDate.toISOString().slice(0, 10) : null,
            notes: group.notes,
          }}
          endpoint={`/api/v1/palm-groups/${groupId}`}
          method="PATCH"
          redirectTo={`/${locale}/plots/${id}`}
          submitLabel={dict.common.save}
          cultivarOptions={cultivarOptions(cultivars, locale, dict)}
          statusOptions={measurementStatusOptions(dict)}
          noneLabel={dict.common.none}
        />
        <div style={{ marginBlockStart: "1rem" }}>
          <DeleteButton
            endpoint={`/api/v1/palm-groups/${groupId}`}
            redirectTo={`/${locale}/plots/${id}`}
            confirmLabel={dict.common.confirmDelete}
            deleteLabel={dict.common.delete}
            messages={messagesFor(dict, ["palmGroups.hasPalms"])}
          />
        </div>
      </section>
    </main>
  );
}
