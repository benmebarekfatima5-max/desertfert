import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dirFor, getDictionary } from "@/lib/i18n";

// Page-level tests for the Phase 3d UI: Arabic RTL dictionary + English
// dictionary rendering, verification badges, empty states, admin-only pages.
// Services and auth are mocked so these tests stay fast and never touch the DB.

const mocks = vi.hoisted(() => ({
  currentUser: { id: "u1", name: "Test User", email: "t@test.local", role: "FARMER" } as {
    id: string;
    name: string;
    email: string;
    role: string;
  },
  services: {
    listFertilizersForUser: vi.fn(),
    getFertilizerForUser: vi.fn(),
    listReferencesForUser: vi.fn(),
    getReferenceForUser: vi.fn(),
    listRulesForUser: vi.fn(),
    getRuleForUser: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/en",
}));

vi.mock("next/link", () => ({
  default: (props: { href: string; children?: unknown }) =>
    createElement("a", { href: props.href }, props.children as never),
}));

vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => mocks.currentUser }));
vi.mock("@/services/knowledge.service", () => mocks.services);

import KnowledgeHubPage from "./knowledge/page";
import FertilizersPage from "./fertilizers/page";
import FertilizerDetailsPage from "./fertilizers/[id]/page";
import NewFertilizerPage from "./fertilizers/new/page";
import ReferencesPage from "./references/page";
import RulesPage from "./rules/page";
import RuleDetailsPage from "./rules/[id]/page";

const ar = getDictionary("ar");
const en = getDictionary("en");

function flatten(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return v && typeof v === "object" ? flatten(v as Record<string, unknown>, key) : [key];
  });
}

const fert = {
  id: "f1", commercialName: "Fixture Product", manufacturer: null, category: "OTHER", formulation: null,
  physicalForm: "SOLID", percentageBasis: "UNKNOWN",
  nPct: null, p2o5Pct: null, k2oPct: null, caPct: null, mgPct: null, sPct: null,
  nGPerL: null, p2o5GPerL: null, k2oGPerL: null, densityValue: null, densityUnit: null,
  micronutrientsNote: null, nutrientForms: null, compositionNote: null, solubility: null,
  applicationMethod: null, sourceDocument: "label reference (test fixture)", notes: null,
  verificationStatus: "VERIFIED", isActive: true,
};

const ref = {
  id: "r1", title: "Fixture Reference", citationText: "Fixture citation (test only)",
  authors: null, year: 2020, publisherOrJournal: null, doiOrUrl: null,
  sourceType: "INSTITUTION", language: null, cropRelevance: null, geoRelevance: null,
  topics: null, applicabilityNote: null, limitationsNote: null, notes: null,
  verificationStatus: "VERIFIED_PUBLISHED", isActive: true,
};

const rule = {
  id: "rule1", code: "TEST_RULE", titleAr: "قاعدة اختبار", titleEn: "Test Rule",
  description: null, nutrient: null, growthStage: null, parameter: "EC_E", operator: "GT",
  thresholdMin: 4, thresholdMax: null, unit: "dS/m", actionType: "FLAG",
  conditionsNote: null, limitationsNote: null, validFrom: null, validTo: null,
  verificationStatus: "VERIFIED_PUBLISHED", ruleVersion: 2, isActive: true,
  ruleRefs: [{ id: "rr1", referenceId: "r1", reference: ref }],
};

async function render(node: Promise<ReactElement>): Promise<string> {
  return renderToStaticMarkup(await node);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.currentUser = { id: "u1", name: "Test User", email: "t@test.local", role: "FARMER" };
  mocks.services.listFertilizersForUser.mockResolvedValue([]);
  mocks.services.listReferencesForUser.mockResolvedValue([]);
  mocks.services.listRulesForUser.mockResolvedValue([]);
});

describe("locale dictionaries", () => {
  it("Arabic and English have the same keys; Arabic is RTL", () => {
    expect(flatten(ar as unknown as Record<string, unknown>)).toEqual(
      flatten(en as unknown as Record<string, unknown>),
    );
    expect(dirFor("ar")).toBe("rtl");
    expect(dirFor("en")).toBe("ltr");
  });
});

