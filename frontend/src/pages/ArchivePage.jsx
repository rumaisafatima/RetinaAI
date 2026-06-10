import { useState, useEffect } from "react"
import { useAuth } from "../components/Shell.jsx"
import { C, DRC, DRBG, DR_STAGE } from "../theme.js"
import { Spinner, Avatar } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

const PER_PAGE = 20
const API_BASE = "http://localhost:8000"

// ── Grid layout ─────────────────────────────────────────────────────────────
// Patient needs 180px+ so "Zainab Hussain" (105px) + avatar(34)+gap(10)+pad(28) = 177px fits.
// Clinician needs 185px+ so "Dr. Ayesha Siddiqui" (124px) + icon(20)+gap(7)+pad(28) = 179px fits.
// Confidence uses a fixed inner component (bar 72px + gap 6px + pct 32px = 110px), centered.
// Actions fixed 88px with padding so button breathes away from the card edge.
const COLS = "1.8fr 0.85fr 1.8fr 1.0fr 1.25fr 88px"

const VP  = "15px"   // vertical padding — data rows
const HVP = "12px"   // vertical padding — header row

// CONF_W: fixed-width confidence inner component so every row & the header center identically
const CONF_BAR = 72    // px — progress bar
const CONF_GAP = 6     // px — gap between bar and pct
const CONF_PCT = 32    // px — percentage label
const CONF_W   = CONF_BAR + CONF_GAP + CONF_PCT   // 110px total

// Per-column: text alignment + header left-offset (so label starts above row content)
// For "center" columns the offset is irrelevant — header uses textAlign center.
const COL_META = {
  Patient:    { align: "left",   hOff: 44 },   // avatar(34) + gap(10)
  "Scan Date":{ align: "left",   hOff: 0  },
  Clinician:  { align: "left",   hOff: 27 },   // icon(20) + gap(7)
  Diagnosis:  { align: "center", hOff: 0  },   // badge is centered in cell
  Confidence: { align: "center", hOff: 0  },   // fixed component is centered in cell
  Actions:    { align: "center", hOff: 0  },
}

const HS = {
  fontSize: 10, fontWeight: 700, color: "#6B7280",
  textTransform: "uppercase", letterSpacing: .9, whiteSpace: "nowrap",
}

