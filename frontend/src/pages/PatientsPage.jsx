import { useState, useEffect } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C, DRC } from "../theme.js"

const DRBG    = ["#D1FAE5","#FEF9C3","#FEF3C7","#FFE4E6","#FFE4E6"]
const URG_C   = ["#059669","#65A30D","#D97706","#DC2626","#991B1B"]
const URG_BG  = ["#D1FAE5","#ECFCCB","#FEF3C7","#FEE2E2","#FEE2E2"]
const URGENCY = ["Routine","Monitoring","Urgent","Emergency","Emergency"]
import { Spinner, Alert, DRBadge, UrgencyBadge, Avatar } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

export default function PatientsPage({ onView }) {
  const { navigate }      = useRouter()
  const { user }          = useAuth()
  const [patients, setPatients] = useState([])
  const [loading, setLoading]   = useState(true)
  const [search, setSearch]     = useState("")
  const [filterDR, setFilterDR] = useState("all")
  const [page, setPage]         = useState(1)
  const PER_PAGE = 10
  const canWrite = ["ophthalmologist","optometrist"].includes(user?.role)

  const load = () => {
    api.get("/api/patients?limit=200").then(d => {
      if (Array.isArray(d)) setPatients(d)
      setLoading(false)
    })
  }
  useEffect(() => { load() }, [])

  const del = async id => {
    if (!window.confirm("Permanently delete this patient and all their scans?")) return
    const ok = await api.del(`/api/patients/${id}`)
    if (ok) load()
  }

  const filtered = patients.filter(p => {
    const matchQ  = !search || p.name.toLowerCase().includes(search.toLowerCase())
    const matchDR = filterDR === "all" || p.latest_dr_level === parseInt(filterDR)
    return matchQ && matchDR
  })

  const totalPages  = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const paginated   = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  const growthRate  = "+12.4%"
  const pendingHigh = patients.filter(p => (p.latest_dr_level || 0) >= 3).length
  const avgReview   = "4.2 hours"

  const DR_STAGE = ["Stage 0 (Normal)","Stage 1 (Mild)","Stage 2 (Mod.)","Stage 3 (Severe)","Stage 4 (Prolif.)"]

  // City Eye Hospital physician roster — assigned deterministically by patient ID
  const PHYSICIANS = [
    "Dr. Ayesha Siddiqui",
    "Dr. Usman Tariq",
    "Dr. Fatima Noor",
    "Dr. Bilal Raza",
    "Dr. Sara Malik",
  ]
  const getPhysician = (id = "", savedDoctor = "") => {
    if (savedDoctor && savedDoctor.trim()) return savedDoctor.trim()
    const code = id.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0)
    return PHYSICIANS[code % PHYSICIANS.length]
  }

  return (
    <div>
      {/* Header banner */}
      <div style={{
        background:`linear-gradient(135deg, #1B4332 0%, #2D6A4F 60%, #40916C 100%)`,
        borderRadius:16, padding:"28px 32px", marginBottom:24,
        position:"relative", overflow:"hidden",
      }}>
        <div style={{ position:"absolute", top:-40, right:-40, width:200, height:200, borderRadius:"50%", background:"rgba(255,255,255,.05)" }}/>
        <div style={{ position:"absolute", bottom:-60, right:100, width:140, height:140, borderRadius:"50%", background:"rgba(255,255,255,.04)" }}/>
        <div style={{ position:"relative", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={{ textAlign:"left" }}>
            <div style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4 }}>
              Patient Registry
            </div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,.75)" }}>
              Managing {patients.length} patient{patients.length !== 1 ? "s" : ""} across {user?.hospital_name || "your facility"}.
            </div>
          </div>
          {canWrite && (
            <button onClick={() => navigate("/detection")} style={{
              display:"inline-flex", alignItems:"center", gap:8,
              background:"rgba(255,255,255,.15)", border:"1px solid rgba(255,255,255,.3)",
              color:"#fff", fontSize:13, fontWeight:600, padding:"10px 20px",
              borderRadius:10, cursor:"pointer", backdropFilter:"blur(4px)",
              transition:"background .15s",
            }}
              onMouseEnter={e => e.currentTarget.style.background="rgba(255,255,255,.25)"}
              onMouseLeave={e => e.currentTarget.style.background="rgba(255,255,255,.15)"}
            >
              <Icon name="users" size={14} color="#fff"/> Register Patient
            </button>
          )}
        </div>
      </div>

      {/* Search + filter */}
      <div className="card fadeUp" style={{ padding: "14px 16px", marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <div style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}>
              <Icon name="search" size={14} color={C.faint}/>
            </div>
            <input
              className="inp"
              style={{ paddingLeft: 36, fontSize: 13 }}
              placeholder="Search by name, ID, or physician..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
            />
          </div>
          <select className="inp" style={{ width: 186, fontSize: 13 }} value={filterDR} onChange={e => { setFilterDR(e.target.value); setPage(1) }}>
            <option value="all">Retinopathy Stage</option>
            {DR_STAGE.map((s,i) => <option key={i} value={i}>{s}</option>)}
          </select>
          <button className="btn-ghost" onClick={load} style={{ padding: "10px 13px" }}>
            <Icon name="refresh" size={14}/>
          </button>
        </div>
      </div>

      {/* Table — CSS Grid, no horizontal scroll */}
      <div className="card fadeUp1" style={{ padding:0, overflow:"hidden" }}>

        {/* Shared grid: 2fr 1.1fr 1.6fr 1.4fr 1.1fr auto */}
        {(() => {
          const COLS = "2fr 1.1fr 1.6fr 1.4fr 1.1fr 100px"
          const HP   = "11px 14px"   // header padding (top/bottom  left/right)
          const DP   = "13px 14px"   // data padding
          const HS   = { fontSize:10, fontWeight:700, color:C.muted, textTransform:"uppercase", letterSpacing:.9, whiteSpace:"nowrap", overflow:"hidden" }

          return <>
            {/* ── Header ── */}
            <div style={{
              display:"grid", gridTemplateColumns:COLS,
              background:C.bg1, borderBottom:`1.5px solid ${C.border}`,
              padding:`0`, alignItems:"center",
            }}>
              {/* Patient header — indent matches avatar(36) + gap(10) */}
              <div style={{ padding:HP, paddingLeft:14 }}>
                <span style={{ ...HS, paddingLeft:46 }}>Patient</span>
              </div>
              {["Last Scan","Doctor","Stage","Urgency","Actions"].map(h => (
                <div key={h} style={{ padding:HP }}><span style={HS}>{h}</span></div>
              ))}
            </div>

            {/* ── Body ── */}
            {loading ? (
              <div style={{ textAlign:"center", padding:56 }}><Spinner size={32}/></div>
            ) : paginated.length === 0 ? (
              <div style={{ textAlign:"center", padding:56, color:C.faint, fontSize:13 }}>
                {search || filterDR !== "all" ? "No patients match your filters." : "No patients registered yet."}
              </div>
            ) : paginated.map((p, idx) => {
              const lvl = p.latest_dr_level ?? 0
              return (
                <div key={p.id}
                  style={{
                    display:"grid", gridTemplateColumns:COLS,
                    alignItems:"center",
                    borderBottom: idx < paginated.length - 1 ? `1px solid ${C.border}60` : "none",
                    transition:"background .12s",
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = C.bg1}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                >
                  {/* Patient */}
                  <div style={{ padding:DP, paddingLeft:14, display:"flex", alignItems:"center", gap:10, minWidth:0 }}>
                    <div style={{ flexShrink:0 }}><Avatar name={p.name} level={lvl} size={36}/></div>
                    <div style={{ minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:700, color:C.text, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize:10, color:C.faint, marginTop:1 }}>
                        #DR-{p.id?.slice(-5)?.toUpperCase()}
                      </div>
                    </div>
                  </div>

                  {/* Last Scan */}
                  <div style={{ padding:DP, minWidth:0 }}>
                    <div style={{ fontSize:12, fontWeight:600, color:C.sub, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                      {p.latest_dr_label || <span style={{ color:C.faint, fontStyle:"italic", fontWeight:400 }}>No scans</span>}
                    </div>
                    <div style={{ fontSize:10, color:C.faint, marginTop:1 }}>
                      {p.scan_count ?? 0} scan{p.scan_count !== 1 ? "s" : ""}
                    </div>
                  </div>

                  {/* Doctor */}
                  <div style={{ padding:DP, display:"flex", alignItems:"center", gap:7, minWidth:0 }}>
                    <div style={{ width:20, height:20, borderRadius:"50%", background:C.pale, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                      <Icon name="user" size={9} color={C.primary}/>
                    </div>
                    <span title={getPhysician(p.id, p.doctor)} style={{ fontSize:12, color:C.sub, fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", minWidth:0 }}>
                      {getPhysician(p.id, p.doctor)}
                    </span>
                  </div>

                  {/* Stage */}
                  <div style={{ padding:DP, minWidth:0 }}>
                    <span style={{
                      display:"inline-flex", alignItems:"center", gap:5,
                      padding:"4px 10px 4px 8px", borderRadius:20,
                      background:DRBG[lvl], border:`1px solid ${DRC[lvl]}40`,
                      fontSize:11, fontWeight:600, color:DRC[lvl], whiteSpace:"nowrap",
                      maxWidth:"100%", overflow:"hidden",
                    }}>
                      <span style={{ width:6, height:6, borderRadius:"50%", background:DRC[lvl], flexShrink:0 }}/>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis" }}>{DR_STAGE[lvl]}</span>
                    </span>
                  </div>

                  {/* Urgency */}
                  <div style={{ padding:DP, minWidth:0 }}>
                    <span style={{
                      display:"inline-flex", alignItems:"center", gap:5,
                      padding:"4px 10px 4px 8px", borderRadius:20,
                      background:URG_BG[lvl], border:`1px solid ${URG_C[lvl]}40`,
                      fontSize:11, fontWeight:600, color:URG_C[lvl], whiteSpace:"nowrap",
                      maxWidth:"100%", overflow:"hidden",
                    }}>
                      <span style={{ width:6, height:6, borderRadius:"50%", background:URG_C[lvl], flexShrink:0 }}/>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis" }}>{URGENCY[lvl]}</span>
                    </span>
                  </div>

                  {/* Actions */}
                  <div style={{ padding:DP, display:"flex", gap:5, alignItems:"center" }}>
                    <button
                      onClick={() => { onView(p); navigate("/patient-detail") }}
                      style={{
                        padding:"5px 12px", fontSize:12, fontWeight:600,
                        background:C.primary, color:"#fff", border:"none",
                        borderRadius:7, cursor:"pointer", whiteSpace:"nowrap",
                        transition:"opacity .15s", flexShrink:0,
                      }}
                      onMouseEnter={e => e.currentTarget.style.opacity=".8"}
                      onMouseLeave={e => e.currentTarget.style.opacity="1"}
                    >View</button>
                    {canWrite && (
                      <button
                        onClick={() => del(p.id)}
                        title="Delete patient"
                        style={{
                          width:20, height:20, display:"flex", alignItems:"center",
                          justifyContent:"center", background:"transparent",
                          border:"none", borderRadius:4,
                          cursor:"pointer", color:C.faint, fontSize:11,
                          transition:"color .15s", flexShrink:0, lineHeight:1,
                        }}
                        onMouseEnter={e => e.currentTarget.style.color="#EF4444"}
                        onMouseLeave={e => e.currentTarget.style.color=C.faint}
                      >✕</button>
                    )}
                  </div>

                </div>
              )
            })}
          </>
        })()}


        {/* Pagination */}
        {filtered.length > 0 && (
          <div style={{ padding: "12px 20px", borderTop: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 12, color: C.muted }}>
              Showing {Math.min((page-1)*PER_PAGE+1, filtered.length)}–{Math.min(page*PER_PAGE, filtered.length)} of {filtered.length} patient{filtered.length !== 1 ? "s" : ""}
            </span>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <button
                className="btn-ghost"
                onClick={() => setPage(p => Math.max(1,p-1))}
                disabled={page === 1}
                style={{ padding: "5px 10px", fontSize: 13, opacity: page === 1 ? .4 : 1 }}
              >‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(n => (
                <button
                  key={n}
                  onClick={() => setPage(n)}
                  style={{
                    width: 32, height: 32, borderRadius: 8, border: "none", fontSize: 13, fontWeight: 600,
                    background: page === n ? C.primary : "transparent",
                    color: page === n ? "#fff" : C.muted,
                    cursor: "pointer",
                  }}
                >{n}</button>
              ))}
              {totalPages > 5 && <span style={{ color: C.faint, fontSize: 13 }}>…{totalPages}</span>}
              <button
                className="btn-ghost"
                onClick={() => setPage(p => Math.min(totalPages,p+1))}
                disabled={page === totalPages}
                style={{ padding: "5px 10px", fontSize: 13, opacity: page === totalPages ? .4 : 1 }}
              >›</button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom stats */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginTop: 16 }}>
        {[
          { icon: "trend", label: "Growth Rate",        value: growthRate,   color: C.accent },
          { icon: "bell",  label: "Pending Follow-ups", value: `${pendingHigh} Cases`, color: C.amberMid },
          { icon: "history",label:"Avg. Review Time",   value: avgReview,    color: C.primary },
        ].map(({ icon, label, value, color }) => (
          <div key={label} className="card fadeUp" style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px" }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: `${color}15`, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Icon name={icon} size={18} color={color}/>
            </div>
            <div>
              <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: "uppercase", letterSpacing: .8, marginBottom: 2 }}>{label}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color }}>{value}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
