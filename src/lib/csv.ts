import Papa from "papaparse";
import type { ClientRecord, RiskTier } from "./rules";

// Normalise messy CSV booleans/numbers/dates as we load.
const toBool = (v: unknown): boolean =>
  String(v ?? "").trim().toUpperCase() === "TRUE";

const toNum = (v: unknown): number | "" => {
  const s = String(v ?? "").trim();
  if (s === "") return "";
  const n = Number(s);
  return Number.isFinite(n) ? n : "";
};

export async function loadOnboardingCsv(url: string): Promise<ClientRecord[]> {
  const res = await fetch(url);
  const text = await res.text();
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });

  return parsed.data.map((row): ClientRecord => ({
    client_id: row.client_id?.trim() || "",
    branch: row.branch?.trim() || "",
    onboarding_date: row.onboarding_date?.trim() || "",
    client_name: row.client_name?.trim() || "",
    client_type: (row.client_type?.trim() as "INDIVIDUAL" | "ENTITY") || "",
    country_of_tax_residence: row.country_of_tax_residence?.trim() || "",
    annual_income: toNum(row.annual_income),
    source_of_funds: row.source_of_funds?.trim() || "",
    pep_status: toBool(row.pep_status),
    sanctions_screening_match: toBool(row.sanctions_screening_match),
    adverse_media_flag: toBool(row.adverse_media_flag),
    risk_classification: (row.risk_classification?.trim() as RiskTier) || "",
    kyc_status: (row.kyc_status?.trim() as ClientRecord["kyc_status"]) || "",
    id_verification_date: row.id_verification_date?.trim() || "",
    relationship_manager: row.relationship_manager?.trim() || "",
    documentation_complete: toBool(row.documentation_complete),
  }));
}
