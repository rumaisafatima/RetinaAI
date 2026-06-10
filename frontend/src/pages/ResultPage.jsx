import { useState, useEffect } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C, DRC, DR, DR_STAGE, RISK, RISK_LBL } from "../theme.js"
import { ConfidenceDonut, Alert, Spinner } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"
import BlindnessRiskCard, { BLINDNESS_RISK } from "../components/BlindnessRiskCard.jsx"

const API = "http://localhost:8000"

/* ── Small modal wrapper ─────────────────────────────────── */
function Modal({ title, onClose, children }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 999 }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="card fadeUp" style={{ width: 460, maxHeight: "90vh", overflowY: "auto", borderRadius: 16, padding: 0 }}>
        <div style={{ padding: "18px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{title}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 18, color: C.muted, lineHeight: 1 }}>✕</button>
        </div>
        <div style={{ padding: "20px" }}>{children}</div>
      </div>
    </div>
  )
}

/* ── Clinical Notes — saves to patient record ──────────────────────────── */
function ClinicalNotesBox({ patientId, initialNotes, accentColor }) {
  const [notes, setNotes] = useState(initialNotes || "")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [err, setErr] = useState("")
  const [loading, setLoading] = useState(false)

  const borderColor = accentColor || C.primary

  // Fetch patient's existing notes from Atlas on mount so they always reload
  useEffect(() => {
    if (!patientId) return
    setLoading(true)
    api.get(`/api/patients/${patientId}`).then(p => {
      if (p?.notes) setNotes(p.notes)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [patientId])

  const save = async () => {
    if (!patientId) { setErr("No patient linked to this scan."); return }
    setSaving(true); setErr("")
    const res = await api.patch(`/api/patients/${patientId}`, { notes: notes.trim() })
    setSaving(false)
    if (res?._error || res?.detail) { setErr(res._error || res.detail); return }
    setSaved(true); setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="card fadeUp4" style={{ marginTop: 16, borderLeft: `3px solid ${borderColor}` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Icon name="clipboard" size={14} color={borderColor} />
        <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Clinical Notes</span>
        <span style={{ fontSize: 10, color: C.muted, marginLeft: "auto" }}>Saved to patient record</span>
      </div>
      <textarea
        className="inp"
        rows={4}
        placeholder={loading ? "Loading saved notes…" : "Enter clinical observations, follow-up instructions, or notes for the patient record…"}
        value={notes}
        onChange={e => { setNotes(e.target.value); setSaved(false) }}
        disabled={loading}
        style={{ resize: "vertical", fontSize: 13, marginBottom: 10, opacity: loading ? 0.6 : 1 }}
      />
      {err && <div style={{ marginBottom: 8, fontSize: 12, color: C.red }}>✕ {err}</div>}
      {saved && <div style={{ marginBottom: 8, fontSize: 12, color: C.accent }}>✓ Notes saved to patient record</div>}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button className="btn-primary" onClick={save} disabled={saving || !notes.trim()} style={{ padding: "8px 20px", fontSize: 13 }}>
          {saving ? "Saving…" : "Save Notes"}
        </button>
      </div>
    </div>
  )
}

export default function ResultPage({ result: propResult, onViewPatient }) {
  const { navigate } = useRouter()
  const { user } = useAuth()
  const [result, setResult] = useState(propResult)
  const [loading, setLoading] = useState(false)
  const [notes, setNotes] = useState("")
  const [viewMode, setViewMode] = useState("original")
  const [validated, setValidated] = useState(false)
  const [validating, setValidating] = useState(false)
  const [validationData, setValidationData] = useState(null)   // stamp data from backend
  const [exporting, setExporting] = useState(false)

  /* Email modal state */
  const [emailOpen, setEmailOpen] = useState(false)
  const [emailTo, setEmailTo] = useState("")
  const [emailMsg, setEmailMsg] = useState("")
  const [emailSending, setEmailSending] = useState(false)
  const [emailResult, setEmailResult] = useState(null)

  /* Consult modal state */
  const [consultOpen, setConsultOpen] = useState(false)
  const [consultEmail, setConsultEmail] = useState("")
  const [consultType, setConsultType] = useState("Retinal Specialist")
  const [consultPrio, setConsultPrio] = useState("Urgent")
  const [consultNotes, setConsultNotes] = useState("")
  const [consultSending, setConsultSending] = useState(false)
  const [consultResult, setConsultResult] = useState(null)

  useEffect(() => {
    if (propResult) {
      // Convert raw API image URLs to authenticated blob URLs
      const processResult = async () => {
        const imageBlobUrl = propResult.image?.startsWith("blob:")
          ? propResult.image
          : await api.getBlobUrl(propResult.original_image_url)
        const heatmapBlobUrl = propResult.heatmap_image_url
          ? (propResult.heatmap_image_url.startsWith("blob:")
              ? propResult.heatmap_image_url
              : await api.getBlobUrl(propResult.heatmap_image_url))
          : null
        setResult({
          ...propResult,
          image: imageBlobUrl,
          heatmap_image_url: heatmapBlobUrl
        })
        setNotes(propResult.findings_note || "")
        setValidated(propResult.validated || false)
        if (propResult.validated) {
          setValidationData({
            validated_by: propResult.validated_by_name || "Clinician",
            validated_at: propResult.validated_at ? new Date(propResult.validated_at).toLocaleDateString() : "—"
          })
        } else {
          setValidationData(null)
        }
      }
      processResult()
      return
    }
    const params = new URLSearchParams(window.location.search)
    const scanId = params.get("scan")
    if (scanId) {
      setLoading(true)
      api.get(`/api/scans/${scanId}`).then(async (scan) => {
        if (scan && !scan._error) {
          const imageBlobUrl = await api.getBlobUrl(scan.original_image_url)
          const heatmapBlobUrl = scan.heatmap_image_url ? await api.getBlobUrl(scan.heatmap_image_url) : null
          
          setResult({
            ...scan,
            image: imageBlobUrl,
            heatmap_image_url: heatmapBlobUrl
          })
          setNotes(scan.findings_note || "")
          setValidated(scan.validated || false)
          if (scan.validated) {
            setValidationData({
              validated_by: scan.validated_by_name || "Clinician",
              validated_at: scan.validated_at ? new Date(scan.validated_at).toLocaleDateString() : "—"
            })
          } else {
            setValidationData(null)
          }
        }
      }).finally(() => {
        setLoading(false)
      })
    }
  }, [propResult])

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "60vh" }}>
        <Spinner size={32} color={C.primary} />
      </div>
    )
  }

  if (!result) return (
    <div style={{ textAlign: "center", paddingTop: 80 }}>
      <div style={{ color: C.faint, marginBottom: 16 }}><Icon name="scan" size={48} color={C.faint} /></div>
      <p style={{ color: C.muted, fontSize: 14 }}>
        No result yet.{" "}
        <button onClick={() => navigate("/detection")} style={{ background: "none", border: "none", color: C.accent, cursor: "pointer", fontWeight: 700 }}>Run a scan →</button>
      </p>
    </div>
  )

  const {
    id: scanId,
    dr_level: lvl = 0, confidence = 0,
    findings, recommendation, lesions = [],
    image, heatmap_image_url,
    eyeSide = "OS",
  } = result

  const heatmapUrl = heatmap_image_url
    ? (heatmap_image_url.startsWith("http") || heatmap_image_url.startsWith("blob:") ? heatmap_image_url : `${API}${heatmap_image_url}`)
    : null
  const activeImage = viewMode === "heatmap" && heatmapUrl ? heatmapUrl : image

  /* ── Actions ──────────────────────────────────────────── */
  const handleExportPDF = async () => {
    if (!scanId) {
      // Fallback: download raw image if scan not yet persisted
      const a = document.createElement("a")
      a.href = image || ""
      a.download = `RetinaAI_Scan_${Date.now()}.jpg`
      a.click()
      return
    }
    setExporting(true)
    const token = localStorage.getItem("ra_token")
    try {
      const res = await fetch(`${API}/api/scans/${scanId}/report`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (res.ok) {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `RetinaAI_Report_${Date.now()}.pdf`
        a.click()
        URL.revokeObjectURL(url)
      } else {
        alert("PDF generation failed — check backend logs.")
      }
    } catch (e) {
      alert("PDF export error: " + e.message)
    }
    setExporting(false)
  }

  const handleValidate = async () => {
    if (!scanId) return
    setValidating(true)
    const res = await api.post(`/api/scans/${scanId}/validate`, {})
    setValidating(false)
    if (res?.ok) {
      setValidated(true)
      setValidationData(res)
    }
  }

  const sendEmail = async () => {
    if (!emailTo) return
    setEmailSending(true)
    setEmailResult(null)
    const res = await api.post(`/api/scans/${scanId}/email`, { to_email: emailTo, message: emailMsg })
    setEmailResult(res)
    setEmailSending(false)
  }

  const sendConsult = async () => {
    if (!consultEmail) return
    setConsultSending(true)
    setConsultResult(null)
    const res = await api.post(`/api/scans/${scanId}/consult`, {
      specialist_email: consultEmail,
      specialist_type: consultType,
      priority: consultPrio,
      notes: consultNotes,
    })
    setConsultResult(res)
    setConsultSending(false)
  }

  return (
    <div>
      {/* Email modal */}
      {emailOpen && (
        <Modal title="Email Scan Result" onClose={() => { setEmailOpen(false); setEmailResult(null) }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label className="lbl">Recipient Email *</label>
              <input className="inp" type="email" placeholder="patient@example.com" value={emailTo} onChange={e => setEmailTo(e.target.value)} />
            </div>
            <div>
              <label className="lbl">Additional Message (optional)</label>
              <textarea className="inp" rows={3} placeholder="Add a personal note to accompany the report…" value={emailMsg} onChange={e => setEmailMsg(e.target.value)} style={{ resize: "vertical", fontSize: 13 }} />
            </div>
            <div style={{ padding: "10px 12px", background: C.bg1, borderRadius: 9, fontSize: 12, color: C.muted, border: `1px solid ${C.border}` }}>
              The email will include the AI diagnosis, findings, recommendation and the RetinaAI clinical report.
            </div>
            {emailResult && (
              <div style={{
                padding: "12px 14px", borderRadius: 9, fontSize: 12, lineHeight: 1.6,
                background: emailResult.ok ? C.pale : emailResult.smtp_missing ? "#FFFBEB" : "#FEE2E2",
                color: emailResult.ok ? C.accent : emailResult.smtp_missing ? "#92400E" : C.red,
                border: `1px solid ${emailResult.ok ? C.paleDeep : emailResult.smtp_missing ? "#FCD34D" : "#FECACA"}`,
              }}>
                {emailResult.smtp_missing && <strong>⚙ Email setup required: </strong>}
                {emailResult.message}
                {emailResult.smtp_missing && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #FCD34D" }}>
                    <strong>Fix:</strong> Go to <em>resend.com</em> → sign up free → create an API key → paste it into <code>RESEND_API_KEY</code> in <code>retina_backend/.env</code>, then restart the backend.
                  </div>
                )}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button className="btn-ghost" onClick={() => { setEmailOpen(false); setEmailResult(null) }}>Cancel</button>
              <button className="btn-primary" onClick={sendEmail} disabled={emailSending || !emailTo} style={{ padding: "10px 22px" }}>
                <Icon name="mail" size={14} color="#fff" />
                {emailSending ? "Sending…" : "Send Report"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Consult specialist modal */}
      {consultOpen && (
        <Modal title="Consult Specialist" onClose={() => { setConsultOpen(false); setConsultResult(null) }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label className="lbl">Specialist Email *</label>
              <input className="inp" type="email" placeholder="specialist@clinic.com" value={consultEmail} onChange={e => setConsultEmail(e.target.value)} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label className="lbl">Specialist Type</label>
                <select className="inp" value={consultType} onChange={e => setConsultType(e.target.value)}>
                  <option>Retinal Specialist</option>
                  <option>Glaucoma Specialist</option>
                  <option>Vitreoretinal Surgeon</option>
                  <option>General Ophthalmologist</option>
                  <option>Corneal Specialist</option>
                </select>
              </div>
              <div>
                <label className="lbl">Priority</label>
                <select className="inp" value={consultPrio} onChange={e => setConsultPrio(e.target.value)}>
                  <option style={{ color: "#DC2626" }}>Emergency</option>
                  <option style={{ color: "#D97706" }}>Urgent</option>
                  <option style={{ color: "#059669" }}>Routine</option>
                </select>
              </div>
            </div>
            <div>
              <label className="lbl">Clinical Notes for Specialist</label>
              <textarea className="inp" rows={3} placeholder="Additional context, history, or specific concerns…" value={consultNotes} onChange={e => setConsultNotes(e.target.value)} style={{ resize: "vertical", fontSize: 13 }} />
            </div>
            {/* Preview card */}
            <div style={{ padding: "12px 14px", background: C.bg1, borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 12, color: C.muted }}>
              <div style={{ fontWeight: 700, color: C.sub, marginBottom: 6 }}>Referral Preview</div>
              <div>Patient: <strong style={{ color: C.text }}>{result?.patient_name || "Current patient"}</strong></div>
              <div>Diagnosis: <strong style={{ color: DRC[lvl] }}>{DR[lvl]}</strong> ({(confidence * 100).toFixed(0)}% confidence)</div>
              <div>Priority: <strong style={{ color: consultPrio === "Emergency" ? C.red : consultPrio === "Urgent" ? C.amberMid : C.accent }}>{consultPrio}</strong></div>
            </div>
            {consultResult && (
              <div style={{
                padding: "12px 14px", borderRadius: 9, fontSize: 12, lineHeight: 1.6,
                background: consultResult.ok ? C.pale : consultResult.smtp_missing ? "#FFFBEB" : "#FEE2E2",
                color: consultResult.ok ? C.accent : consultResult.smtp_missing ? "#92400E" : C.red,
                border: `1px solid ${consultResult.ok ? C.paleDeep : consultResult.smtp_missing ? "#FCD34D" : "#FECACA"}`,
              }}>
                {consultResult.smtp_missing && <strong>⚙ Setup required: </strong>}
                {consultResult.message}
                {consultResult.smtp_missing && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #FCD34D" }}>
                    <strong>Steps:</strong> Go to <em>myaccount.google.com → Security → App passwords</em>, create one for "Mail", paste the 16-character code into <code>SMTP_PASSWORD</code> in <code>retina_backend/.env</code> and restart the backend.
                  </div>
                )}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button className="btn-ghost" onClick={() => { setConsultOpen(false); setConsultResult(null) }}>Cancel</button>
              <button className="btn-primary" onClick={sendConsult} disabled={consultSending || !consultEmail} style={{ padding: "10px 22px" }}>
                <Icon name="share2" size={14} color="#fff" />
                {consultSending ? "Sending…" : "Send Referral"}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Header banner ── */}
      <div style={{
        background: `linear-gradient(135deg, #1B4332 0%, #2D6A4F 60%, #40916C 100%)`,
        borderRadius: 16, padding: "24px 32px", marginBottom: 24,
        position: "relative", overflow: "hidden",
      }}>
        <div style={{ position: "absolute", top: -40, right: -40, width: 200, height: 200, borderRadius: "50%", background: "rgba(255,255,255,.05)" }} />
        <div style={{ position: "absolute", bottom: -60, right: 100, width: 140, height: 140, borderRadius: "50%", background: "rgba(255,255,255,.04)" }} />
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#fff", letterSpacing: "-0.3px", marginBottom: 4 }}>
              Patient Scan: #DR-{scanId ? scanId.slice(-5).toUpperCase() : Math.floor(Math.random() * 90000 + 10000)}
            </div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,.75)" }}>
              Retinal Fundus Photography · {eyeSide === "OS" ? "Left Eye (OS)" : "Right Eye (OD)"} · Captured just now
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
            <button
              onClick={handleExportPDF} disabled={exporting}
              style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                background: "rgba(255,255,255,.15)", border: "1px solid rgba(255,255,255,.3)",
                color: "#fff", fontSize: 13, fontWeight: 600, padding: "9px 18px",
                borderRadius: 10, cursor: "pointer", backdropFilter: "blur(4px)", transition: "background .15s",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,.25)"}
              onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,.15)"}
            >
              <Icon name="download" size={14} color="#fff" />
              {exporting ? "Generating PDF…" : "Export Scan"}
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 20 }}>

        {/* ── Left: Image panel ── */}
        <div>
          <div className="card fadeUp" style={{ padding: 0, overflow: "hidden" }}>
            {/* Dark viewer */}
            <div style={{ background: "#080808", minHeight: 340, display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
              {activeImage && <img src={activeImage} style={{ maxHeight: 340, maxWidth: "100%", objectFit: "contain" }} alt={viewMode === "heatmap" ? "Grad-CAM heatmap" : "Fundus scan"} />}

              {/* Metadata / toggle bar */}
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "10px 16px", background: "rgba(0,0,0,.5)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,.7)", fontWeight: 600 }}>
                  Retinal Fundus Photography · {eyeSide === "OS" ? "Left Eye (OS)" : "Right Eye (OD)"}
                </span>
                <div style={{ display: "flex", gap: 4 }}>
                  {heatmapUrl ? (
                    <div style={{ display: "flex", borderRadius: 8, overflow: "hidden", border: "1px solid rgba(255,255,255,.2)" }}>
                      {[["original", "Original"], ["heatmap", "Grad-CAM"]].map(([k, label]) => (
                        <button key={k} onClick={() => setViewMode(k)} style={{ padding: "3px 10px", fontSize: 9, fontWeight: 700, border: "none", cursor: "pointer", background: viewMode === k ? C.primary : "rgba(0,0,0,.4)", color: viewMode === k ? "#fff" : "rgba(255,255,255,.6)" }}>{label}</button>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: 10, color: "rgba(255,255,255,.45)" }}>Captured just now</span>
                  )}
                </div>
              </div>

              {/* Lesion tags overlay */}
              {lesions.length > 0 && (
                <div style={{ position: "absolute", bottom: 12, left: 12, display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {lesions.slice(0, 3).map((l, i) => (
                    <span key={i} style={{ padding: "3px 9px", borderRadius: 12, background: "rgba(0,0,0,.62)", color: "#fff", fontSize: 10, border: "1px solid rgba(255,255,255,.18)" }}>{l}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Thumbnail strip */}
            <div style={{ padding: "12px 16px", borderTop: `1px solid ${C.border}`, background: C.bg1, display: "flex", gap: 10, alignItems: "center" }}>
              {/* Original */}
              <div onClick={() => setViewMode("original")} style={{ width: 64, height: 48, borderRadius: 7, background: "#1a1a1a", border: `2px solid ${viewMode === "original" ? C.primary : C.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", position: "relative", cursor: "pointer" }}>
                {image && <img src={image} style={{ width: "100%", height: "100%", objectFit: "cover", opacity: .85 }} alt="" />}
                <div style={{ position: "absolute", bottom: 2, left: 3, fontSize: 7, fontWeight: 700, color: "#fff", background: viewMode === "original" ? C.primary : "#555", borderRadius: 3, padding: "1px 4px" }}>ORIGINAL</div>
              </div>
              {/* Heatmap */}
              {heatmapUrl ? (
                <div onClick={() => setViewMode("heatmap")} style={{ width: 64, height: 48, borderRadius: 7, background: "#1a1a1a", border: `2px solid ${viewMode === "heatmap" ? C.primary : C.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", position: "relative", cursor: "pointer" }}>
                  <img src={heatmapUrl} style={{ width: "100%", height: "100%", objectFit: "cover", opacity: .85 }} alt="heatmap" />
                  <div style={{ position: "absolute", bottom: 2, left: 3, fontSize: 7, fontWeight: 700, color: "#fff", background: viewMode === "heatmap" ? C.primary : "#555", borderRadius: 3, padding: "1px 4px" }}>GRAD-CAM</div>
                </div>
              ) : (
                <div style={{ width: 64, height: 48, borderRadius: 7, background: "#2a2a2a", border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexShrink: 0, gap: 2 }}>
                  <Icon name="layers" size={14} color={C.faint} />
                  <span style={{ fontSize: 7, color: C.faint, fontWeight: 600 }}>NO HEATMAP</span>
                </div>
              )}
              <div style={{ width: 64, height: 48, borderRadius: 7, background: C.bg1, border: `1.5px dashed ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
                <Icon name="plus" size={18} color={C.faint} />
              </div>
              <div style={{ flex: 1 }} />
              <button className="btn-ghost" style={{ fontSize: 11 }} onClick={() => navigate("/detection")}>← New Scan</button>
            </div>
          </div>

          {/* AI Findings */}
          {findings && (
            <div className="card fadeUp2" style={{ marginTop: 16, borderLeft: `3px solid ${DRC[lvl]}` }}>
              <div style={{ fontSize: 11, color: DRC[lvl], fontWeight: 700, letterSpacing: .8, textTransform: "uppercase", marginBottom: 8 }}>AI Findings</div>
              <p style={{ fontSize: 13, color: C.sub, lineHeight: 1.7, margin: 0 }}>{findings}</p>
              {recommendation && (
                <div style={{ marginTop: 10, padding: "8px 12px", background: C.bg1, borderRadius: 7, fontSize: 12, color: C.muted, borderLeft: `2px solid ${C.accent}` }}>
                  <strong style={{ color: C.primary }}>Recommendation:</strong> {recommendation}
                </div>
              )}
            </div>
          )}

          {/* Clinical Notes — placed below AI Findings to fill left panel space */}
          <ClinicalNotesBox patientId={result?.patient_id} initialNotes={result?.findings_note || ""} accentColor={DRC[lvl]} />
        </div>

        {/* ── Right: AI Summary panel ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card fadeUp1" style={{ border: `1px solid ${DRC[lvl]}25` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Icon name="activity" size={16} color={C.primary} />
                <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>AI Diagnostic Summary</span>
              </div>
              <span style={{ padding: "3px 10px", borderRadius: 20, background: C.pale, color: C.accent, fontSize: 9, fontWeight: 700, letterSpacing: .8 }}>ANALYSIS COMPLETE</span>
            </div>

            <div style={{ display: "flex", justifyContent: "center", marginBottom: 18 }}>
              <ConfidenceDonut confidence={confidence} color={DRC[lvl]} size={120} />
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: C.sub, fontWeight: 600 }}>Risk Assessment</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: DRC[lvl] }}>{RISK_LBL[lvl]}</span>
              </div>
              <div style={{ height: 8, background: C.bg2, borderRadius: 4, overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${RISK[lvl]}%`, background: `linear-gradient(90deg,#059669,${DRC[lvl]})`, borderRadius: 4, transition: "width .6s ease" }} />
              </div>
              <p style={{ fontSize: 11, color: C.muted, marginTop: 8, lineHeight: 1.5 }}>
                System indicates signs of <strong style={{ color: C.text }}>{DR[lvl]}</strong>. {recommendation?.split(".")[0]}.
              </p>
            </div>

            {lesions.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
                {lesions.map((l, i) => (
                  <span key={i} style={{ padding: "3px 10px", background: i === 0 ? `${C.red}12` : `${C.amberMid}12`, color: i === 0 ? C.red : C.amberMid, border: `1px solid ${i === 0 ? C.red : C.amberMid}30`, borderRadius: 20, fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                    <Icon name="warning" size={10} color={i === 0 ? C.red : C.amberMid} /> {l}
                  </span>
                ))}
                <span style={{ padding: "3px 10px", background: C.bg1, color: C.muted, border: `1px solid ${C.border}`, borderRadius: 20, fontSize: 11, fontWeight: 500 }}>No Exudates</span>
              </div>
            )}


            {validated && validationData ? (
              /* ── Doctor Stamp ── */
              <div style={{ width: "100%", borderRadius: 12, border: `2px solid ${C.primary}`, overflow: "hidden" }}>
                {/* Stamp header */}
                <div style={{ background: C.primary, padding: "8px 14px", display: "flex", alignItems: "center", gap: 8 }}>
                  <Icon name="check" size={14} color="#fff" />
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", letterSpacing: 0.5 }}>REPORT VALIDATED &amp; SIGNED</span>
                </div>
                {/* Stamp body */}
                <div style={{ background: C.pale, padding: "14px", display: "flex", gap: 14, alignItems: "stretch" }}>
                  {/* Details */}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 9, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>Validated By</div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.primary, marginBottom: 2 }}>{validationData.validated_by}</div>
                    <div style={{ fontSize: 11, color: C.sub }}>License: {validationData.license}</div>
                    <div style={{ fontSize: 11, color: C.sub }}>{validationData.hospital}</div>
                    <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>Signed: {validationData.validated_at}</div>
                  </div>
                  {/* Circular stamp mark */}
                  <div style={{
                    width: 72, height: 72, borderRadius: "50%", border: `3px solid ${C.primary}`,
                    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                    flexShrink: 0, background: "#fff",
                  }}>
                    <span style={{ fontSize: 24, color: C.primary, fontWeight: 900, lineHeight: 1 }}>✓</span>
                    <span style={{ fontSize: 7, fontWeight: 800, color: C.primary, letterSpacing: 0.8, textTransform: "uppercase" }}>VALIDATED</span>
                  </div>
                </div>
                <div style={{ background: C.pale, borderTop: `1px solid ${C.paleDeep}`, padding: "6px 14px" }}>
                  <span style={{ fontSize: 10, color: C.muted }}>This stamp will appear on the exported PDF and patient email.</span>
                </div>
              </div>
            ) : validated ? (
              <div style={{ width: "100%", padding: "12px", borderRadius: 10, background: C.pale, border: `1px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <Icon name="check" size={15} color={C.accent} />
                <span style={{ fontSize: 14, fontWeight: 700, color: C.accent }}>Report Signed &amp; Validated</span>
              </div>
            ) : (
              <div>
                {!scanId && (
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 8, padding: "8px 10px", background: C.bg1, borderRadius: 8, border: `1px solid ${C.border}` }}>
                    Save the scan first before validating.
                  </div>
                )}
                <button className="btn-amber" style={{ width: "100%", padding: "12px" }}
                  onClick={handleValidate} disabled={validating || !scanId}>
                  <Icon name="check" size={15} color="#fff" />
                  {validating ? "Signing…" : "Validate & Sign Report"}
                </button>
              </div>
            )}
          </div>

          {/* Blindness Risk Assessment */}
          <BlindnessRiskCard lvl={lvl} />

          {/* Suggested Next Steps */}
          <div className="card fadeUp4" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "11px 16px", borderBottom: `1px solid ${C.border}`, fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: .9, textTransform: "uppercase" }}>
              Suggested Next Steps
            </div>

            {/* View Patient Profile */}
            {result?.patient_id && onViewPatient && (
              <div
                onClick={async () => {
                  const patient = await api.get(`/api/patients/${result.patient_id}`)
                  if (patient?.id) onViewPatient(patient)
                }}
                style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", borderBottom: `1px solid ${C.border}`, background: `${C.primary}06` }}
                onMouseOver={e => e.currentTarget.style.background = C.bg1}
                onMouseOut={e => e.currentTarget.style.background = `${C.primary}06`}
              >
                <div style={{ width: 30, height: 30, borderRadius: 8, background: `${C.primary}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon name="user" size={14} color={C.primary} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>View Patient Profile</div>
                  <div style={{ fontSize: 11, color: C.muted }}>See full history, past scans &amp; records</div>
                </div>
                <Icon name="chevRight" size={14} color={C.primary} />
              </div>
            )}

            <div
              onClick={() => setEmailOpen(true)}
              style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer", borderBottom: `1px solid ${C.border}` }}
              onMouseOver={e => e.currentTarget.style.background = C.bg1}
              onMouseOut={e => e.currentTarget.style.background = ""}
            >
              <div style={{ width: 30, height: 30, borderRadius: 8, background: `${C.primary}12`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Icon name="mail" size={14} color={C.primary} />
              </div>
              <span style={{ fontSize: 13, color: C.sub, flex: 1 }}>Email Patient Result</span>
              <Icon name="chevRight" size={14} color={C.faint} />
            </div>
            <div
              onClick={() => setConsultOpen(true)}
              style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
              onMouseOver={e => e.currentTarget.style.background = C.bg1}
              onMouseOut={e => e.currentTarget.style.background = ""}
            >
              <div style={{ width: 30, height: 30, borderRadius: 8, background: `${C.primary}12`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Icon name="share2" size={14} color={C.primary} />
              </div>
              <span style={{ fontSize: 13, color: C.sub, flex: 1 }}>Consult Specialist</span>
              <Icon name="chevRight" size={14} color={C.faint} />
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
