import { useMemo, useState } from "react";
import { auditRecord, classify, type ClientRecord } from "../lib/rules";
import { RiskBadge } from "./RiskBadge";

interface Props { records: ClientRecord[]; }

export function AuditView({ records }: Props) {
  const [branch, setBranch] = useState<string>("All");
  const [filter, setFilter] = useState<"all" | "issues" | "material">("all");

  const branches = useMemo(
    () => ["All", ...Array.from(new Set(records.map((r) => r.branch))).sort()],
    [records]
  );

  const enriched = useMemo(
    () =>
      records.map((r) => {
        const { tier: computed } = classify(r);
        const findings = auditRecord(r);
        return { r, computed, findings };
      }),
    [records]
  );

  const totals = useMemo(() => {
    const material = enriched.filter((e) =>
      e.findings.some((f) => f.severity === "material")
    ).length;
    const anyIssue = enriched.filter((e) => e.findings.length > 0).length;
    return { total: enriched.length, material, anyIssue };
  }, [enriched]);

  const compliantPct =
    totals.total > 0
      ? Math.round(((totals.total - totals.anyIssue) / totals.total) * 100)
      : 100;

  const visible = enriched.filter(({ r, findings }) => {
    if (branch !== "All" && r.branch !== branch) return false;
    if (filter === "issues" && findings.length === 0) return false;
    if (filter === "material" && !findings.some((f) => f.severity === "material"))
      return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* KPI banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Total records" value={String(totals.total)} />
        <Kpi label="Material breaches" value={String(totals.material)}
          tone={totals.material > 0 ? "error" : "success"} />
        <Kpi label="Audit findings" value={String(totals.anyIssue)}
          tone={totals.anyIssue > 0 ? "warning" : "success"} />
        <Kpi label="Compliant records" value={`${compliantPct}%`}
          tone={compliantPct === 100 ? "success" : "warning"} />
      </div>

      {/* Controls */}
      <div className="bg-card rounded-card shadow-card p-4 flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-medium text-neutral mr-2">Filter:</span>
        {(["all", "issues", "material"] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`px-3 py-2 rounded-md text-sm font-medium border ${
              filter === k
                ? "bg-primary text-white border-primary"
                : "bg-white text-body border-neutral/30"
            }`}>
            {k === "all" ? "All records" : k === "issues" ? "Has findings" : "Material breaches only"}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[13px] font-medium text-neutral">Branch:</span>
          <select className="px-3 py-2 border border-neutral/30 rounded-md bg-white text-sm"
            value={branch} onChange={(e) => setBranch(e.target.value)}>
            {branches.map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card rounded-card shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-bg text-left text-[12px] uppercase tracking-wide text-neutral">
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">RM</th>
                <th className="px-4 py-3">Recorded</th>
                <th className="px-4 py-3">Computed</th>
                <th className="px-4 py-3">Findings</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(({ r, computed, findings }) => {
                const material = findings.some((f) => f.severity === "material");
                return (
                  <tr key={r.client_id}
                    className={`border-t border-neutral/10 ${
                      material ? "bg-error/5" : findings.length > 0 ? "bg-warning/5" : ""
                    }`}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{r.client_name}</div>
                      <div className="text-xs text-neutral">{r.client_id} · {r.client_type}</div>
                    </td>
                    <td className="px-4 py-3">{r.branch}</td>
                    <td className="px-4 py-3 text-neutral">{r.onboarding_date}</td>
                    <td className="px-4 py-3">
                      {r.relationship_manager || <span className="text-error">— missing —</span>}
                    </td>
                    <td className="px-4 py-3">
                      {r.risk_classification ? <RiskBadge tier={r.risk_classification as never} /> : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <RiskBadge tier={computed} />
                      {r.risk_classification && computed !== r.risk_classification && (
                        <div className="text-[11px] text-error font-medium mt-1">≠ mismatch</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {findings.length === 0 ? (
                        <span className="text-success text-xs">✓ Clean</span>
                      ) : (
                        <ul className="space-y-1">
                          {findings.map((f, i) => (
                            <li key={i} className="text-xs">
                              <span className={`inline-block px-1.5 py-0.5 rounded mr-1 font-semibold ${
                                f.severity === "material"
                                  ? "bg-error text-white"
                                  : "bg-warning text-white"
                              }`}>
                                {f.severity === "material" ? "BREACH" : "FINDING"}
                              </span>
                              {f.message}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {visible.length === 0 && (
          <div className="p-8 text-center text-neutral">No records match the current filter.</div>
        )}
      </div>
    </div>
  );
}

function Kpi({
  label, value, tone = "default",
}: { label: string; value: string; tone?: "default" | "success" | "warning" | "error" }) {
  const toneCls = {
    default: "text-body",
    success: "text-success",
    warning: "text-warning",
    error: "text-error",
  }[tone];
  return (
    <div className="bg-card rounded-card shadow-card p-4">
      <div className="text-[12px] uppercase tracking-wide text-neutral font-medium">{label}</div>
      <div className={`text-[32px] font-bold leading-tight mt-1 ${toneCls}`}>{value}</div>
    </div>
  );
}