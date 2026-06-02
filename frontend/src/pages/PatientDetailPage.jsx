import { useState, useEffect, useRef } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C, DRC, DR, DR_STAGE } from "../theme.js"
import { Spinner, Avatar, DRBadge } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api, API } from "../api.js"
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts"
import BlindnessRiskCard from "../components/BlindnessRiskCard.jsx"

/* Loads real scan images (original + heatmap) with auth and renders them.
   Clicking the GRAD-CAM badge toggles between the two views.
   Falls back to the coloured eye-icon placeholder if unavailable. */
function ScanThumb({ scan }) {
  const [origUrl,    setOrigUrl]    = useState(null)
  const [heatUrl,    setHeatUrl]    = useState(null)
  const [showHeat,   setShowHeat]   = useState(false)
  const [loadingImg, setLoadingImg] = useState(true)
  const [errored,    setErrored]    = useState(false)
  const lvl = scan.dr_level

  useEffect(() => {
    let cancelled = false

    const toFull = raw => raw?.startsWith("http") ? raw : `${API}${raw}`

    // Load original
    const rawOrig = scan.original_image_url
    if (!rawOrig) { setErrored(true); setLoadingImg(false); return }

    api.getBlobUrl(toFull(rawOrig)).then(url => {
      if (cancelled) return
      if (url) setOrigUrl(url)
      else     setErrored(true)
      setLoadingImg(false)
    })

    // Load heatmap in parallel if it exists
    const rawHeat = scan.heatmap_image_url
    if (rawHeat) {
      api.getBlobUrl(toFull(rawHeat)).then(url => {
        if (!cancelled && url) setHeatUrl(url)
      })
    }

    return () => {
      cancelled = true
      // Revoke blob URLs to free memory on unmount
      setOrigUrl(prev => { if (prev) URL.revokeObjectURL(prev); return null })
      setHeatUrl(prev => { if (prev) URL.revokeObjectURL(prev); return null })
    }
  }, [scan.id])

  const activeUrl = showHeat && heatUrl ? heatUrl : origUrl

  if (loadingImg) {
    return (
      <div style={{ display:"flex", alignItems:"center", justifyContent:"center", width:"100%", height:"100%", background:"#111" }}>
        <div style={{ width:20, height:20, borderRadius:"50%", border:`2px solid ${DRC[lvl]}`, borderTopColor:"transparent", animation:"spin .7s linear infinite" }}/>
      </div>
    )
  }

  if (activeUrl && !errored) {
    return (
      <>
        <img
          src={activeUrl}
          alt={showHeat ? "Grad-CAM heatmap" : "Fundus scan"}
          style={{ width:"100%", height:"100%", objectFit:"cover", transition:"opacity .25s" }}
          onError={() => setErrored(true)}
        />
        {/* Toggle pill — only visible when heatmap exists */}
        {heatUrl && (
          <div style={{ position:"absolute", bottom:10, left:"50%", transform:"translateX(-50%)", display:"flex", borderRadius:20, overflow:"hidden", border:"1px solid rgba(255,255,255,.25)", backdropFilter:"blur(4px)" }}>
            {[["ORIGINAL", false], ["GRAD-CAM", true]].map(([label, isHeat]) => (
              <button
                key={label}
                onClick={e => { e.stopPropagation(); setShowHeat(isHeat) }}
                style={{
                  padding:"3px 10px", fontSize:8, fontWeight:700, letterSpacing:.6,
                  border:"none", cursor:"pointer", transition:"background .15s",
                  background: showHeat === isHeat ? DRC[lvl] : "rgba(0,0,0,.55)",
                  color: showHeat === isHeat ? "#fff" : "rgba(255,255,255,.65)",
                }}
              >{label}</button>
            ))}
          </div>
        )}
      </>
    )
  }

  /* Fallback placeholder */
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", width:"100%", height:"100%" }}>
      <div style={{ width:72, height:72, borderRadius:"50%", background:`radial-gradient(circle at 40% 40%, ${DRC[lvl]}60, #1a0a00)`, border:`2px solid ${DRC[lvl]}50`, display:"flex", alignItems:"center", justifyContent:"center" }}>
        <Icon name="eye" size={22} color={DRC[lvl]}/>
      </div>
    </div>
  )
}

