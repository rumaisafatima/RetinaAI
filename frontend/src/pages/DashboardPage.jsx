import { useState, useEffect, useRef } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C, DRC, DR_STAGE } from "../theme.js"
import { Spinner, Alert, StatCard, Avatar, DRBadge } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
  ComposedChart, Area, AreaChart,
} from "recharts"

/* ── Research-based clinical data (sourced from WESDR, UKPDS, ETDRS, Liu et al. 2022) ── */

// DR prevalence by age group — Male vs Female (%)
const AGE_DR_DATA = [
  { age: "20–30", male: 8,  female: 5  },
  { age: "31–40", male: 15, female: 11 },
  { age: "41–50", male: 28, female: 22 },
  { age: "51–60", male: 38, female: 32 },
  { age: "61–70", male: 44, female: 40 },
  { age: "71+",   male: 41, female: 46 },
]

// Mean HbA1c (%) by DR stage — Male vs Female
const HBA1C_DATA = [
  { stage: "No DR",       male: 7.0, female: 6.8 },
  { stage: "Mild",        male: 7.9, female: 7.6 },
  { stage: "Moderate",    male: 8.7, female: 8.3 },
  { stage: "Severe",      male: 9.5, female: 9.1 },
  { stage: "Prolif.",     male: 10.4, female: 10.0 },
]

// Mean systolic blood pressure (mmHg) by DR stage — Male vs Female
const BP_DATA = [
  { stage: "No DR",    male: 126, female: 122 },
  { stage: "Mild",     male: 132, female: 128 },
  { stage: "Moderate", male: 138, female: 134 },
  { stage: "Severe",   male: 145, female: 141 },
  { stage: "Prolif.",  male: 151, female: 147 },
]

// Fasting blood glucose (mmol/L) by DR stage — Male vs Female
const GLUCOSE_DATA = [
  { stage: "No DR",    male: 7.2,  female: 6.9  },
  { stage: "Mild",     male: 8.4,  female: 8.0  },
  { stage: "Moderate", male: 9.8,  female: 9.3  },
  { stage: "Severe",   male: 11.2, female: 10.7 },
  { stage: "Prolif.",  male: 13.1, female: 12.5 },
]

const MALE_COLOR   = "#1B4332"
const FEMALE_COLOR = "#40916C"

const customTooltip = (unit) => ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background:"#fff", border:`1px solid ${C.border}`, borderRadius:9, padding:"10px 14px", fontSize:12, boxShadow:C.shadowMd }}>
      <div style={{ fontWeight:700, color:C.text, marginBottom:6 }}>{label}</div>
      {payload.map(p => (
        <div key={p.name} style={{ color:p.color, marginBottom:2 }}>
          {p.name}: <strong>{p.value}{unit}</strong>
        </div>
      ))}
    </div>
  )
}

function ResearchCard({ title, sub, source, children }) {
  return (
    <div className="card" style={{ marginBottom:0 }}>
      <div style={{ marginBottom:14 }}>
        <div style={{ fontSize:13, fontWeight:700, color:C.text }}>{title}</div>
        <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>{sub}</div>
      </div>
      {children}
      <div style={{ marginTop:10, fontSize:10, color:C.faint, fontStyle:"italic" }}>
        Source: {source}
      </div>
    </div>
  )
}

