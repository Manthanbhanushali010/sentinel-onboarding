// ---------------------------------------------------------------------------
// SENTINEL Rules Engine
//
// Rules are defined as DATA, not code. In production this config would live
// in a versioned, effective-dated config service edited by Compliance — so
// a threshold change (sanctions list, country update, income threshold) does
// not require a code deployment. The engine itself is dumb; it just walks
// the rule set in priority order and returns which rules fired.
// ---------------------------------------------------------------------------

export type RiskTier = "LOW" | "MEDIUM" | "HIGH";

export interface ClientRecord {
  client_id?: string;
  branch: string;
  onboarding_date: string;
  client_name: string;
  client_type: "INDIVIDUAL" | "ENTITY" | "";
  country_of_tax_residence: string;
  annual_income: number | "";
  source_of_funds: string;
  pep_status: boolean;
  sanctions_screening_match: boolean;
  adverse_media_flag: boolean;
  risk_classification?: RiskTier | "";
  kyc_status?: "APPROVED" | "PENDING" | "REJECTED" | "ENHANCED_DUE_DILIGENCE" | "";
  id_verification_date?: string;
  relationship_manager: string;
  documentation_complete: boolean;
}

export interface TriggeredRule {
  id: string;
  tier: RiskTier;
  reason: string;
}

export interface ClassificationResult {
  tier: RiskTier;
  triggered: TriggeredRule[];
}

// Rule definitions — read these like a config file, not a program.
export const RULES_VERSION = "SENTINEL-rules v1.0 (effective 2024-01-01)";

const HIGH_RISK_COUNTRIES = ["Russia", "Belarus", "Venezuela"];
const MEDIUM_RISK_COUNTRIES = [
  "Brazil", "Turkey", "South Africa", "Mexico", "UAE", "China",
];
const ELEVATED_FUND_SOURCES = ["Inheritance", "Gift", "Other"];
const HIGH_INCOME_THRESHOLD = 500_000;

interface Rule {
  id: string;
  tier: RiskTier;
  describe: (c: ClientRecord) => string;
  test: (c: ClientRecord) => boolean;
}

const RULES: Rule[] = [
  // ---- HIGH ----
  {
    id: "H-PEP",
    tier: "HIGH",
    describe: () => "Client is a Politically Exposed Person",
    test: (c) => c.pep_status === true,
  },
  {
    id: "H-SANCTIONS",
    tier: "HIGH",
    describe: () => "Sanctions screening returned a match (HMT/OFSI)",
    test: (c) => c.sanctions_screening_match === true,
  },
  {
    id: "H-ADVERSE-MEDIA",
    tier: "HIGH",
    describe: () => "Adverse media screening flagged the client",
    test: (c) => c.adverse_media_flag === true,
  },
  {
    id: "H-JURISDICTION",
    tier: "HIGH",
    describe: (c) => `Tax residence in high-risk jurisdiction (${c.country_of_tax_residence})`,
    test: (c) => HIGH_RISK_COUNTRIES.includes(c.country_of_tax_residence),
  },
  // ---- MEDIUM ----
  {
    id: "M-ENTITY",
    tier: "MEDIUM",
    describe: () => "Client type is ENTITY",
    test: (c) => c.client_type === "ENTITY",
  },
  {
    id: "M-JURISDICTION",
    tier: "MEDIUM",
    describe: (c) => `Tax residence in elevated-risk jurisdiction (${c.country_of_tax_residence})`,
    test: (c) => MEDIUM_RISK_COUNTRIES.includes(c.country_of_tax_residence),
  },
  {
    id: "M-INCOME-SOURCE",
    tier: "MEDIUM",
    describe: (c) =>
      `Annual income > £${HIGH_INCOME_THRESHOLD.toLocaleString()} with source = ${c.source_of_funds}`,
    test: (c) =>
      typeof c.annual_income === "number" &&
      c.annual_income > HIGH_INCOME_THRESHOLD &&
      ELEVATED_FUND_SOURCES.includes(c.source_of_funds),
  },
];

export function classify(record: ClientRecord): ClassificationResult {
  const triggered: TriggeredRule[] = [];
  for (const rule of RULES) {
    if (rule.test(record)) {
      triggered.push({ id: rule.id, tier: rule.tier, reason: rule.describe(record) });
    }
  }
  const tier: RiskTier = triggered.some((t) => t.tier === "HIGH")
    ? "HIGH"
    : triggered.some((t) => t.tier === "MEDIUM")
    ? "MEDIUM"
    : "LOW";
  // If HIGH, only return HIGH triggers (MEDIUM ones are subsumed)
  const visible = tier === "HIGH" ? triggered.filter((t) => t.tier === "HIGH") : triggered;
  return { tier, triggered: visible };
}

// ---------------------------------------------------------------------------
// Data quality / audit checks — separate from risk classification.
// These produce audit findings (per the FCA "complete records" requirement).
// ---------------------------------------------------------------------------

export interface AuditFinding {
  code: string;
  severity: "material" | "finding" | "warning";
  message: string;
}

export function auditRecord(r: ClientRecord): AuditFinding[] {
  const findings: AuditFinding[] = [];

  // Material breach: recorded risk contradicts the rules engine
  if (r.risk_classification) {
    const { tier } = classify(r);
    if (tier !== r.risk_classification) {
      findings.push({
        code: "RISK_MISMATCH",
        severity: "material",
        message: `Recorded ${r.risk_classification}, rules engine computes ${tier}`,
      });
    }
  }

  // Attribution: every record must have an RM (FCA: attributable)
  if (!r.relationship_manager || r.relationship_manager.trim() === "") {
    findings.push({
      code: "NO_RM",
      severity: "finding",
      message: "No relationship manager recorded — record is not attributable",
    });
  }

  // KYC integrity
  if (r.kyc_status === "APPROVED" && !r.id_verification_date) {
    findings.push({
      code: "APPROVED_NO_ID",
      severity: "finding",
      message: "KYC APPROVED but no ID verification date on file",
    });
  }
  if (r.kyc_status === "APPROVED" && r.documentation_complete === false) {
    findings.push({
      code: "APPROVED_INCOMPLETE_DOCS",
      severity: "finding",
      message: "KYC APPROVED but documentation marked incomplete",
    });
  }

  return findings;
}