export default function PatientDetailPage({ patient, backTo = "/patients" }) {
  const { navigate } = useRouter()
  const { user }     = useAuth()
  const [scans, setScans]           = useState([])
  const [loading, setLoading]       = useState(true)
  const [showAll, setShowAll]       = useState(false)
  const [nextDate, setNextDate]     = useState(patient?.next_scheduled || "")
  const [editingDate, setEditingDate] = useState(false)
  const [savingDate, setSavingDate] = useState(false)
  const canScan  = ["ophthalmologist","optometrist","technician"].includes(user?.role)
  const canWrite = ["ophthalmologist","optometrist"].includes(user?.role)

  const saveNextDate = async (val) => {
    setSavingDate(true)
    await api.patch(`/api/patients/${patient.id}`, { next_scheduled: val || null })
    setSavingDate(false)
    setEditingDate(false)
  }

  // Format date nicely: "14 Sep 2026 · in 3 months"
  const formatNextDate = (iso) => {
    if (!iso) return "—"
    const d    = new Date(iso)
    const now  = new Date()
    const diff = Math.round((d - now) / (1000 * 60 * 60 * 24))
    const label = d.toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" })
    if (diff < 0)   return `${label} · overdue`
    if (diff === 0) return `${label} · today`
    if (diff < 7)   return `${label} · in ${diff} day${diff > 1 ? "s" : ""}`
    if (diff < 30)  return `${label} · in ${Math.round(diff/7)} week${Math.round(diff/7) > 1 ? "s" : ""}`
    if (diff < 365) return `${label} · in ${Math.round(diff/30)} month${Math.round(diff/30) > 1 ? "s" : ""}`
    return `${label} · in ${Math.round(diff/365)} year${Math.round(diff/365) > 1 ? "s" : ""}`
  }

  useEffect(() => {
    if (patient?.id) {
      api.get(`/api/scans/patient/${patient.id}`).then(d => {
        if (Array.isArray(d)) setScans(d)
        setLoading(false)
      })
    }
  }, [patient?.id])

  if (!patient) return (
    <div style={{ textAlign: "center", paddingTop: 80 }}>
      <p style={{ color: C.muted }}>
        No patient selected.{" "}
        <button onClick={() => navigate("/patients")} style={{ background: "none", border: "none", color: C.accent, cursor: "pointer", fontWeight: 700 }}>Go to Registry →</button>
      </p>
    </div>
  )

  const { name, age, gender, blood_pressure, blood_sugar, notes, latest_dr_level: dr = 0, scan_count = 0, created_at } = patient
  const riskLabel = dr >= 3 ? "HIGH RISK" : dr >= 2 ? "MODERATE" : "LOW RISK"
  const riskColor = dr >= 3 ? C.red : dr >= 2 ? C.amberMid : C.accent
  const riskBg    = dr >= 3 ? C.redPale : dr >= 2 ? C.amberBg : C.pale
  const timelineRef = useRef(null)

  return (
    <div>
      {/* Header — back button only, left-aligned */}
      <div style={{ marginBottom: 22, display:"flex", justifyContent:"flex-start" }}>
        <button
          onClick={() => navigate(backTo)}
          style={{
            display:"inline-flex", alignItems:"center", gap:10,
            background:`linear-gradient(135deg, ${C.primary} 0%, #2D6A4F 100%)`,
            border:"none", cursor:"pointer",
            color:"#fff", fontSize:13, fontWeight:700, padding:"12px 24px",
            borderRadius:12, letterSpacing:0.4,
            boxShadow:`0 4px 16px ${C.primary}55`,
            transition:"opacity .15s",
          }}
          onMouseEnter={e => e.currentTarget.style.opacity=".88"}
          onMouseLeave={e => e.currentTarget.style.opacity="1"}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          {backTo === "/dashboard" ? "Back to Dashboard" : "Back to Patient Registry"}
        </button>
      </div>


      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 18, marginBottom: 18 }}>

        {/* ── Left: Patient card ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card fadeUp1" style={{ border: `1px solid ${DRC[dr]}25` }}>
            {/* Avatar + identity */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <Avatar name={name} level={dr} size={52}/>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{name}</div>
                <div style={{ fontSize: 10, color: C.faint }}>ID: P-{patient.id?.slice(-8).toUpperCase()}</div>
              </div>
              <span style={{ padding: "3px 10px", borderRadius: 20, background: riskBg, color: riskColor, fontSize: 10, fontWeight: 700, border: `1px solid ${riskColor}30` }}>
                {riskLabel}
              </span>
            </div>

            {/* Primary diagnosis */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: "uppercase", letterSpacing: .6, marginBottom: 3 }}>Primary Diagnosis</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: DRC[dr] }}>{DR[dr]} ({DR_STAGE[dr]})</div>
            </div>

            {/* Key fields */}
            <div style={{ marginBottom: 14 }}>
              {/* Last Visit */}
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.border}40` }}>
                <span style={{ fontSize: 12, color: C.muted }}>Last Visit</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
                  {created_at ? new Date(created_at).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}) : "—"}
                </span>
              </div>

              {/* Next Scheduled — editable */}
              <div style={{ padding: "8px 0", borderBottom: `1px solid ${C.border}40` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: editingDate ? 6 : 0 }}>
                  <span style={{ fontSize: 12, color: C.muted }}>Next Scheduled</span>
                  {!editingDate && (
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: nextDate ? C.accent : C.faint, textAlign:"right" }}>
                        {formatNextDate(nextDate)}
                      </span>
                      {canWrite && (
                        <button
                          onClick={() => setEditingDate(true)}
                          style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 4px", color: C.muted, fontSize: 10, borderRadius: 4 }}
                          title="Edit date"
                        >✎</button>
                      )}
                    </div>
                  )}
                </div>
                {editingDate && (
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input
                      type="date"
                      className="inp"
                      value={nextDate}
                      onChange={e => setNextDate(e.target.value)}
                      style={{ flex: 1, fontSize: 12, padding: "6px 10px" }}
                    />
                    <button
                      onClick={() => saveNextDate(nextDate)}
                      disabled={savingDate}
                      style={{ padding: "6px 12px", fontSize: 11, fontWeight: 700, background: C.primary, color: "#fff", border: "none", borderRadius: 7, cursor: "pointer" }}
                    >
                      {savingDate ? "…" : "Save"}
                    </button>
                    <button
                      onClick={() => { setEditingDate(false); setNextDate(patient?.next_scheduled || "") }}
                      style={{ padding: "6px 8px", fontSize: 11, background: "none", border: `1px solid ${C.border}`, borderRadius: 7, cursor: "pointer", color: C.muted }}
                    >✕</button>
                  </div>
                )}
              </div>
            </div>

            {/* Vitals */}
            {[
              ["Blood Pressure", blood_pressure || "—", "mmHg"],
              ["Blood Sugar",    blood_sugar    || "—", "mg/dL"],
              ["Age",            age,                   "years"],
              ["Gender",         gender,                ""],
            ].map(([k,v,u]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${C.border}40` }}>
                <span style={{ fontSize: 12, color: C.muted }}>{k}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{v} <span style={{ fontSize: 10, color: C.muted, fontWeight: 400 }}>{u}</span></span>
              </div>
            ))}

            {/* Clinical notes */}
            {notes && (
              <div style={{ marginTop: 14, padding: "10px 12px", background: C.bg1, borderRadius: 8, fontSize: 12, color: C.muted, fontStyle: "italic", lineHeight: 1.6, border: `1px solid ${C.border}` }}>
                "{notes}"
              </div>
            )}
          </div>

          {/* Clinical Trends */}
          <div className="card fadeUp3">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <Icon name="activity" size={14} color={C.primary}/>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Clinical Trends</span>
            </div>
            {scans.length >= 2 ? (
              <ResponsiveContainer width="100%" height={100}>
                <BarChart
                  data={scans.slice(0,6).map((s,i) => ({ name: `S${i+1}`, risk: s.blindness_risk_pct })).reverse()}
                  barSize={18}
                >
                  <XAxis dataKey="name" tick={{ fontSize: 9, fill: C.muted }} axisLine={false} tickLine={false}/>
                  <YAxis tick={{ fontSize: 9, fill: C.muted }} axisLine={false} tickLine={false} domain={[0,100]}/>
                  <Tooltip contentStyle={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 11 }} formatter={v => [`${v}%`, "Risk"]}/>
                  <Bar dataKey="risk" fill={DRC[dr]} radius={[4,4,0,0]}/>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ fontSize: 12, color: C.faint, textAlign: "center", padding: "14px 0" }}>Need ≥2 scans for trend</div>
            )}
            <div style={{ fontSize: 10, color: C.muted, marginTop: 6, textAlign: "center" }}>
              Comparison across last {scans.length} diagnostic scans
            </div>
          </div>

          {/* Blindness Risk Assessment — based on current DR stage */}
          <BlindnessRiskCard lvl={dr}/>
        </div>

        {/* ── Right: Analysis Timeline ── */}
        <div className="card fadeUp2" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "15px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>Analysis Timeline</div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn-icon"><Icon name="grid" size={14}/></button>
              <button className="btn-icon"><Icon name="fileText" size={14}/></button>
            </div>
          </div>

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner size={28}/></div>
          ) : scans.length === 0 ? (
            <div style={{ padding: 48, textAlign: "center", color: C.faint, fontSize: 13 }}>No scans recorded for this patient yet</div>
          ) : (
            <div style={{ padding: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              {(showAll ? scans : scans.slice(0, 4)).map(s => (
                <div key={s.id} className="card-hover" style={{ borderRadius: 10, overflow: "hidden", border: `1px solid ${C.border}`, cursor: "pointer" }}>
                  <div style={{ background: "#080808", height: 150, position: "relative", overflow: "hidden" }}>
                    <ScanThumb scan={s}/>
                    {/* Date badge */}
                    <div style={{ position: "absolute", top: 8, right: 8, padding: "2px 7px", background: "rgba(0,0,0,.65)", borderRadius: 10, fontSize: 9, color: "#fff", fontWeight: 600, pointerEvents:"none" }}>
                      {new Date(s.created_at).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}).toUpperCase()}
                    </div>
                    {/* DR level colour strip at bottom */}
                    <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: DRC[s.dr_level], pointerEvents:"none" }}/>
                  </div>
                  <div style={{ padding: "10px 12px" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: DRC[s.dr_level], marginBottom: 4 }}>{DR[s.dr_level]}</div>
                    <div style={{ fontSize: 10, color: C.muted, marginBottom: 8 }}>{s.findings?.slice(0,55)}…</div>
                    <div style={{ display: "flex", gap: 5 }}>
                      <span style={{ padding: "2px 7px", background: C.bg1, borderRadius: 8, fontSize: 9, color: C.muted, border: `1px solid ${C.border}` }}>LEFT EYE</span>
                      <span style={{ padding: "2px 7px", background: C.bg1, borderRadius: 8, fontSize: 9, color: C.muted, border: `1px solid ${C.border}` }}>AI CONF. {(s.confidence*100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {scans.length > 4 && (
            <div style={{ padding: "10px 16px", borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", gap: 8 }}>
                {scans.slice(0,3).map((_, i) => (
                  <div key={i} style={{ width: 28, height: 28, borderRadius: "50%", background: C.bg2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: C.muted }}>
                    {name.split(" ").map(w => w[0]).join("").slice(0,2)}
                  </div>
                ))}
                {scans.length > 3 && <div style={{ width: 28, height: 28, borderRadius: "50%", background: C.bg2, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: C.muted }}>+{scans.length-3}</div>}
              </div>
              <button
                className="btn-ghost"
                onClick={() => setShowAll(v => !v)}
                style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 5, fontWeight: 600 }}
              >
                {showAll ? "↑ Collapse Stack" : `View Full Comparison Stack (${scans.length}) →`}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Recent Patient Logs */}
      <div className="card fadeUp4" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ padding: "14px 20px", borderBottom: `1px solid ${C.border}` }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>Recent Patient Logs</div>
        </div>
        <div className="table-row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr", background: C.bg1 }}>
          {["Patient Name","Last Activity","Status","Confidence","Primary Eye"].map(h => (
            <span key={h} style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: .8 }}>{h}</span>
          ))}
        </div>
        {scans.slice(0,5).map(s => (
          <div key={s.id} className="table-row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Avatar name={name} level={s.dr_level} size={30}/>
              <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{name}</span>
            </div>
            <span style={{ fontSize: 11, color: C.muted }}>{new Date(s.created_at).toLocaleDateString()}</span>
            <span style={{ padding: "2px 9px", borderRadius: 20, background: `${DRC[s.dr_level]}15`, color: DRC[s.dr_level], fontSize: 11, fontWeight: 600 }}>{DR[s.dr_level]}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 50, height: 4, background: C.bg2, borderRadius: 2, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${s.confidence*100}%`, background: DRC[s.dr_level], borderRadius: 2 }}/>
              </div>
              <span style={{ fontSize: 11, color: C.muted }}>{(s.confidence*100).toFixed(0)}%</span>
            </div>
            <span style={{ fontSize: 11, color: C.muted }}>Left Eye</span>
          </div>
        ))}
      </div>

    </div>
  )
}