describe("knowledge pages ar/en", () => {
  it("fertilizer list renders the Arabic empty state when no verified product exists", async () => {
    const html = await render(
      FertilizersPage({ params: Promise.resolve({ locale: "ar" }), searchParams: Promise.resolve({}) }),
    );
    expect(html).toContain(ar.knowledge.fertilizersTitle);
    expect(html).toContain(ar.knowledge.emptyFertilizers);
    expect(html).toContain("dir=\"ltr\"");
  });

  it("fertilizer list renders product name, locale link and VERIFIED badge in English", async () => {
    mocks.currentUser = { id: "a1", name: "Admin", email: "a@test.local", role: "ADMIN" };
    mocks.services.listFertilizersForUser.mockResolvedValue([fert]);
    const html = await render(
      FertilizersPage({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) }),
    );
    expect(html).toContain("Fixture Product");
    expect(html).toContain('href="/en/fertilizers/f1"');
    expect(html).toContain(en.knowledge.fertStatuses.VERIFIED);
    expect(html).toContain("badge badge-ok");
    expect(html).toContain(en.knowledge.newFertilizer);
  });

  it("rule list uses distinct badge classes for approved, provisional and rejected", async () => {
    mocks.services.listRulesForUser.mockResolvedValue([
      { ...rule, id: "a", code: "R_OK", verificationStatus: "VERIFIED_PUBLISHED" },
      { ...rule, id: "b", code: "R_PROV", verificationStatus: "PROVISIONAL" },
      { ...rule, id: "c", code: "R_REJ", verificationStatus: "REJECTED" },
    ]);
    const html = await render(
      RulesPage({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) }),
    );
    expect(html).toContain("badge badge-ok");
    expect(html).toContain("badge badge-warn");
    expect(html).toContain("badge badge-missing");
    expect(html).toContain(en.knowledge.ruleStatuses.REJECTED);
    expect(html).not.toContain("/en/rules/new");
  });

  it("reference list renders English and Arabic empty states", async () => {
    const enHtml = await render(
      ReferencesPage({ params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) }),
    );
    expect(enHtml).toContain(en.knowledge.emptyReferences);
    const arHtml = await render(
      ReferencesPage({ params: Promise.resolve({ locale: "ar" }), searchParams: Promise.resolve({}) }),
    );
    expect(arHtml).toContain(ar.knowledge.emptyReferences);
  });

  it("rule details shows version, reference link and admin verification actions", async () => {
    mocks.currentUser = { id: "a1", name: "Admin", email: "a@test.local", role: "ADMIN" };
    mocks.services.getRuleForUser.mockResolvedValue(rule);
    const html = await render(
      RuleDetailsPage({ params: Promise.resolve({ locale: "en", id: "rule1" }) }),
    );
    expect(html).toContain(en.knowledge.ruleVersion);
    expect(html).toContain(en.knowledge.ruleStatuses.VERIFIED_PUBLISHED);
    expect(html).toContain("Fixture Reference");
    expect(html).toContain('href="/en/references/r1"');
    expect(html).toContain(en.knowledge.verify);

    const arHtml = await render(
      RuleDetailsPage({ params: Promise.resolve({ locale: "ar", id: "rule1" }) }),
    );
    expect(arHtml).toContain(ar.knowledge.ruleVersion);
    expect(arHtml).toContain(ar.knowledge.verify);
    expect(arHtml).toContain('href="/ar/references/r1"');
  });

  it("fertilizer details shows source document and verify action for admins only", async () => {
    mocks.services.getFertilizerForUser.mockResolvedValue(fert);
    const farmerHtml = await render(
      FertilizerDetailsPage({ params: Promise.resolve({ locale: "en", id: "f1" }) }),
    );
    expect(farmerHtml).toContain("label reference (test fixture)");
    expect(farmerHtml).not.toContain(en.knowledge.verify);

    mocks.currentUser = { id: "a1", name: "Admin", email: "a@test.local", role: "ADMIN" };
    mocks.services.getFertilizerForUser.mockResolvedValue({
      ...fert, verificationStatus: "UNVERIFIED", verifiedById: null,
    });
    const adminHtml = await render(
      FertilizerDetailsPage({ params: Promise.resolve({ locale: "en", id: "f1" }) }),
    );
    expect(adminHtml).toContain(en.knowledge.verify);
    expect(adminHtml).toContain(en.knowledge.reject);
    expect(adminHtml).toContain(en.knowledge.fertStatuses.UNVERIFIED);
  });

  it("non-admins cannot open admin create pages", async () => {
    await expect(
      NewFertilizerPage({ params: Promise.resolve({ locale: "en" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("knowledge hub links to the three registries in both locales", async () => {
    const enHtml = await render(
      KnowledgeHubPage({ params: Promise.resolve({ locale: "en" }) }),
    );
    for (const path of ["/en/fertilizers", "/en/references", "/en/rules"]) {
      expect(enHtml).toContain(`href="${path}"`);
    }
    expect(enHtml).toContain(en.knowledge.adminOnlyNote);

    const arHtml = await render(
      KnowledgeHubPage({ params: Promise.resolve({ locale: "ar" }) }),
    );
    for (const path of ["/ar/fertilizers", "/ar/references", "/ar/rules"]) {
      expect(arHtml).toContain(`href="${path}"`);
    }
    expect(arHtml).toContain(ar.knowledge.knowledge);
  });
});
