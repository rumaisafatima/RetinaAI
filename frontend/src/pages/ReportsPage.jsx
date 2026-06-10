import { useState, useEffect, useCallback } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C, DRC, DRBG, DR_STAGE, DR, URGENCY, URG_C, URG_BG } from "../theme.js"
import { Spinner, DRBadge, UrgencyBadge, Avatar } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api, API } from "../api.js"
const PER_PAGE = 20

export default function ReportsPage() {
  const { navigate }  = useRouter()
  const { user }      = useAuth()
  const [scans, setScans]     = useState([])
  const [total, setTotal]     = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage]       = useState(1)
  const [drFilter, setDrFilter] = useState("all")
  const [search, setSearch]   = useState("")
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async (p = 1, dr = drFilter, q = search) => {
    setLoading(true)
    const params = new URLSearchParams({ page: p, limit: PER_PAGE, dr_level: dr, search: q })
    const res = await api.get(`/api/reports?${params}`)
    if (res && !res._error) {
      setScans(res.scans || [])
      setTotal(res.total || 0)
    }
    setLoading(false)
  }, [drFilter, search])

  useEffect(() => { load(1) }, [])

  const handleFilter = (dr) => { setDrFilter(dr); setPage(1); load(1, dr, search) }
  const handleSearch = (q)  => { setSearch(q);    setPage(1); load(1, drFilter, q) }
  const handlePage   = (p)  => { setPage(p); load(p) }

  const exportCSV = async () => {
    setExporting(true)
    try {
      const token = localStorage.getItem("ra_token")
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30000)
      const res = await fetch(`${API}/api/reports/export`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      })
      clearTimeout(timeout)
      if (res.ok) {
        const blob = await res.blob()
        const url  = URL.createObjectURL(blob)
        const a    = document.createElement("a")
        a.href     = url
        a.download = `RetinaAI_Reports_${new Date().toISOString().slice(0,10)}.csv`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
      } else {
        const err = await res.json().catch(() => ({}))
        alert(`Export failed: ${err.detail || res.statusText || "Server error"}`)
      }
    } catch (e) {
      if (e.name === "AbortError") {
        alert("Export timed out — try again or contact support.")
      } else {
        alert(`Export failed: ${e.message}`)
      }
    } finally {
      setExporting(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))
  const DR_OPTS = ["all","0","1","2","3","4"]
  const DR_STAGE_LABELS = ["All Stages","Stage 0 — Normal","Stage 1 — Mild","Stage 2 — Moderate","Stage 3 — Severe","Stage 4 — Proliferative"]

  return (
    <div style={{ padding: "0 24px", maxWidth: 1200, margin: "0 auto" }}>
      {/* Page header banner */}
      <div style={{
        background: `linear-gradient(135deg, ${C.primary} 0%, #2D6A4F 60%, #40916C 100%)`,
        borderRadius: 16, padding: "28px 32px", marginBottom: 24,
        position: "relative", overflow: "hidden",
        display: "flex", justifyContent: "space-between", alignItems: "center"
      }}>
        {/* decorative circles */}
        <div style={{ position:"absolute", top:-40, right:-40, width:200, height:200, borderRadius:"50%", background:"rgba(255,255,255,.05)" }}/>
        <div style={{ position:"absolute", bottom:-60, right:100, width:140, height:140, borderRadius:"50%", background:"rgba(255,255,255,.04)" }}/>
        <div style={{ position:"relative", textAlign:"left" }}>
          <h1 style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4, marginTop:0 }}>
            Scan Reports
          </h1>
          <div style={{ fontSize:13, color:"rgba(255,255,255,.75)" }}>
            All diagnostic scans for <strong style={{ color:"#fff" }}>{user?.hospital_name || "your facility"}</strong> — {total} total records
          </div>
        </div>
        <div style={{ position: "relative", zIndex: 10 }}>
          <button 
            className="btn-outline" 
            onClick={exportCSV} 
            disabled={exporting} 
            style={{ 
              fontSize: 13, 
              padding: "9px 16px",
              background: "rgba(255, 255, 255, 0.12)",
              color: "#fff",
              border: "1.5px solid rgba(255, 255, 255, 0.35)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              gap: 8
            }}
            onMouseEnter={e => e.currentTarget.style.background = "rgba(255, 255, 255, 0.22)"}
            onMouseLeave={e => e.currentTarget.style.background = "rgba(255, 255, 255, 0.12)"}
          >
            <Icon name="download" size={14} color="#fff"/>
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="card fadeUp" style={{ padding: "14px 16px", marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <div style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)" }}>
              <Icon name="search" size={14} color={C.faint}/>
            </div>
            <input
              className="inp"
              style={{ paddingLeft: 36, fontSize: 13 }}
              placeholder="Search by patient or clinician name…"
              value={search}
              onChange={e => handleSearch(e.target.value)}
            />
          </div>
          <select className="inp" style={{ width: 220, fontSize: 13 }} value={drFilter}
            onChange={e => handleFilter(e.target.value)}>
            {DR_OPTS.map((v, i) => <option key={v} value={v}>{DR_STAGE_LABELS[i]}</option>)}
          </select>
          <button className="btn-ghost" onClick={() => load(page)} style={{ padding: "10px 13px" }}>
            <Icon name="refresh" size={14}/>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card fadeUp1" style={{ padding: 0, overflow: "hidden", border: `1px solid ${C.border}`, boxShadow: C.shadow }}>
        <div style={{ width: "100%", overflow: "hidden" }}>
          <table style={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse" }}>
            <colgroup>
              <col style={{ width: "28%" }} />
              <col style={{ width: "16%" }} />
              <col style={{ width: "24%" }} />
              <col style={{ width: "20%" }} />
              <col style={{ width: "12%" }} />
            </colgroup>
            <thead>
              <tr style={{ background: "#f5f5f0", borderBottom: `2px solid ${C.border}` }}>
                <th style={{ padding: "12px 12px 12px 16px", textAlign: "left", fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "#888", verticalAlign: "middle" }}>Patient</th>
                <th style={{ padding: "12px 12px", textAlign: "left", fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "#888", verticalAlign: "middle" }}>Date</th>
                <th style={{ padding: "12px 12px", textAlign: "left", fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "#888", verticalAlign: "middle" }}>Clinician</th>
                <th style={{ padding: "12px 12px", textAlign: "left", fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "#888", verticalAlign: "middle" }}>Diagnosis</th>
                <th style={{ padding: "12px 16px 12px 12px", textAlign: "center", fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "#888", verticalAlign: "middle" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} style={{ padding: "48px 0", textAlign: "center" }}>
                    <Spinner size={32} />
                  </td>
                </tr>
              ) : scans.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: "48px 0", textAlign: "center", color: C.faint, fontSize: 13 }}>
                    No scan reports found.
                  </td>
                </tr>
              ) : scans.map((s, index) => (
                <tr
                  key={s.id}
                  onClick={() => navigate(`/result?scan=${s.id}`)}
                  style={{
                    background: "#ffffff",
                    borderBottom: index < scans.length - 1 ? `1px solid ${C.border}45` : "none",
                    cursor: "pointer",
                    transition: "background 0.15s ease"
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = C.bg1}
                  onMouseLeave={e => e.currentTarget.style.background = "#ffffff"}
                >
                  {/* Patient */}
                  <td style={{ padding: "12px 12px 12px 16px", minWidth: 0, overflow: "hidden", textAlign: "left", verticalAlign: "middle" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ flexShrink: 0 }}>
                        <Avatar name={s.patient_name} level={s.dr_level} size={36} />
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {s.patient_name}
                        </div>
                        <div style={{ fontSize: 10, color: C.muted, fontWeight: 550, fontFamily: "monospace", marginTop: 2 }}>
                          ID: {s.patient_id?.slice(-6).toUpperCase()}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Date */}
                  <td style={{ padding: "12px 12px", minWidth: 0, overflow: "hidden", textAlign: "left", verticalAlign: "middle" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                      <div style={{ fontSize: 12, fontWeight: 600, color: C.text, lineHeight: 1.2 }}>
                        {new Date(s.created_at).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}
                      </div>
                      <div style={{ fontSize: 10, color: C.muted, fontWeight: 500, marginTop: 2 }}>
                        {new Date(s.created_at).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})}
                      </div>
                    </div>
                  </td>

                  {/* Clinician */}
                  <td style={{ padding: "12px 12px", minWidth: 0, overflow: "hidden", textAlign: "left", verticalAlign: "middle" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden", minWidth: 0, maxWidth: "100%" }}>
                      <Icon name="user" size={12} color={C.faint} style={{ flexShrink: 0 }}/>
                      <span style={{ fontSize: 12, fontWeight: 600, color: C.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }} title={s.clinician_name}>
                        {s.clinician_name}
                      </span>
                    </div>
                  </td>

                  {/* Diagnosis */}
                  <td style={{ padding: "12px 12px", minWidth: 0, overflow: "hidden", textAlign: "left", verticalAlign: "middle" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-start" }}>
                      <span className="pill" style={{
                        background: DRBG[s.dr_level],
                        color: DRC[s.dr_level],
                        fontSize: 10.5,
                        fontWeight: 700,
                        border: `1.5px solid ${DRC[s.dr_level]}30`,
                        width: 120,
                        height: 24,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center",
                        flexShrink: 0
                      }}>
                        {DR_STAGE[s.dr_level]}
                      </span>
                    </div>
                  </td>

                  {/* Actions */}
                  <td style={{ padding: "12px 16px 12px 12px", minWidth: 0, overflow: "hidden", textAlign: "center", verticalAlign: "middle" }}>
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }}>
                      <button
                        className="btn-primary"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/result?scan=${s.id}`);
                        }}
                        style={{
                          width: 70,
                          height: 26,
                          fontSize: 11,
                          fontWeight: 700,
                          padding: 0,
                          borderRadius: 6,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          background: C.primary,
                          color: "#fff",
                          border: "none",
                          flexShrink: 0
                        }}
                      >
                        View
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && total > 0 && (
          <div style={{ padding: "12px 20px", borderTop: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", background: "#ffffff" }}>
            <span style={{ fontSize: 12.5, color: C.muted, fontWeight: 500 }}>
              Showing {Math.min((page-1)*PER_PAGE+1, total)}–{Math.min(page*PER_PAGE, total)} of {total} reports
            </span>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <button className="btn-ghost" onClick={() => handlePage(Math.max(1,page-1))}
                disabled={page===1} style={{ padding:"5px 10px", fontSize:13, opacity:page===1?.4:1 }}>‹</button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_,i) => i+1).map(n => (
                <button key={n} onClick={() => handlePage(n)} style={{
                  width:32, height:32, borderRadius:8, border:"none", fontSize:13, fontWeight:600,
                  background: page===n ? C.primary : "transparent",
                  color: page===n ? "#fff" : C.muted, cursor:"pointer",
                }}>{n}</button>
              ))}
              {totalPages > 5 && <span style={{ color: C.faint, fontSize: 13 }}>…{totalPages}</span>}
              <button className="btn-ghost" onClick={() => handlePage(Math.min(totalPages,page+1))}
                disabled={page===totalPages} style={{ padding:"5px 10px", fontSize:13, opacity:page===totalPages?.4:1 }}>›</button>
            </div>
          </div>
        )}
      </div>

      {/* Summary stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10, marginTop: 14 }}>
        {["No DR","Mild","Moderate","Severe","Proliferative"].map((label, i) => {
          const count = scans.filter(s => s.dr_level === i).length
          return (
            <div key={i} className="card fadeUp" style={{ padding: "12px 14px", borderTop: `3px solid ${DRC[i]}` }}>
              <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, textTransform: "uppercase", letterSpacing: .7, marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: DRC[i] }}>{count}</div>
              <div style={{ fontSize: 10, color: C.faint }}>on this page</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