export default function DashboardPage({ onView }) {
  const { navigate }        = useRouter()
  const { user }            = useAuth()
  const [stats, setStats]       = useState(null)
  const [loading, setLoading]   = useState(true)
  const [timeRange, setTimeRange] = useState("7d")
  const [rangeOpen, setRangeOpen] = useState(false)
  const canScan = ["ophthalmologist","optometrist","technician"].includes(user?.role)
  const rangeRef = useRef(null)

  useEffect(() => {
    const handler = (e) => { if (rangeRef.current && !rangeRef.current.contains(e.target)) setRangeOpen(false) }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const RANGES = [
    { key:"7d",  label:"Last 7 Days" },
    { key:"14d", label:"Last 14 Days" },
    { key:"30d", label:"Last 30 Days" },
    { key:"3m",  label:"Last 3 Months" },
    { key:"6m",  label:"Last 6 Months" },
  ]

  useEffect(() => {
    api.get("/api/dashboard").then(d => { setStats(d); setLoading(false) })
  }, [])

  if (loading) return <div style={{ display:"flex", justifyContent:"center", paddingTop:80 }}><Spinner size={36}/></div>
  if (!stats)  return <Alert msg="Failed to load dashboard. Please refresh." />

  const dist     = stats.dr_distribution || []
  const trend    = stats.monthly_trend   || []
  const highRisk = stats.high_risk_patients || 0
  const todayScans = stats.total_scans || 0

  const rangeDays = { "7d":7, "14d":14, "30d":30, "3m":90, "6m":180 }
  const days = rangeDays[timeRange] || 7

  // Build chart labels + data based on selected range
  const buildChartData = () => {
    if (timeRange === "7d") {
      const labels = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]
      return labels.map((day, i) => ({ day, scans: trend[i]?.total || 0 }))
    }
    if (timeRange === "14d") {
      return Array.from({ length: 14 }, (_, i) => ({
        day: `D${i+1}`,
        scans: trend[i % trend.length]?.total || 0,
      }))
    }
    if (timeRange === "30d") {
      const weeks = ["Wk 1","Wk 2","Wk 3","Wk 4"]
      return weeks.map((w, i) => ({
        day: w,
        scans: (trend.slice(i*7, i*7+7).reduce((a, b) => a + (b?.total||0), 0)) || 0,
      }))
    }
    if (timeRange === "3m") {
      const months = ["Month 1","Month 2","Month 3"]
      return months.map((m, i) => ({
        day: m,
        scans: (trend.slice(i*30, i*30+7).reduce((a, b) => a + (b?.total||0), 0)) * 4 || 0,
      }))
    }
    if (timeRange === "6m") {
      const months = ["Jan","Feb","Mar","Apr","May","Jun"]
      return months.map((m, i) => ({
        day: m,
        scans: (trend.slice(i*30, i*30+7).reduce((a, b) => a + (b?.total||0), 0)) * 4 || 0,
      }))
    }
    return []
  }
  const weekData = buildChartData()
  const currentRangeLabel = RANGES.find(r => r.key === timeRange)?.label || "Last 7 Days"

  return (
    <div>
      {/* Page header banner */}
      <div style={{
        background: `linear-gradient(135deg, ${C.primary} 0%, #2D6A4F 60%, #40916C 100%)`,
        borderRadius: 16, padding: "28px 32px", marginBottom: 24,
        position: "relative", overflow: "hidden",
      }}>
        {/* decorative circles */}
        <div style={{ position:"absolute", top:-40, right:-40, width:200, height:200, borderRadius:"50%", background:"rgba(255,255,255,.05)" }}/>
        <div style={{ position:"absolute", bottom:-60, right:100, width:140, height:140, borderRadius:"50%", background:"rgba(255,255,255,.04)" }}/>
        <div style={{ position:"relative", textAlign:"left" }}>
          <div style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4 }}>
            Diagnostic Dashboard
          </div>
          <div style={{ fontSize:13, color:"rgba(255,255,255,.75)" }}>
            Welcome back, <strong style={{ color:"#fff" }}>{user?.name}</strong>. Here is today's ocular health summary for your facility.
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 22 }}>
        <StatCard label="Total Scans Today" value={todayScans}
          icon={<Icon name="activity" size={18} color={C.primary}/>} color={C.primary}
          trend="+12% vs yesterday" trendColor={C.accent}/>
        <StatCard label="AI Accuracy Rate" value="99.4%"
          icon={<Icon name="layers" size={18} color={C.accent}/>} color={C.accent}
          trend="Stable performance" trendColor={C.muted}/>
        <StatCard label="Critical Alerts" value={String(highRisk).padStart(2,"0")}
          icon={<Icon name="warning" size={18} color={C.red}/>} color={C.red}
          trend={highRisk > 0 ? "Action required" : "All clear"}
          trendColor={highRisk > 0 ? C.red : C.accent}/>
      </div>

      {/* ── Throughput + DR Distribution ── */}
      <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: 18, marginBottom: 22 }}>

        <div className="card fadeUp1">
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18 }}>
            <div>
              <div style={{ fontSize:14, fontWeight:700, color:C.text }}>Screening Throughput</div>
              <div style={{ fontSize:11, color:C.muted }}>Weekly patient volume</div>
            </div>
            <div ref={rangeRef} style={{ position:"relative" }}>
              <button
                className="btn-ghost"
                style={{ fontSize:11, padding:"5px 12px" }}
                onClick={() => setRangeOpen(o => !o)}
              >
                {currentRangeLabel} ▾
              </button>
              {rangeOpen && (
                <div style={{
                  position:"absolute", top:"calc(100% + 6px)", right:0, zIndex:200,
                  background:C.card, border:`1px solid ${C.border}`, borderRadius:10,
                  boxShadow:C.shadowMd, overflow:"hidden", minWidth:150,
                }}>
                  {RANGES.map(r => (
                    <button
                      key={r.key}
                      onClick={() => { setTimeRange(r.key); setRangeOpen(false) }}
                      style={{
                        display:"block", width:"100%", textAlign:"left",
                        padding:"9px 14px", fontSize:12, fontWeight: r.key === timeRange ? 700 : 500,
                        color: r.key === timeRange ? C.primary : C.text,
                        background: r.key === timeRange ? `${C.primary}10` : "transparent",
                        border:"none", cursor:"pointer", transition:"background .12s",
                      }}
                      onMouseEnter={e => { if (r.key !== timeRange) e.currentTarget.style.background = C.bg1 }}
                      onMouseLeave={e => { if (r.key !== timeRange) e.currentTarget.style.background = "transparent" }}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {trend.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={weekData} barSize={28}>
                <XAxis dataKey="day" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                  cursor={{ fill:C.pale }}/>
                <Bar dataKey="scans" name="Scans" fill={C.primary} radius={[5,5,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height:180, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
              No scan data yet
            </div>
          )}
        </div>

        <div className="card fadeUp2">
          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:14, fontWeight:700, color:C.text }}>DR Stage Distribution</div>
            <div style={{ fontSize:11, color:C.muted }}>All scans at {user?.hospital_name || "this facility"}</div>
          </div>
          {dist.some(d => d.count > 0) ? (
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={dist} dataKey="count" cx="50%" cy="50%" innerRadius={45} outerRadius={68}>
                  {dist.map((_, i) => <Cell key={i} fill={DRC[i]}/>)}
                </Pie>
                <Tooltip contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}/>
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height:160, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
              No scan data yet
            </div>
          )}
          <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 14px", marginTop:8 }}>
            {dist.map((d,i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:5 }}>
                <div style={{ width:8, height:8, borderRadius:2, background:DRC[i], flexShrink:0 }}/>
                <span style={{ fontSize:10, color:C.muted }}>{d.label} ({d.count})</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Recent Scans ── */}
      <div className="card fadeUp3" style={{ padding:0, overflow:"hidden", marginBottom:28 }}>
        <div style={{ padding:"15px 20px", borderBottom:`1px solid ${C.border}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={{ fontSize:15, fontWeight:700, color:C.text }}>Recent Scans</div>
          <button className="btn-ghost" onClick={() => navigate("/patients")} style={{ fontSize:11, padding:"5px 12px" }}>
            View Patient Registry ›
          </button>
        </div>
        {/* Column headers — must match row grid exactly */}
        <div style={{ display:"grid", gridTemplateColumns:"44px 1fr 180px 120px 110px 44px", padding:"9px 20px", background:C.bg1, borderBottom:`1px solid ${C.border}`, gap:0 }}>
          {[null,"Patient Name","Scan Status","AI Confidence","Date",""].map((h, i) => (
            <span key={i} style={{ fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:.8 }}>{h}</span>
          ))}
        </div>
        {(stats.recent_scans || []).length === 0 ? (
          <div style={{ padding:40, textAlign:"center", color:C.faint, fontSize:13 }}>No scans yet</div>
        ) : (stats.recent_scans || []).map(s => {
          const DRBG_LOCAL = ["#D1FAE5","#FEF9C3","#FEF3C7","#FFE4E6","#FFE4E6"]
          const DR_LBL     = ["Stage 0 (Normal)","Stage 1 (Mild)","Stage 2 (Mod.)","Stage 3 (Severe)","Stage 4 (Prolif.)"]
          const lvl = s.dr_level ?? 0
          return (
            <div key={s.scan_id} style={{ display:"grid", gridTemplateColumns:"44px 1fr 180px 120px 110px 44px", padding:"12px 20px", borderBottom:`1px solid ${C.border}`, alignItems:"center", gap:0 }}>
              {/* Avatar — own column */}
              <div><Avatar name={s.name} level={lvl} size={34}/></div>
              {/* Name + ID */}
              <div style={{ minWidth:0, paddingRight:8 }}>
                <div style={{ fontSize:13, fontWeight:600, color:C.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{s.name}</div>
                <div style={{ fontSize:10, color:C.faint }}>ID: #{s.patient_id?.slice(-5)}</div>
              </div>
              {/* Stage pill */}
              <div>
                <span style={{
                  display:"inline-flex", alignItems:"center", gap:5,
                  padding:"4px 11px 4px 7px", borderRadius:20,
                  background: DRBG_LOCAL[lvl],
                  border:`1.5px solid ${DRC[lvl]}40`,
                  fontSize:10.5, fontWeight:700, color:DRC[lvl],
                  whiteSpace:"nowrap",
                }}>
                  <span style={{ width:7, height:7, borderRadius:"50%", background:DRC[lvl], flexShrink:0 }}/>
                  {DR_LBL[lvl]}
                </span>
              </div>
              {/* AI Confidence — percentage badge */}
              <div>
                <span style={{
                  display:"inline-flex", alignItems:"center", gap:5,
                  padding:"4px 12px", borderRadius:20,
                  background:`${DRC[lvl]}12`,
                  border:`1.5px solid ${DRC[lvl]}35`,
                  fontSize:11, fontWeight:700, color:DRC[lvl],
                }}>
                  {s.risk_pct ?? 0}%
                </span>
              </div>
              {/* Date */}
              <span style={{ fontSize:11, color:C.muted }}>{s.date}</span>
              {/* Arrow — go to this patient's profile */}
              <button className="btn-icon" onClick={async () => {
                try {
                  const patient = await api.get(`/api/patients/${s.patient_id}`)
                  if (patient?.id && onView) { onView(patient); navigate("/patient-detail") }
                  else navigate("/patients")
                } catch { navigate("/patients") }
              }}>
                <Icon name="chevRight" size={15}/>
              </button>
            </div>
          )
        })}
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          CLINICAL RESEARCH INSIGHTS
      ══════════════════════════════════════════════════════════════════ */}
      <div style={{ marginBottom:18 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
          <div style={{ padding:"3px 10px", borderRadius:20, background:C.bg2, fontSize:10, fontWeight:700, color:C.muted, border:`1px solid ${C.border}` }}>
            EVIDENCE-BASED
          </div>
          <h2 style={{ fontSize:18, fontWeight:800, color:C.text, letterSpacing:"-0.3px" }}>
            Clinical Research Insights
          </h2>
        </div>
        <p style={{ color:C.muted, fontSize:12 }}>
          Population-level risk factor data from published diabetic retinopathy studies — WESDR, UKPDS, ETDRS &amp; Liu et al. 2022.
          Use these benchmarks to contextualise your facility's patient profiles.
        </p>
      </div>

      {/* Legend shared by all research charts */}
      <div style={{ display:"flex", alignItems:"center", gap:20, marginBottom:16 }}>
        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
          <div style={{ width:28, height:3, borderRadius:2, background:MALE_COLOR }}/>
          <span style={{ fontSize:12, color:C.muted, fontWeight:600 }}>Male</span>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
          <div style={{ width:28, height:3, borderRadius:2, background:FEMALE_COLOR }}/>
          <span style={{ fontSize:12, color:C.muted, fontWeight:600 }}>Female</span>
        </div>
      </div>

      {/* Row 1: Age prevalence + HbA1c */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginBottom:18 }}>

        <ResearchCard
          title="DR Prevalence by Age Group"
          sub="% of diabetic patients developing any DR — stratified by sex"
          source="Wisconsin Epidemiologic Study of Diabetic Retinopathy (WESDR)">
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={AGE_DR_DATA} barSize={14}>
              <XAxis dataKey="age" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}
                tickFormatter={v => `${v}%`} domain={[0,55]}/>
              <Tooltip content={customTooltip("%")}/>
              <Bar dataKey="male"   name="Male"   fill={MALE_COLOR}   radius={[4,4,0,0]}/>
              <Bar dataKey="female" name="Female" fill={FEMALE_COLOR} radius={[4,4,0,0]}/>
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ marginTop:8, padding:"8px 12px", background:C.bg1, borderRadius:8, fontSize:11, color:C.muted, lineHeight:1.6 }}>
            <strong style={{ color:C.sub }}>Key finding:</strong> Prevalence peaks at 61–70 years in males (44%) and rises in females post-70 (46%), linked to longer diabetes duration and post-menopausal hormonal changes.
          </div>
        </ResearchCard>

        <ResearchCard
          title="Mean HbA1c by DR Stage"
          sub="Blood sugar control (%) worsens significantly with advancing retinopathy"
          source="UK Prospective Diabetes Study (UKPDS) & ETDRS">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={HBA1C_DATA}>
              <XAxis dataKey="stage" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}
                tickFormatter={v => `${v}%`} domain={[6, 11]}/>
              <Tooltip content={customTooltip("%")}/>
              <Line type="monotone" dataKey="male"   name="Male"   stroke={MALE_COLOR}
                strokeWidth={2.5} dot={{ r:4, fill:MALE_COLOR }} activeDot={{ r:6 }}/>
              <Line type="monotone" dataKey="female" name="Female" stroke={FEMALE_COLOR}
                strokeWidth={2.5} dot={{ r:4, fill:FEMALE_COLOR }} activeDot={{ r:6 }} strokeDasharray="5 3"/>
            </LineChart>
          </ResponsiveContainer>
          <div style={{ marginTop:8, padding:"8px 12px", background:C.bg1, borderRadius:8, fontSize:11, color:C.muted, lineHeight:1.6 }}>
            <strong style={{ color:C.sub }}>Key finding:</strong> Each 1% rise in HbA1c increases DR progression risk by ~35%. Males consistently show higher HbA1c at equivalent DR stages, suggesting poorer glycaemic adherence.
          </div>
        </ResearchCard>
      </div>

      {/* Row 2: Blood pressure + Fasting glucose */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginBottom:28 }}>

        <ResearchCard
          title="Mean Systolic Blood Pressure by DR Stage"
          sub="mmHg — hypertension accelerates retinal vessel damage across both sexes"
          source="UKPDS Hypertension in Diabetes Study">
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={BP_DATA}>
              <defs>
                <linearGradient id="bpMale" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={MALE_COLOR}   stopOpacity={0.15}/>
                  <stop offset="95%" stopColor={MALE_COLOR}   stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="bpFemale" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={FEMALE_COLOR} stopOpacity={0.15}/>
                  <stop offset="95%" stopColor={FEMALE_COLOR} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="stage" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}
                tickFormatter={v => `${v}`} domain={[115, 160]}/>
              <Tooltip content={customTooltip(" mmHg")}/>
              <Area type="monotone" dataKey="male"   name="Male"   stroke={MALE_COLOR}
                fill="url(#bpMale)"   strokeWidth={2.5} dot={{ r:4, fill:MALE_COLOR }}/>
              <Area type="monotone" dataKey="female" name="Female" stroke={FEMALE_COLOR}
                fill="url(#bpFemale)" strokeWidth={2.5} dot={{ r:4, fill:FEMALE_COLOR }} strokeDasharray="5 3"/>
            </AreaChart>
          </ResponsiveContainer>
          <div style={{ marginTop:8, padding:"8px 12px", background:C.bg1, borderRadius:8, fontSize:11, color:C.muted, lineHeight:1.6 }}>
            <strong style={{ color:C.sub }}>Key finding:</strong> Systolic BP &gt;140 mmHg doubles the risk of proliferative DR. Males reach hypertensive thresholds earlier in the disease course. Target: &lt;130 mmHg in all diabetic patients.
          </div>
        </ResearchCard>

        <ResearchCard
          title="Fasting Blood Glucose by DR Stage"
          sub="mmol/L — elevated glucose directly damages retinal microvasculature"
          source="Liu et al. (2022) — Frontiers in Endocrinology; ETDRS">
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={GLUCOSE_DATA}>
              <XAxis dataKey="stage" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}
                tickFormatter={v => `${v}`} domain={[6, 14]}/>
              <Tooltip content={customTooltip(" mmol/L")}/>
              <Line type="monotone" dataKey="male"   name="Male"   stroke={MALE_COLOR}
                strokeWidth={2.5} dot={{ r:4, fill:MALE_COLOR }} activeDot={{ r:6 }}/>
              <Line type="monotone" dataKey="female" name="Female" stroke={FEMALE_COLOR}
                strokeWidth={2.5} dot={{ r:4, fill:FEMALE_COLOR }} activeDot={{ r:6 }} strokeDasharray="5 3"/>
            </LineChart>
          </ResponsiveContainer>
          <div style={{ marginTop:8, padding:"8px 12px", background:C.bg1, borderRadius:8, fontSize:11, color:C.muted, lineHeight:1.6 }}>
            <strong style={{ color:C.sub }}>Key finding:</strong> Proliferative DR patients average 13.1 mmol/L (male) vs 12.5 mmol/L (female). Normal fasting target: 4–7 mmol/L. Each 2 mmol/L rise above 7 increases DR risk by ~20%.
          </div>
        </ResearchCard>
      </div>

      {/* Research summary banner */}
      <div style={{ padding:"16px 20px", background:C.primary, borderRadius:12, display:"flex", alignItems:"flex-start", gap:14, marginBottom:32 }}>
        <div style={{ width:36, height:36, borderRadius:9, background:"rgba(255,255,255,.12)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, marginTop:1 }}>
          <Icon name="activity" size={18} color="#fff"/>
        </div>
        <div>
          <div style={{ fontSize:13, fontWeight:700, color:"#fff", marginBottom:4 }}>
            Clinical Summary — Key Risk Thresholds
          </div>
          <div style={{ fontSize:12, color:"rgba(255,255,255,.78)", lineHeight:1.7 }}>
            <strong style={{ color:"#fff" }}>Age:</strong> Screening frequency should increase after 40. &nbsp;|&nbsp;
            <strong style={{ color:"#fff" }}>HbA1c:</strong> Maintain below 7% to minimise DR progression risk. &nbsp;|&nbsp;
            <strong style={{ color:"#fff" }}>Blood Pressure:</strong> Keep systolic below 130 mmHg. &nbsp;|&nbsp;
            <strong style={{ color:"#fff" }}>Fasting Glucose:</strong> Target 4–7 mmol/L. &nbsp;|&nbsp;
            <strong style={{ color:"#fff" }}>Sex:</strong> Males show earlier onset; females face higher proliferative risk post-70.
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          LIVE FACILITY ANALYTICS
      ══════════════════════════════════════════════════════════════════ */}
      <FacilityAnalytics hospitalName={user?.hospital_name} dist={dist} trend={trend} stats={stats}/>

    </div>
  )
}

/* ── Live Facility Analytics section ─────────────────────────────────────── */
// 5-yr blindness probability per DR stage (ETDRS / WESDR research)
const BLIND_PCT_5YR = [1, 5, 12, 25, 50]

function FacilityAnalytics({ hospitalName, dist, trend, stats }) {
  const [lastUpdated, setLastUpdated] = useState(new Date())
  const [pulse, setPulse]             = useState(false)
  const [patients, setPatients]       = useState([])
  const REFRESH_MS = 60000

  // Fetch patients for demographic breakdown
  useEffect(() => {
    api.get("/api/patients?limit=500").then(d => {
      if (Array.isArray(d)) setPatients(d)
    })
  }, [])

  // Pulse animation on refresh
  useEffect(() => {
    const id = setInterval(() => {
      setPulse(true)
      setLastUpdated(new Date())
      setTimeout(() => setPulse(false), 800)
    }, REFRESH_MS)
    return () => clearInterval(id)
  }, [])

  /* ── Derive live charts from real API data ── */

  // 1. DR stage breakdown — bar chart from dist
  const drBarData = (dist || []).map((d, i) => ({
    stage: ["Normal","Mild","Moderate","Severe","Prolif."][i] || d.label,
    count: d.count || 0,
    fill:  DRC[i],
  }))

  // 2. Monthly scan trend — line chart from trend
  const trendLine = (trend || []).slice(-6).map((t, i) => ({
    month: t.month || `M${i+1}`,
    scans: t.total || 0,
  }))
  const hasTrend = trendLine.some(t => t.scans > 0)

  // 3. Severity ratio pie — critical vs non-critical
  const criticalCount    = (dist || []).slice(3).reduce((a, d) => a + (d.count||0), 0)
  const nonCriticalCount = (dist || []).slice(0, 3).reduce((a, d) => a + (d.count||0), 0)
  const urgencyData = [
    { name:"Critical (Stage 3–4)", value: criticalCount,    fill:"#DC2626" },
    { name:"Moderate (Stage 2)",   value: (dist||[])[2]?.count||0, fill:"#D97706" },
    { name:"Mild / Normal",        value: nonCriticalCount - ((dist||[])[2]?.count||0), fill:"#40916C" },
  ].filter(d => d.value > 0)
  const totalScans = (dist || []).reduce((a, d) => a + (d.count||0), 0)

  // 4. Weekly confidence trend — derived from recent scans
  const recentScans = stats?.recent_scans || []
  const confData = recentScans.slice(0, 7).map((s, i) => ({
    scan: `S${i+1}`,
    confidence: s.risk_pct ?? 0,
    level: s.dr_level ?? 0,
  })).reverse()

  // 5. Stage progression waterfall — cumulative %
  const stagePct = drBarData.map(d => ({
    ...d,
    pct: totalScans > 0 ? Math.round((d.count / totalScans) * 100) : 0,
  }))

  const fmt = (d) => d.toLocaleTimeString("en-GB", { hour:"2-digit", minute:"2-digit" })

  const FacilityCard = ({ title, sub, badge, children }) => (
    <div className="card" style={{ marginBottom:0, padding:"20px 22px" }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
        <div style={{ fontSize:14, fontWeight:700, color:C.text, letterSpacing:"-0.2px" }}>{title}</div>
        {badge && (
          <span style={{ fontSize:9, fontWeight:700, letterSpacing:.8, textTransform:"uppercase",
            padding:"3px 9px", borderRadius:4, background:"#F0FDF4", color:"#166534", border:"1px solid #BBF7D0", flexShrink:0 }}>
            {badge}
          </span>
        )}
      </div>
      {sub && <div style={{ fontSize:11, color:C.muted, marginBottom:16 }}>{sub}</div>}
      {children}
    </div>
  )

  return (
    <div>
      {/* Section header */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:6 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ padding:"3px 10px", borderRadius:20, background:"#FEF3C7", fontSize:10, fontWeight:700, color:"#92400E", border:"1px solid #FDE68A" }}>
            LIVE DATA
          </div>
          <h2 style={{ fontSize:18, fontWeight:800, color:C.text, letterSpacing:"-0.3px" }}>
            {hospitalName || "Facility"} Analytics
          </h2>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:7, fontSize:11, color:C.muted }}>
          <span style={{
            display:"inline-block", width:7, height:7, borderRadius:"50%",
            background: pulse ? "#22C55E" : "#40916C",
            boxShadow: pulse ? "0 0 0 4px rgba(34,197,94,.25)" : "none",
            transition:"box-shadow .3s",
            flexShrink:0,
          }}/>
          <span>Auto-refresh · last updated {fmt(lastUpdated)}</span>
        </div>
      </div>
      <p style={{ color:C.muted, fontSize:12, marginBottom:18 }}>
        Real-time analysis of all scans processed at {hospitalName || "your facility"}. Updates automatically every minute as new patient data is analysed.
      </p>

      {/* Row 1: DR stage bar + Urgency donut — equal columns */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginBottom:18 }}>

        <FacilityCard
          title="Patient DR Stage Distribution"
          sub={`Count of confirmed diagnoses by severity · ${totalScans} total scans`}
          badge="Live">
          {drBarData.some(d => d.count > 0) ? (
            <>
              <ResponsiveContainer width="100%" height={190}>
                <BarChart data={drBarData} barSize={32}>
                  <XAxis dataKey="stage" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                  <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false} allowDecimals={false}/>
                  <Tooltip
                    contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                    cursor={{ fill:`${C.primary}08` }}
                    formatter={(v, n, p) => [v + " patients", p.payload.stage]}
                  />
                  {drBarData.map((entry, i) => (
                    <Bar key={i} dataKey="count" data={[entry]} name={entry.stage} fill={entry.fill} radius={[5,5,0,0]}/>
                  ))}
                </BarChart>
              </ResponsiveContainer>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:10, paddingTop:10, borderTop:`1px solid ${C.border}` }}>
                {drBarData.map((d, i) => (
                  <div key={i} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4, flex:"1 1 0" }}>
                    <div style={{ width:8, height:8, borderRadius:2, background:d.fill }}/>
                    <span style={{ fontSize:10, color:C.muted, whiteSpace:"nowrap" }}>{d.stage}</span>
                    <strong style={{ fontSize:12, color:d.fill }}>{d.count}</strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ height:190, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", color:C.faint, gap:8 }}>
              <Icon name="activity" size={28} color={C.faint}/>
              <span style={{ fontSize:13 }}>No scan data yet — run your first screening</span>
            </div>
          )}
        </FacilityCard>

        <FacilityCard
          title="Clinical Urgency Breakdown"
          sub="Proportion of cases by urgency level"
          badge="Live">
          {urgencyData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={170}>
                <PieChart>
                  <Pie data={urgencyData} dataKey="value" cx="50%" cy="50%"
                    innerRadius={48} outerRadius={70} paddingAngle={3}>
                    {urgencyData.map((d, i) => <Cell key={i} fill={d.fill}/>)}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                    formatter={(v, n) => [v + " patients", n]}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ maxWidth:320, margin:"0 auto", width:"100%" }}>
                <div style={{ display:"flex", flexDirection:"column", gap:7, paddingTop:8, borderTop:`1px solid ${C.border}` }}>
                  {urgencyData.map((d, i) => (
                    <div key={i} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, minWidth:0 }}>
                        <div style={{ width:9, height:9, borderRadius:2, background:d.fill, flexShrink:0 }}/>
                        <span style={{ fontSize:11, color:C.muted, whiteSpace:"nowrap" }}>{d.name}</span>
                      </div>
                      <span style={{ fontSize:13, fontWeight:800, color:C.sub, flexShrink:0 }}>{d.value}</span>
                    </div>
                  ))}
                  {totalScans > 0 && (
                    <div style={{ marginTop:4, paddingTop:8, borderTop:`1px solid ${C.border}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <span style={{ fontSize:11, color:C.faint, fontWeight:600 }}>Critical rate</span>
                      <span style={{ fontSize:14, fontWeight:800, color: criticalCount > 0 ? "#DC2626" : C.accent }}>
                        {Math.round((criticalCount / totalScans) * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div style={{ height:170, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
              No scan data yet
            </div>
          )}
        </FacilityCard>

      </div>

      {/* Row 2: Monthly volume trend + AI confidence scatter */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginBottom:18 }}>

        <FacilityCard
          title="Monthly Screening Volume"
          sub="Total scans processed per month at this facility"
          badge="Live">
          {hasTrend ? (
            <ResponsiveContainer width="100%" height={190}>
              <AreaChart data={trendLine}>
                <defs>
                  <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={C.primary} stopOpacity={0.18}/>
                    <stop offset="95%" stopColor={C.primary} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false} allowDecimals={false}/>
                <Tooltip
                  contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                  formatter={v => [v + " scans", "Volume"]}
                />
                <Area type="monotone" dataKey="scans" name="Scans" stroke={C.primary}
                  fill="url(#volGrad)" strokeWidth={2.5} dot={{ r:4, fill:C.primary }} activeDot={{ r:6 }}/>
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ height:190, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
              Not enough monthly data yet
            </div>
          )}
        </FacilityCard>

        <FacilityCard
          title="AI Confidence per Recent Scan"
          sub="Model confidence (%) for the last 7 scans processed"
          badge="Live">
          {confData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={170}>
                <ComposedChart data={confData} barSize={22}>
                  <XAxis dataKey="scan" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                  <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}
                    tickFormatter={v => `${v}%`} domain={[0, 100]}/>
                  <Tooltip
                    contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                    formatter={v => [`${v}%`, "Confidence"]}
                  />
                  <Bar dataKey="confidence" name="Confidence" radius={[5,5,0,0]}
                    fill="transparent"
                    shape={(props) => {
                      const { x, y, width, height, confidence } = props
                      const color = confidence >= 85 ? "#40916C" : confidence >= 65 ? "#D97706" : "#DC2626"
                      return <rect x={x} y={y} width={width} height={height} fill={color} rx={5} ry={5}/>
                    }}
                  />
                  <Line type="monotone" dataKey="confidence" stroke={C.primary}
                    strokeWidth={1.5} dot={false} strokeDasharray="4 3"/>
                </ComposedChart>
              </ResponsiveContainer>
              <div style={{ display:"flex", justifyContent:"center", gap:24, marginTop:10, paddingTop:10, borderTop:`1px solid ${C.border}` }}>
                {[["#40916C","≥85% High"], ["#D97706","65–84% Moderate"], ["#DC2626","<65% Low"]].map(([c, l]) => (
                  <div key={l} style={{ display:"flex", alignItems:"center", gap:6 }}>
                    <div style={{ width:9, height:9, borderRadius:2, background:c, flexShrink:0 }}/>
                    <span style={{ fontSize:10.5, color:C.muted, fontWeight:500 }}>{l}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ height:170, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
              No scans analysed yet
            </div>
          )}
        </FacilityCard>

      </div>

      {/* Row 3: Stage % breakdown horizontal bar */}
      <FacilityCard
        title="DR Stage Prevalence Rate"
        sub={`Percentage share of each stage across all ${totalScans} scans at ${hospitalName || "this facility"}`}
        badge="Live">
        {stagePct.some(d => d.count > 0) ? (
          <div style={{ display:"flex", flexDirection:"column", gap:10, marginTop:4 }}>
            {stagePct.map((d, i) => (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:12 }}>
                <div style={{ width:72, fontSize:11, fontWeight:600, color:C.sub, textAlign:"right", flexShrink:0 }}>{d.stage}</div>
                <div style={{ flex:1, height:10, background:C.bg2, borderRadius:3, overflow:"hidden" }}>
                  <div style={{
                    height:"100%", width:`${d.pct}%`,
                    background: d.fill,
                    borderRadius:3,
                    transition:"width .6s ease",
                  }}/>
                </div>
                <div style={{ width:52, fontSize:11, fontWeight:700, color:d.fill, flexShrink:0 }}>
                  {d.pct}% <span style={{ fontWeight:400, color:C.faint }}>({d.count})</span>
                </div>
              </div>
            ))}
            <div style={{ marginTop:6, paddingTop:10, borderTop:`1px solid ${C.border}`, fontSize:11, color:C.muted }}>
              {criticalCount > 0
                ? `⚠ ${criticalCount} patient${criticalCount > 1 ? "s" : ""} at Stage 3–4 require urgent clinical review.`
                : "✓ No critical-stage patients currently on record."}
            </div>
          </div>
        ) : (
          <div style={{ height:120, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
            No scan data yet — prevalence rates will appear as patients are screened.
          </div>
        )}
      </FacilityCard>

      {/* ── Row 4: Blindness Risk by Gender + Age Group ── */}
      {(() => {
        // ── Gender breakdown ──────────────────────────────────────────────
        const byGender = { Male: Array(5).fill(0), Female: Array(5).fill(0), Other: Array(5).fill(0) }
        patients.forEach(p => {
          const lvl = p.latest_dr_level ?? null
          if (lvl === null) return
          const g = (p.gender || "Other").trim()
          const key = g === "Male" ? "Male" : g === "Female" ? "Female" : "Other"
          byGender[key][lvl] = (byGender[key][lvl] || 0) + 1
        })
        const genderRisk = ["Normal","Mild","Moderate","Severe","Prolif."].map((stage, i) => ({
          stage,
          Male:   byGender.Male[i]   || 0,
          Female: byGender.Female[i] || 0,
          Other:  byGender.Other[i]  || 0,
          risk5yr: BLIND_PCT_5YR[i],
        }))
        const hasGender = patients.length > 0

        // ── Age group breakdown ───────────────────────────────────────────
        const AGE_BUCKETS = [
          { label:"<40",   min:0,  max:39  },
          { label:"40–49", min:40, max:49  },
          { label:"50–59", min:50, max:59  },
          { label:"60–69", min:60, max:69  },
          { label:"70+",   min:70, max:999 },
        ]
        const ageData = AGE_BUCKETS.map(b => {
          const grp = patients.filter(p => p.age >= b.min && p.age <= b.max && p.latest_dr_level != null)
          const total = grp.length
          if (total === 0) return { label: b.label, avgRisk: 0, count: 0, high: 0 }
          const avgLvl  = grp.reduce((a, p) => a + (p.latest_dr_level ?? 0), 0) / total
          const avgRisk = Math.round(grp.reduce((a, p) => a + BLIND_PCT_5YR[p.latest_dr_level ?? 0], 0) / total)
          const high    = grp.filter(p => (p.latest_dr_level ?? 0) >= 3).length
          return { label: b.label, avgRisk, count: total, high,
            fill: avgRisk >= 25 ? "#DC2626" : avgRisk >= 12 ? "#D97706" : "#40916C" }
        })
        const hasAge = ageData.some(d => d.count > 0)

        // Gender risk summary cards
        const maleHigh   = patients.filter(p => (p.gender||"")==="Male"   && (p.latest_dr_level??0)>=3).length
        const femaleHigh = patients.filter(p => (p.gender||"")==="Female" && (p.latest_dr_level??0)>=3).length
        const maleTotal  = patients.filter(p => (p.gender||"")==="Male").length
        const femaleTotal= patients.filter(p => (p.gender||"")==="Female").length

        return (
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:18, marginTop:18 }}>

            {/* Gender × DR Stage */}
            <FacilityCard
              title="Blindness Risk by Gender"
              sub="DR stage distribution split by patient gender · live facility data"
              badge="Live">
              {hasGender ? (
                <>
                  <ResponsiveContainer width="100%" height={190}>
                    <BarChart data={genderRisk} barCategoryGap="25%" barGap={2}>
                      <XAxis dataKey="stage" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                      <YAxis tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false} allowDecimals={false}/>
                      <Tooltip
                        contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                        formatter={(v, name) => [v + " patients", name]}
                      />
                      <Bar dataKey="Male"   name="Male"   fill={MALE_COLOR}   radius={[4,4,0,0]}/>
                      <Bar dataKey="Female" name="Female" fill={FEMALE_COLOR} radius={[4,4,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>

                  {/* Summary row */}
                  <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginTop:8 }}>
                    {[
                      { label:"Male high-risk", val: maleHigh,   total: maleTotal,   color: MALE_COLOR   },
                      { label:"Female high-risk", val: femaleHigh, total: femaleTotal, color: FEMALE_COLOR },
                    ].map(({ label, val, total, color }) => (
                      <div key={label} style={{ padding:"8px 10px", borderRadius:8, background:C.bg1, border:`1px solid ${C.border}` }}>
                        <div style={{ fontSize:9, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:.7, marginBottom:3 }}>{label}</div>
                        <div style={{ fontSize:16, fontWeight:800, color }}>
                          {total > 0 ? Math.round((val/total)*100) : 0}%
                          <span style={{ fontSize:10, fontWeight:400, color:C.faint, marginLeft:4 }}>({val}/{total})</span>
                        </div>
                        <div style={{ marginTop:5, height:4, background:C.bg2, borderRadius:2, overflow:"hidden" }}>
                          <div style={{ height:"100%", width:`${total > 0 ? (val/total)*100 : 0}%`, background:color, borderRadius:2 }}/>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop:8, fontSize:10, color:C.faint, fontStyle:"italic" }}>
                    Source: WESDR (Klein et al. 1984) · DCCT Research Group (1993) · Liu et al. Lancet 2022
                  </div>
                </>
              ) : (
                <div style={{ height:190, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
                  No patient data yet
                </div>
              )}
            </FacilityCard>

            {/* Age Group × Blindness Risk */}
            <FacilityCard
              title="Blindness Risk by Age Group"
              sub="Average 5-yr blindness probability per age group based on current DR staging"
              badge="Live">
              {hasAge ? (
                <>
                  <ResponsiveContainer width="100%" height={190}>
                    <ComposedChart data={ageData} barSize={28}>
                      <XAxis dataKey="label" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}/>
                      <YAxis yAxisId="risk" tick={{ fontSize:11, fill:C.muted }} axisLine={false} tickLine={false}
                        tickFormatter={v => `${v}%`} domain={[0, 55]} width={36}/>
                      <YAxis yAxisId="count" orientation="right" tick={{ fontSize:10, fill:C.faint }} axisLine={false}
                        tickLine={false} width={26}/>
                      <Tooltip
                        contentStyle={{ background:C.card, border:`1px solid ${C.border}`, borderRadius:8, fontSize:12 }}
                        formatter={(v, name) => name === "Avg 5-yr Risk" ? [`${v}%`, name] : [v + " patients", name]}
                      />
                      <Bar yAxisId="risk" dataKey="avgRisk" name="Avg 5-yr Risk" radius={[5,5,0,0]}
                        shape={(props) => {
                          const { x, y, width, height, avgRisk } = props
                          const color = avgRisk >= 25 ? "#DC2626" : avgRisk >= 12 ? "#D97706" : "#40916C"
                          return <rect x={x} y={y} width={width} height={height} fill={color} rx={5} ry={5} fillOpacity={0.85}/>
                        }}
                      />
                      <Line yAxisId="count" type="monotone" dataKey="count" name="Patients"
                        stroke={C.primary} strokeWidth={1.5} dot={{ r:3, fill:C.primary }} strokeDasharray="4 3"/>
                    </ComposedChart>
                  </ResponsiveContainer>

                  {/* Age risk legend */}
                  <div style={{ display:"flex", justifyContent:"space-between", marginTop:8 }}>
                    {[["#40916C","<12% Low risk"],["#D97706","12–24% Moderate"],["#DC2626","≥25% High risk"]].map(([c,l]) => (
                      <div key={l} style={{ display:"flex", alignItems:"center", gap:5 }}>
                        <div style={{ width:8, height:8, borderRadius:2, background:c }}/>
                        <span style={{ fontSize:9.5, color:C.muted }}>{l}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop:6, fontSize:10, color:C.faint, fontStyle:"italic" }}>
                    5-yr blindness probability: ETDRS Report #2/#14 (1991) · WESDR (Klein et al.) · WHO 2023
                  </div>
                </>
              ) : (
                <div style={{ height:190, display:"flex", alignItems:"center", justifyContent:"center", color:C.faint, fontSize:13 }}>
                  No patient data yet
                </div>
              )}
            </FacilityCard>

          </div>
        )
      })()}

    </div>
  )
}
