/* ── Shared UI components ───────────────────────────────────────────────── */
import { C, DRC, DRBG, DR_STAGE, URGENCY, URG_C, URG_BG, RISK_LBL } from "../theme.js"
import { Icon } from "../icons.jsx"

/* Spinner */
export function Spinner({ size = 24, color = C.accent }) {
  return (
    <div style={{
      width: size, height: size,
      border: `2.5px solid ${color}30`,
      borderTop: `2.5px solid ${color}`,
      borderRadius: "50%",
      animation: "spin .8s linear infinite",
      flexShrink: 0,
    }} />
  )
}

/* Alert banner */
export function Alert({ type = "error", msg }) {
  const isErr = type === "error"
  return (
    <div style={{
      display: "flex", alignItems: "flex-start", gap: 10,
      padding: "10px 14px", borderRadius: 9,
      background: isErr ? C.redPale : C.pale,
      border: `1px solid ${isErr ? C.red + "40" : C.accent + "40"}`,
      color: isErr ? C.red : C.primary,
      fontSize: 13, lineHeight: 1.5,
    }}>
      <Icon name={isErr ? "warning" : "check"} size={15} color={isErr ? C.red : C.accent} />
      <span>{msg}</span>
    </div>
  )
}

/* DR stage badge */
export function DRBadge({ level, size = "sm" }) {
  const pad = size === "lg" ? "5px 14px" : "3px 10px"
  const fs  = size === "lg" ? 13 : 11
  return (
    <span className="pill" style={{
      background: DRBG[level], color: DRC[level],
      fontSize: fs, padding: pad,
      border: `1px solid ${DRC[level]}30`,
    }}>
      {DR_STAGE[level]}
    </span>
  )
}

/* Urgency badge */
export function UrgencyBadge({ level }) {
  return (
    <span className="pill" style={{
      background: URG_BG[level], color: URG_C[level],
      border: `1px solid ${URG_C[level]}25`,
    }}>
      {URGENCY[level]}
    </span>
  )
}

/* Role badge */
const ROLE_COLORS = {
  hospital_admin:  ["#4F46E5", "#EEF2FF"],
  ophthalmologist: [C.primary, C.pale],
  optometrist:     [C.accent,  "#D8F3DC"],
  technician:      [C.amberMid, C.amberBg],
  researcher:      [C.muted,   C.bg2],
}
export function RoleBadge({ role }) {
  const [fg, bg] = ROLE_COLORS[role] || [C.muted, C.bg2]
  return (
    <span className="pill" style={{
      color: fg, background: bg,
      border: `1px solid ${fg}25`,
      textTransform: "capitalize",
    }}>
      {role?.replace("_", " ")}
    </span>
  )
}

/* Stat card — used on dashboard */
export function StatCard({ label, value, sub, icon, color, trend, trendColor }) {
  return (
    <div className="card fadeUp" style={{ flex: 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 9,
          background: `${color}15`,
          display: "flex", alignItems: "center", justifyContent: "center",
          color: color, flexShrink: 0,
        }}>
          {icon}
        </div>
        {trend && (
          <span style={{ fontSize: 11, color: trendColor || C.accent, fontWeight: 600 }}>
            {trend}
          </span>
        )}
      </div>
      <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 32, fontWeight: 800, color, lineHeight: 1, marginBottom: 3 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.muted }}>{sub}</div>}
    </div>
  )
}

/* Patient initials avatar */
export function Avatar({ name, level = 0, size = 36 }) {
  const initials = name
    ? (name.split(" ")[0]?.[0] || "") + (name.split(" ")[1]?.[0] || "")
    : "?"
  const colors = [
    ["#059669", "#D1FAE5"],
    ["#65A30D", "#ECFCCB"],
    ["#D97706", "#FEF3C7"],
    ["#DC2626", "#FEE2E2"],
    ["#7F1D1D", "#FEE2E2"],
  ]
  const [fg, bg] = colors[Math.min(level, 4)]
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: bg, border: `1.5px solid ${fg}40`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontWeight: 700, color: fg,
      fontSize: size * 0.36, flexShrink: 0,
      letterSpacing: 0,
    }}>
      {initials.toUpperCase()}
    </div>
  )
}

/* Confidence donut */
export function ConfidenceDonut({ confidence, color, size = 120 }) {
  const r = size * 0.4
  const circ = 2 * Math.PI * r
  const pct = confidence * circ
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.bg2} strokeWidth={size * 0.083}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={size * 0.083}
          strokeDasharray={`${pct} ${circ}`}
          strokeDashoffset={circ * 0.25}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 6px ${color}60)` }}
        />
      </svg>
      <div style={{
        position: "absolute", inset: 0,
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
      }}>
        <div style={{ fontSize: size * 0.185, fontWeight: 800, color, lineHeight: 1 }}>
          {(confidence * 100).toFixed(0)}%
        </div>
        <div style={{ fontSize: size * 0.075, color: C.muted, fontWeight: 600, letterSpacing: 0.5 }}>
          CONFIDENCE
        </div>
      </div>
    </div>
  )
}

/* Toggle switch */
export function Toggle({ on, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 44, height: 24, borderRadius: 12, border: "none",
        background: on ? C.primary : C.bg3,
        position: "relative", cursor: "pointer",
        transition: "background .2s", flexShrink: 0,
      }}
    >
      <div style={{
        position: "absolute", top: 2,
        left: on ? 22 : 2,
        width: 20, height: 20, borderRadius: "50%",
        background: "white",
        boxShadow: "0 1px 3px rgba(0,0,0,.2)",
        transition: "left .2s",
      }} />
    </button>
  )
}

/* Section header divider */
export function SectionHeader({ icon, title, sub }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20, paddingBottom: 16, borderBottom: `1px solid ${C.border}` }}>
      <div style={{ color: C.primary }}>
        <Icon name={icon} size={18} color={C.primary} />
      </div>
      <div>
        <h3 style={{ fontSize: 15, fontWeight: 700, color: C.text, margin: 0 }}>{title}</h3>
        {sub && <p style={{ fontSize: 12, color: C.muted, margin: 0 }}>{sub}</p>}
      </div>
    </div>
  )
}
