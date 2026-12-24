import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { fmtNum, pageContext } from "@/lib/page";
import { getDashboardStats } from "@/services/farm.service";

export default async function DashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale, dict, user } = await pageContext(params);
  const stats = await getDashboardStats(user.id).catch(() => ({
    farms: 0, plots: 0, individualPalms: 0, groupPalms: 0, groupsWithUnknownCount: 0,
  }));

  return (
    <main>
      <section className="card">
        <h1>
          {dict.dashboard.title} — {dict.dashboard.welcome}{" "}
          <span dir="auto">{user.name}</span>
        </h1>
        <p dir="ltr" style={{ textAlign: "start" }}>{user.email}</p>
        <div className="stats">
          <div className="stat">
            <span className="num">{fmtNum(stats.farms, locale)}</span>
            {dict.dashboard.farms}
          </div>
          <div className="stat">
            <span className="num">{fmtNum(stats.plots, locale)}</span>
            {dict.dashboard.plots}
          </div>
          <div className="stat">
            <span className="num">{fmtNum(stats.individualPalms, locale)}</span>
            {dict.dashboard.individualPalms}
          </div>
          <div className="stat">
            <span className="num">{fmtNum(stats.groupPalms, locale)}</span>
            {dict.dashboard.groupPalms}
            {stats.groupsWithUnknownCount > 0 ? (
              <small className="muted"> ({dict.dashboard.groupPalmsUnknownNote})</small>
            ) : null}
          </div>
        </div>
        <p>{dict.dashboard.nextStep}</p>
        <p>
          <Link href={`/${locale}/farms`}>{dict.nav.farms}</Link>
          {" · "}
          <Link href={`/${locale}/cultivars`}>{dict.nav.cultivars}</Link>
        </p>
        <LogoutButton locale={locale} label={dict.nav.logout} />
      </section>
    </main>
  );
}
