import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { getDictionary, isLocale, t, type Dictionary, type Locale } from "./i18n";
import { MEASUREMENT_STATUSES } from "./validation";

export async function pageContext(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/login`);
  return { locale, dict, user };
}

export function messagesFor(dict: Dictionary, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) out[k] = t(dict, k);
  out["errors.generic"] = t(dict, "errors.generic");
  out["errors.notFound"] = t(dict, "errors.notFound");
  out["errors.forbidden"] = t(dict, "errors.forbidden");
  out["errors.invalidInput"] = t(dict, "errors.invalidInput");
  out["auth.network"] = t(dict, "auth.network");
  out["common.loading"] = t(dict, "common.loading");
  return out;
}

type CultivarLike = {
  id: string;
  nameAr: string | null;
  nameEn: string | null;
  localNames: string | null;
  scientificName: string;
  verificationStatus: string;
};

export function cultivarOptions(list: CultivarLike[], locale: Locale, dict: Dictionary) {
  return list.map((c) => {
    const base =
      (locale === "ar" ? c.nameAr || c.nameEn : c.nameEn || c.nameAr) ||
      c.localNames ||
      c.scientificName;
    const statusLabel = t(dict, `cultivars.statuses.${c.verificationStatus}`);
    return { id: c.id, label: `${base} — ${c.scientificName} (${statusLabel})` };
  });
}

export function statusLabel(dict: Dictionary, code: string): string {
  return t(dict, `palmStatuses.${code}`);
}

/** CSS badge class by verification status: approved = green, provisional = amber, rejected/superseded = red. */
export function badgeClass(status: string): string {
  if (["VERIFIED", "VERIFIED_PUBLISHED", "LOCALLY_VALIDATED", "EXPERT_RULE"].includes(status)) {
    return "badge-ok";
  }
  if (status === "PROVISIONAL") return "badge-warn";
  if (status === "REJECTED" || status === "SUPERSEDED") return "badge-missing";
  return "";
}

export function measurementStatusOptions(dict: Dictionary) {
  return MEASUREMENT_STATUSES.map((s) => ({
    value: s,
    label: t(dict, `palmStatuses.${s}`),
  }));
}

export function fmtDate(d: Date | null | undefined, locale: Locale): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-DZ-u-nu-latn" : "en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  }).format(d);
}

export const EC_UNITS = ["dS/m", "mS/cm"];
export const SOIL_UNITS = ["mg/kg", "ppm", "mg/L", "meq/L", "mmol/L", "mmolc/L", "%", "meq/100g"];
export const WATER_UNITS = ["mg/L", "meq/L", "mmol/L", "mmolc/L"];

export function labLabels(dict: Dictionary): Record<string, string> {
  const l = dict.labs;
  return {
    sampledAt: l.sampledAt, labName: l.labName, reportRef: l.reportRef, notes: dict.common.notes,
    ec: l.ec, ecMethod: l.ecMethod, extractionRatio: l.extractionRatio,
    ecNotInterchangeable: l.ecNotInterchangeable,
    ecE: l.ecE, ecESource: l.ecESource, ecESourceMeasured: l.ecESources.MEASURED,
    ecESourceDerived: l.ecESources.DERIVED_FROM_EC, ecEDerivationNote: l.ecEDerivationNote,
    ph: l.ph, phMethod: l.phMethod, organicMatter: l.organicMatter, textureClass: l.textureClass, textureNote: dict.common.notes,
    availableN: l.availableN, nitrogenMethod: l.nitrogenMethod,
    availableP: l.availableP, phosphorusMethod: l.phosphorusMethod,
    availableK: l.availableK, potassiumMethod: l.potassiumMethod,
    calcium: l.calcium, magnesium: l.magnesium, sodium: l.sodium, chloride: l.chloride,
    bicarbonate: l.bicarbonate, sulfate: l.sulfate,
    sar: l.sar, sarSource: l.sarSource, sarAuto: l.sarSources.NONE,
    sarLab: l.sarSources.LAB, sarComputed: l.sarSources.COMPUTED,
    ecW: l.ecW, samplingDepth: l.samplingDepth,
    unit: l.unit, status: l.status,
  };
}

/** Strip relations; convert Dates to ISO strings for form prefill. */
export function labInitial(rec: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (v instanceof Date) out[k] = v.toISOString();
    else if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}

export function fmtNum(n: number | null | undefined, locale: Locale): string {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat(locale === "ar" ? "ar-DZ-u-nu-latn" : "en-GB").format(n);
}