export default function ArchivePage({ onReport }) {
  const { user }      = useAuth()
  const [scans, setScans]         = useState([])
  const [total, setTotal]         = useState(0)
  const [loading, setLoading]     = useState(true)
  const [page, setPage]           = useState(1)
  const [openingId, setOpeningId] = useState(null)

  const load = async (p = 1) => {
    setLoading(true)
    const res = await api.get(`/api/reports/archive?page=${p}&limit=${PER_PAGE}`)
    if (res && !res._error) {
      setScans(res.scans || [])
      setTotal(res.total || 0)
    }
    setLoading(false)
  }

  useEffect(() => { load(1) }, [])

  const handleReport = async (scanId, patientName) => {
    if (!onReport) return
    setOpeningId(scanId)
    try {
      const full = await api.get(`/api/scans/${scanId}`)
      if (!full || full._error) return
      const absImage = full.original_image_url?.startsWith("http")
        ? full.original_image_url
        : `${API_BASE}${full.original_image_url}`
      const absHeatmap = full.heatmap_image_url
        ? (full.heatmap_image_url.startsWith("http")
            ? full.heatmap_image_url
            : `${API_BASE}${full.heatmap_image_url}`)
        : null
      onReport({ ...full, image: absImage, heatmap_image_url: absHeatmap, patient_name: patientName })
    } finally {
      setOpeningId(null)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))
  const handlePage = (p) => { setPage(p); load(p) }

  return (
    <div>
      {/* Header banner */}
      <div style={{
        background: `linear-gradient(135deg, #1B4332 0%, #2D6A4F 60%, #40916C 100%)`,
        borderRadius: 16, padding: "28px 32px", marginBottom: 24,
        position: "relative", overflow: "hidden",
      }}>
        <div style={{ position:"absolute", top:-40, right:-40, width:200, height:200, borderRadius:"50%", background:"rgba(255,255,255,.05)" }}/>
        <div style={{ position:"absolute", bottom:-60, right:100, width:140, height:140, borderRadius:"50%", background:"rgba(255,255,255,.04)" }}/>
        <div style={{ position:"relative", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ textAlign:"left" }}>
            <div style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4 }}>Archived Scans</div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,.75)" }}>
              Scans older than 30 days — {total} records · {user?.hospital_name || "your facility"}
            </div>
          </div>
          <button
            onClick={() => load(page)}
            style={{
              display:"inline-flex", alignItems:"center", gap:8,
              background:"rgba(255,255,255,.15)", border:"1px solid rgba(255,255,255,.3)",
              color:"#fff", fontSize:13, fontWeight:600, padding:"9px 18px",
              borderRadius:10, cursor:"pointer", backdropFilter:"blur(4px)",
              transition:"background .15s", flexShrink:0,
            }}
            onMouseEnter={e => e.currentTarget.style.background="rgba(255,255,255,.25)"}
            onMouseLeave={e => e.currentTarget.style.background="rgba(255,255,255,.15)"}
          >
            <Icon name="refresh" size={14} color="#fff"/> Refresh
          </button>
        </div>
      </div>

      {/* Info banner */}
      <div style={{
        padding:"10px 16px", background:C.bg1, border:`1px solid ${C.border}`,
        borderRadius:10, marginBottom:16, display:"flex", alignItems:"center", gap:10,
      }}>
        <Icon name="history" size={14} color={C.muted}/>
        <span style={{ fontSize:12, color:C.muted }}>
          This archive contains all diagnostic scans performed more than 30 days ago. Use the Reports tab for recent scans.
        </span>
      </div>

      {/* Table card */}
      <div className="card fadeUp" style={{ padding:0, overflow:"hidden" }}>

        {/* ── Header ── */}
        <div style={{
          display:"grid", gridTemplateColumns:COLS, columnGap:8,
          background:C.bg1, borderBottom:`1.5px solid ${C.border}`,
          alignItems:"center",
        }}>
          {Object.entries(COL_META).map(([h, { align, hOff }]) => (
            <div key={h} style={{
              padding: `${HVP} 18px`,
              paddingLeft: align === "center" ? 18 : 18 + hOff,
              textAlign: align,
            }}>
              <span style={HS}>{h}</span>
            </div>
          ))}
        </div>

        {/* ── Body ── */}
        {loading ? (
          <div style={{ display:"flex", justifyContent:"center", padding:48 }}><Spinner size={32}/></div>
        ) : scans.length === 0 ? (
          <div style={{ textAlign:"center", padding:64 }}>
            <div style={{ color:C.faint, marginBottom:12 }}><Icon name="history" size={40} color={C.faint}/></div>
            <div style={{ fontSize:14, color:C.muted, fontWeight:600 }}>No archived scans yet</div>
            <div style={{ fontSize:12, color:C.faint, marginTop:6 }}>Scans older than 30 days will appear here.</div>
          </div>
        ) : scans.map((s, idx) => {
          const lvl      = s.dr_level ?? 0
          const daysAgo  = Math.floor((Date.now() - new Date(s.created_at)) / (1000*60*60*24))
          const confPct  = Math.round((s.confidence ?? 0) * 100)

          return (
            <div key={s.id}
              style={{
                display:"grid", gridTemplateColumns:COLS, columnGap:8,
                alignItems:"center",
                borderBottom: idx < scans.length - 1 ? `1px solid ${C.border}60` : "none",
                transition:"background .12s",
              }}
              onMouseEnter={e => e.currentTarget.style.background = C.bg1}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}
            >

              {/* Patient */}
              <div style={{ padding:`${VP} 18px`, display:"flex", alignItems:"center", gap:10, minWidth:0 }}>
                <div style={{ flexShrink:0 }}><Avatar name={s.patient_name} level={lvl} size={34}/></div>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:700, color:C.text, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                    {s.patient_name}
                  </div>
                  <div style={{ fontSize:10, color:C.faint, marginTop:1 }}>ID: {s.patient_id?.slice(-6).toUpperCase()}</div>
                </div>
              </div>

              {/* Scan Date */}
              <div style={{ padding:`${VP} 18px`, minWidth:0 }}>
                <div style={{ fontSize:12, fontWeight:600, color:C.sub, whiteSpace:"nowrap" }}>
                  {new Date(s.created_at).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}
                </div>
                <div style={{ fontSize:10, color:C.faint, marginTop:1 }}>{daysAgo}d ago</div>
              </div>

              {/* Clinician */}
              <div style={{ padding:`${VP} 18px`, display:"flex", alignItems:"center", gap:7, minWidth:0 }}>
                <div style={{ width:20, height:20, borderRadius:"50%", background:C.pale, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                  <Icon name="user" size={9} color={C.primary}/>
                </div>
                <span style={{ fontSize:12, color:C.sub, fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", minWidth:0 }}>
                  {s.clinician_name}
                </span>
              </div>

              {/* Diagnosis — centered in cell to match centered header */}
              <div style={{ padding:`${VP} 18px`, display:"flex", justifyContent:"center" }}>
                <span style={{
                  display:"inline-flex", alignItems:"center", gap:6,
                  padding:"5px 11px 5px 8px", borderRadius:20,
                  background:DRBG[lvl], border:`1px solid ${DRC[lvl]}40`,
                  fontSize:11, fontWeight:600, color:DRC[lvl], whiteSpace:"nowrap",
                }}>
                  <span style={{ width:6, height:6, borderRadius:"50%", background:DRC[lvl], flexShrink:0 }}/>
                  {DR_STAGE[lvl]}
                </span>
              </div>

              {/* Confidence — fixed-width component centered in cell so header aligns exactly */}
              <div style={{ padding:`${VP} 18px`, display:"flex", justifyContent:"center", alignItems:"center" }}>
                <div style={{ display:"flex", alignItems:"center", gap:CONF_GAP, width:CONF_W, flexShrink:0 }}>
                  <div style={{ width:CONF_BAR, height:6, background:C.bg2, borderRadius:3, overflow:"hidden", flexShrink:0 }}>
                    <div style={{ height:"100%", width:`${confPct}%`, background:DRC[lvl], borderRadius:3 }}/>
                  </div>
                  <span style={{ width:CONF_PCT, fontSize:11, color:C.sub, fontWeight:700, textAlign:"right", flexShrink:0 }}>
                    {confPct}%
                  </span>
                </div>
              </div>

              {/* Actions — centered, with right breathing room */}
              <div style={{ padding:`${VP} 18px`, display:"flex", justifyContent:"center" }}>
                <button
                  onClick={() => handleReport(s.id, s.patient_name)}
                  disabled={openingId === s.id}
                  style={{
                    display:"inline-flex", alignItems:"center", gap:5,
                    padding:"5px 11px", fontSize:11, fontWeight:600,
                    background:"transparent", color:C.sub,
                    border:`1px solid ${C.border}`, borderRadius:7,
                    cursor:"pointer", whiteSpace:"nowrap",
                    opacity: openingId === s.id ? .5 : 1,
                    transition:"all .15s",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor=C.primary; e.currentTarget.style.color=C.primary }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor=C.border; e.currentTarget.style.color=C.sub }}
                >
                  {openingId === s.id ? <Spinner size={11}/> : <><Icon name="fileText" size={11} color={C.muted}/> Report</>}
                </button>
              </div>

            </div>
          )
        })}

        {/* Pagination */}
        {total > 0 && (
          <div style={{ padding:"12px 20px", borderTop:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ fontSize:12, color:C.muted }}>
              Showing {Math.min((page-1)*PER_PAGE+1, total)}–{Math.min(page*PER_PAGE, total)} of {total} archived scans
            </span>
            <div style={{ display:"flex", gap:4, alignItems:"center" }}>
              <button className="btn-ghost" onClick={() => handlePage(Math.max(1,page-1))}
                disabled={page===1} style={{ padding:"5px 10px", fontSize:13, opacity:page===1 ? .4 : 1 }}>‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_,i) => i+1).map(n => (
                <button key={n} onClick={() => handlePage(n)} style={{
                  width:32, height:32, borderRadius:8, border:"none", fontSize:13, fontWeight:600,
                  background: page===n ? C.primary : "transparent",
                  color: page===n ? "#fff" : C.muted, cursor:"pointer",
                }}>{n}</button>
              ))}
              {totalPages > 5 && <span style={{ color:C.faint, fontSize:13 }}>…{totalPages}</span>}
              <button className="btn-ghost" onClick={() => handlePage(Math.min(totalPages,page+1))}
                disabled={page===totalPages} style={{ padding:"5px 10px", fontSize:13, opacity:page===totalPages ? .4 : 1 }}>›</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
