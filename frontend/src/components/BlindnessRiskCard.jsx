import { useState } from "react"

export const BLINDNESS_RISK = [
  {
    level:      "Negligible",
    color:      "#059669",
    bg:         "#F0FDF4",
    border:     "#BBF7D0",
    badge:      "#D1FAE5",
    badgeText:  "#065F46",
    pct5yr:     "< 1%",
    pct10yr:    "1–3%",
    icon:       "✓",
    summary:    "No diabetic retinopathy detected. Retinal microvasculature appears intact. Standard diabetic screening schedule recommended.",
    mechanism:  "No microvascular damage present. Risk of vision loss is driven solely by systemic glycaemic and blood pressure control.",
    action:     "Annual screening. Maintain HbA1c < 7%, BP < 130/80 mmHg, and fasting glucose 4–7 mmol/L.",
    source:     "WESDR (Klein et al., 1984); WHO Visual Impairment Report 2023",
  },
  {
    level:      "Low",
    color:      "#65A30D",
    bg:         "#F7FEE7",
    border:     "#BEF264",
    badge:      "#ECFCCB",
    badgeText:  "#3F6212",
    pct5yr:     "1–5%",
    pct10yr:    "5–15%",
    icon:       "↑",
    summary:    "Mild NPDR: microaneurysms present. Low-grade endothelial damage. Risk of progression to vision-threatening stages is elevated.",
    mechanism:  "Pericyte loss and microaneurysm formation mark early breakdown of the blood-retinal barrier. 5–15% progress to moderate NPDR within 1 year.",
    action:     "6-monthly screening. Optimise glycaemic control. Patient education on symptom recognition.",
    source:     "ETDRS Report #12 (1991); DCCT Research Group (1993)",
  },
  {
    level:      "Moderate",
    color:      "#D97706",
    bg:         "#FFFBEB",
    border:     "#FCD34D",
    badge:      "#FEF3C7",
    badgeText:  "#92400E",
    pct5yr:     "3–12%",
    pct10yr:    "15–30%",
    icon:       "⚠",
    summary:    "Moderate NPDR: haemorrhages, hard exudates, or cotton-wool spots present. Clinically significant macular oedema (CSME) may develop.",
    mechanism:  "26–37% of moderate NPDR patients progress to proliferative DR within 1 year without intervention. CSME is the leading cause of moderate vision loss at this stage.",
    action:     "3-monthly review. Consider fluorescein angiography. Anti-VEGF or laser if CSME confirmed.",
    source:     "ETDRS Report #8 (1991); DRCR.net Protocol I (2010)",
  },
  {
    level:      "High",
    color:      "#DC2626",
    bg:         "#FFF1F2",
    border:     "#FECDD3",
    badge:      "#FFE4E6",
    badgeText:  "#9F1239",
    pct5yr:     "15–25%",
    pct10yr:    "25–45%",
    icon:       "⚠",
    summary:    "Severe NPDR (4-2-1 rule met): extensive intraretinal haemorrhages, venous beading, or IRMA. High imminent risk of proliferative conversion.",
    mechanism:  "50–75% of severe NPDR eyes progress to proliferative DR within 1 year without treatment. Neovascularisation drives vitreous haemorrhage and tractional retinal detachment.",
    action:     "Urgent ophthalmology referral within 4 weeks. Pan-retinal photocoagulation (PRP) evaluation. Monthly monitoring.",
    source:     "ETDRS Report #2 (1991); Aiello et al., Ophthalmology 1998",
  },
  {
    level:      "Critical",
    color:      "#7F1D1D",
    bg:         "#FEF2F2",
    border:     "#FECACA",
    badge:      "#FEE2E2",
    badgeText:  "#7F1D1D",
    pct5yr:     "25–50%",
    pct10yr:    "50–70%",
    icon:       "🔴",
    summary:    "Proliferative DR: active neovascularisation detected. Highest risk of permanent, irreversible blindness. Immediate intervention required.",
    mechanism:  "Without treatment, 50% of eyes with high-risk PDR develop severe visual loss (< 5/200) within 2 years (ETDRS). Vitreous haemorrhage and tractional retinal detachment are primary mechanisms of permanent blindness.",
    action:     "Emergency ophthalmology referral within 1 week. Immediate PRP or anti-VEGF injection. Surgical vitrectomy if vitreous haemorrhage or TRD present.",
    source:     "ETDRS Report #14 (1991); DRS Research Group; DRCR.net Protocol S (2015)",
  },
]

