import { useMemo } from "react";
import { auditRecord, classify, type ClientRecord } from "../lib/rules";
import { RiskBadge } from "./RiskBadge";

interface Props { records: ClientRecord[]; }

interface Item {
  r: ClientRecord;
  priority: number;
  reason: string;
  action: string;
  severity: "material" | "finding";
  computed: ReturnType<typeof classify>["tier"];
}

export function Remediation({ records }: Props) {
  const queue = useMemo<Item[]>(() => {
    const items: Item[] = [];
    for (const r of records) {
      const findings = auditRecord(r);
      const { tier: computed } = classify(r);
      for (const f of findings) {
        let priority = 99, action = "Review with compliance officer.";
        if (f.code === "RISK_MISMATCH") {
          priority = 1;
          action = `Re-classify ${r.client_id} as ${computed}. ${
            computed === "HIGH"
              ? "Initiate Enhanced Due Diligence and escalate to senior compliance."
              : "Update CRM and notify Head of Compliance."
          }`;
        } else if (f.code === "NO_RM") {
          priority = 2;
          action = `Identify which RM at ${r.branch} performed this assessment from paper records; if unknown, void the record.`;
        } else if (f.code === "APPROVED_NO_ID") {
          priority = 3;
          action = `Request copy of ID verification from ${r.relationship_manager || "branch"} or revoke approval pending verification.`;
        } else if (f.code === "APPROVED_INCOMPLETE_DOCS") {
          priority = 3;
          action = `Collect outstanding documentation or downgrade KYC status from APPROVED to PENDING.`;
        }
        items.push({ r, priority, reason: f.message, action, severity: f.severity as "material" | "finding", computed });
      }
    }
    return items.sort((a, b) => a.priority - b.priority);
  }, [records]);

  if (queue.length === 0) {
    return (
      <div className="bg-card rounded-card shadow-card p-8 text-center">
        <div className="text-success text-lg font-semibold">✓ No outstanding remediation items</div>
        <div className="text-neutral mt-2">All loaded records pass SENTINEL audit checks.</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-card rounded-card shadow-card p-4">
        <h2 className="text-[18px] font-semibold text-body">Remediation queue</h2>
        <p className="text-sm text-neutral mt-1">
          Items requiring compliance officer action, sorted by severity. Material breaches
          (recorded risk classification contradicts SENTINEL rules) appear first.
        </p>
      </div>

      {queue.map((item, i) => (
        <div key={i}
          className={`bg-card rounded-card shadow-card p-5 border-l-4 ${
            item.severity === "material" ? "border-error" : "border-warning"
          }`}>
          <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <span className={`text-xs font-bold px-2 py-1 rounded text-white ${
                  item.severity === "material" ? "bg-error" : "bg-warning"
                }`}>
                  {item.severity === "material" ? "MATERIAL BREACH" : "AUDIT FINDING"}
                </span>
                <span className="font-semibold text-body">
                  {item.r.client_name} <span className="text-neutral font-normal">({item.r.client_id})</span>
                </span>
              </div>
              <div className="text-xs text-neutral mt-1">
                {item.r.branch} · onboarded {item.r.onboarding_date}
                {item.r.relationship_manager && ` · RM ${item.r.relationship_manager}`}
              </div>
            </div>
            {item.severity === "material" && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-neutral">Recorded:</span>
                {item.r.risk_classification && <RiskBadge tier={item.r.risk_classification as never} />}
                <span className="text-neutral mx-1">→ should be:</span>
                <RiskBadge tier={item.computed} />
              </div>
            )}
          </div>
          <div className="text-sm text-body mb-2"><strong>Issue:</strong> {item.reason}</div>
          <div className="text-sm text-body"><strong>Action:</strong> {item.action}</div>
        </div>
      ))}
    </div>
  );
}
