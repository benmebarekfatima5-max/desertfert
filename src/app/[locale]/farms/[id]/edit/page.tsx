import { notFound } from "next/navigation";
import { FarmForm } from "@/components/FarmForms";
import { messagesFor, pageContext } from "@/lib/page";
import { getOwnedFarm } from "@/services/farm.service";

export default async function EditFarmPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const { id } = await params;
  const farm = await getOwnedFarm(user.id, id).catch(() => null);
  if (!farm) notFound();

  const labels = {
    name: dict.farms.name, description: dict.farms.description,
    location: dict.farms.location, wilaya: dict.farms.wilaya, commune: dict.farms.commune,
    geoLat: dict.farms.geoLat, geoLong: dict.farms.geoLong,
    sizeHa: dict.common.areaHa, notes: dict.common.notes,
  };
  return (
    <main>
      <section className="card auth-wrap">
        <h1>{dict.farms.editTitle}</h1>
        <FarmForm
          labels={labels}
          messages={messagesFor(dict, [])}
          values={farm}
          endpoint={`/api/v1/farms/${id}`}
          method="PATCH"
          redirectTo={`/${locale}/farms/${id}`}
          submitLabel={dict.common.save}
        />
      </section>
    </main>
  );
}