export default function BlindnessRiskCard({ lvl = 0 }) {
  const [expanded, setExpanded] = useState(false)
  const risk   = BLINDNESS_RISK[lvl] || BLINDNESS_RISK[0]
  const barPct = [4, 20, 40, 68, 95][lvl] || 4

  return (
    <div style={{
      borderRadius: 12, border: `1.5px solid ${risk.border}`,
      background: risk.bg, overflow: "hidden",
    }}>
      {/* Header row */}
      <div style={{
        padding: "13px 16px",
        borderBottom: `1px solid ${risk.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 7,
            background: risk.badge, border: `1px solid ${risk.border}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 13, flexShrink: 0,
          }}>
            {risk.icon}
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: risk.badgeText, textTransform: "uppercase", letterSpacing: 0.9 }}>
              Blindness Risk Assessment
            </div>
            <div style={{ fontSize: 14, fontWeight: 800, color: risk.color, letterSpacing: "-0.2px" }}>
              {risk.level} Risk
            </div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 9, color: risk.badgeText, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 2 }}>5-yr Blindness Prob.</div>
          <div style={{ fontSize: 18, fontWeight: 800, color: risk.color }}>{risk.pct5yr}</div>
        </div>
      </div>

      {/* Severity bar */}
      <div style={{ padding: "10px 16px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
          <span style={{ fontSize: 9, fontWeight: 600, color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.7 }}>Severity Scale</span>
          <span style={{ fontSize: 9, fontWeight: 600, color: "#6B7280" }}>Stage {lvl} of 4</span>
        </div>
        <div style={{ height: 7, background: "#E5E7EB", borderRadius: 4, overflow: "hidden", marginBottom: 5 }}>
          <div style={{
            height: "100%", width: `${barPct}%`,
            background: `linear-gradient(90deg, #059669 0%, #D97706 50%, #DC2626 80%, #7F1D1D 100%)`,
            borderRadius: 4, transition: "width .6s ease",
          }}/>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
          {["Negligible","Low","Moderate","High","Critical"].map((l, i) => (
            <span key={l} style={{
              fontSize: 8, fontWeight: i === lvl ? 700 : 400,
              color: i === lvl ? risk.color : "#9CA3AF",
              textDecoration: i === lvl ? "underline" : "none",
            }}>{l}</span>
          ))}
        </div>
      </div>

      {/* Summary */}
      <div style={{ padding: "0 16px 12px" }}>
        <p style={{ fontSize: 11, color: "#374151", lineHeight: 1.65, margin: 0 }}>{risk.summary}</p>
      </div>

      {/* Expand toggle */}
      <button
        onClick={() => setExpanded(e => !e)}
        style={{
          width: "100%", padding: "9px 16px", background: "transparent",
          border: "none", borderTop: `1px solid ${risk.border}`,
          cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between",
          fontSize: 11, fontWeight: 600, color: risk.color,
        }}
      >
        <span>{expanded ? "Hide" : "View"} Clinical Evidence &amp; Recommended Action</span>
        <span style={{ fontSize: 12 }}>{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div style={{ padding: "14px 16px", borderTop: `1px solid ${risk.border}`, display: "flex", flexDirection: "column", gap: 10 }}>

          {/* 5yr / 10yr prob */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {[
              { label: "5-Year Blindness Probability", value: risk.pct5yr },
              { label: "10-Year Blindness Probability", value: risk.pct10yr },
            ].map(({ label, value }) => (
              <div key={label} style={{ padding: "9px 11px", background: "#fff", borderRadius: 8, border: `1px solid ${risk.border}` }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 3 }}>{label}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: risk.color }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Mechanism */}
          <div style={{ padding: "10px 12px", background: "#fff", borderRadius: 8, border: `1px solid ${risk.border}` }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: "#6B7280", textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 4 }}>Pathophysiological Mechanism</div>
            <p style={{ fontSize: 11, color: "#374151", lineHeight: 1.65, margin: 0 }}>{risk.mechanism}</p>
          </div>

          {/* Recommended action */}
          <div style={{ padding: "10px 12px", background: "#fff", borderRadius: 8, border: `1.5px solid ${risk.color}30` }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: risk.color, textTransform: "uppercase", letterSpacing: 0.7, marginBottom: 4 }}>Recommended Clinical Action</div>
            <p style={{ fontSize: 11, color: "#374151", lineHeight: 1.65, margin: 0 }}>{risk.action}</p>
          </div>

          {/* Source */}
          <div style={{ fontSize: 10, color: "#9CA3AF", fontStyle: "italic", lineHeight: 1.5 }}>
            Evidence source: {risk.source}
          </div>
        </div>
      )}
    </div>
  )
}
