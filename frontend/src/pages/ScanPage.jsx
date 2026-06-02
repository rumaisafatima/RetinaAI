import { useState, useEffect, useRef } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C } from "../theme.js"
import { Spinner, Alert } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

const STEPS = [
  "Loading classification model",
  "Preprocessing fundus image",
  "Running PyTorch inference",
  "Generating Grad-CAM heatmap",
  "Compiling clinical report",
]

export default function ScanPage({ onResult }) {
  const { navigate }    = useRouter()
  const { user }        = useAuth()
  const PHYSICIANS = [
    "Dr. Ayesha Siddiqui",
    "Dr. Usman Tariq",
    "Dr. Fatima Noor",
    "Dr. Bilal Raza",
    "Dr. Sara Malik",
  ]

  const [patients, setPatients]     = useState([])
  const [selectedPid, setSelectedPid] = useState("")
  const [mode, setMode]             = useState("existing")
  const [newPat, setNewPat]         = useState({ name:"", age:"", gender:"Male", blood_pressure:"", blood_sugar:"", notes:"" })
  const [doctor, setDoctor]         = useState(PHYSICIANS[0])
  const [doctorCustom, setDoctorCustom] = useState("")
  const [file, setFile]             = useState(null)
  const [img, setImg]               = useState(null)
  const [eyeSide, setEyeSide]       = useState("OS") // OS = left, OD = right
  const [analyzing, setAnalyzing]   = useState(false)
  const [prog, setProg]             = useState(0)
  const [step, setStep]             = useState(0)
  const [err, setErr]               = useState("")
  const [drag, setDrag]             = useState(false)
  const fileRef = useRef(null)
  const canCreate = ["ophthalmologist","optometrist"].includes(user?.role)

  useEffect(() => {
    api.get("/api/patients?limit=200").then(d => {
      if (Array.isArray(d)) { setPatients(d); if (d.length > 0) setSelectedPid(d[0].id) }
    })
  }, [])

  const loadFile = f => {
    if (!f?.type?.startsWith("image/")) return
    setFile(f)
    const r = new FileReader()
    r.onload = e => setImg(e.target.result)
    r.readAsDataURL(f)
  }

  const analyze = async () => {
    if (!img || !file) { setErr("Please select a retinal fundus image first"); return }
    setErr(""); setAnalyzing(true); setProg(0); setStep(0)

    for (let i = 0; i < STEPS.length; i++) {
      setStep(i)
      for (let p = (i / STEPS.length) * 100; p < ((i + 1) / STEPS.length) * 100; p += 3) {
        await new Promise(r => setTimeout(r, 60))
        setProg(Math.min(p, 95))
      }
    }

    const doctorName = doctor === "Other" ? (doctorCustom.trim() || "Other") : doctor

    let pid = selectedPid
    if (mode === "new" && canCreate) {
      if (!newPat.name || !newPat.name.trim()) { setErr("Patient name cannot be blank"); setAnalyzing(false); return }
      const np = await api.post("/api/patients", {
        name: newPat.name, age: parseInt(newPat.age) || 0,
        gender: newPat.gender, blood_pressure: newPat.blood_pressure,
        blood_sugar: parseFloat(newPat.blood_sugar) || 0, notes: newPat.notes,
        doctor: doctorName,
      })
      if (np?._error) { setErr(np._error); setAnalyzing(false); return }
      if (np?.id) pid = np.id
    }

    if (!pid) { setErr("Please select or create a patient"); setAnalyzing(false); return }
    const fd = new FormData()
    fd.append("patient_id", pid)
    fd.append("file", file)
    const res = await api.postForm("/api/scans/analyze", fd)
    setProg(100)
    await new Promise(r => setTimeout(r, 300))
    setAnalyzing(false)
    if (res?._error) { setErr(res._error); return }
    if (res?.dr_level === undefined) { setErr("Scan analysis failed. Please try again."); return }

    // heatmap_image_url from backend is a relative GridFS path (/api/scans/gridfs/...)
    // The gridfs endpoint is public — make it absolute so <img src> resolves correctly
    const heatmapUrl = res.heatmap_image_url
      ? (res.heatmap_image_url.startsWith("http")
          ? res.heatmap_image_url
          : `http://localhost:8000${res.heatmap_image_url}`)
      : null

    onResult({ ...res, image: img, heatmap_image_url: heatmapUrl, eyeSide })
    navigate("/result")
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
        <div style={{ position:"relative", textAlign:"left" }}>
          <div style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4 }}>
            Fundus Image Upload
          </div>
          <div style={{ fontSize:13, color:"rgba(255,255,255,.75)" }}>
            Prepare a high-quality retinal scan for AI analysis. Ensure the macular region is centred and free from glare artifacts.
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 22 }}>

        {/* ── Left column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

          {/* Patient Identifier + Eye Selection */}
          <div className="card fadeUp">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: canCreate ? 14 : 0 }}>

              {/* Patient identifier */}
              <div>
                <label className="lbl">Patient Identifier</label>
                {mode === "existing" ? (
                  <select className="inp" value={selectedPid} onChange={e => setSelectedPid(e.target.value)}>
                    {patients.length === 0 && <option value="">No patients yet</option>}
                    {patients.map(p => (
                      <option key={p.id} value={p.id}>{p.name} · {p.age}y</option>
                    ))}
                  </select>
                ) : (
                  <div className="inp" style={{ display:"flex", alignItems:"center", gap:8, color:C.faint, fontSize:12, background:C.bg1, cursor:"default" }}>
                    <span style={{ fontSize:16, lineHeight:1 }}>＋</span>
                    Auto-assigned on registration
                  </div>
                )}
              </div>

              {/* Eye Selection */}
              <div>
                <label className="lbl">Eye Selection</label>
                <div style={{ display: "flex", borderRadius: 9, overflow: "hidden", border: `1.5px solid ${C.border}`, height: 42 }}>
                  {[["OS","Left Eye"],["OD","Right Eye"]].map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => setEyeSide(val)}
                      style={{
                        flex: 1, border: "none", fontSize: 12, fontWeight: 600, cursor: "pointer",
                        background: eyeSide === val ? C.primary : "transparent",
                        color: eyeSide === val ? "#fff" : C.muted,
                        transition: "all .18s",
                      }}
                    >
                      {label} <span style={{ fontSize:10, opacity:.75 }}>({val})</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Doctor */}
            <div style={{ marginTop: 14 }}>
              <label className="lbl">Attending Doctor</label>
              <select
                className="inp"
                value={doctor}
                onChange={e => { setDoctor(e.target.value); if (e.target.value !== "Other") setDoctorCustom("") }}
              >
                {PHYSICIANS.map(p => <option key={p} value={p}>{p}</option>)}
                <option value="Other">Other (specify…)</option>
              </select>
              {doctor === "Other" && (
                <input
                  className="inp"
                  placeholder="Type doctor's full name"
                  value={doctorCustom}
                  onChange={e => setDoctorCustom(e.target.value)}
                  style={{ marginTop: 8 }}
                />
              )}
            </div>

            {/* New / Existing toggle */}
            {canCreate && (
              <div>
                <label className="lbl">Patient Mode</label>
                <div style={{ display: "flex", borderRadius: 8, overflow: "hidden", border: `1px solid ${C.border}` }}>
                  {["existing","new"].map(m => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      style={{
                        flex: 1, padding: "8px", fontSize: 12, fontWeight: 600,
                        background: mode === m ? C.primary : "transparent",
                        color: mode === m ? "#fff" : C.muted,
                        border: "none", cursor: "pointer", transition: "all .18s",
                      }}
                    >
                      {m === "existing" ? "Existing Patient" : "Register New"}
                    </button>
                  ))}
                </div>

                {mode === "new" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      <div><label className="lbl">Full Name *</label><input className="inp" placeholder="Patient full name" value={newPat.name} onChange={e=>setNewPat({...newPat,name:e.target.value})}/></div>
                      <div><label className="lbl">Age *</label><input className="inp" type="number" placeholder="Age" value={newPat.age} onChange={e=>setNewPat({...newPat,age:e.target.value})}/></div>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                      <div>
                        <label className="lbl">Gender</label>
                        <select className="inp" value={newPat.gender} onChange={e=>setNewPat({...newPat,gender:e.target.value})}>
                          <option>Male</option><option>Female</option>
                        </select>
                      </div>
                      <div><label className="lbl">Blood Pressure</label><input className="inp" placeholder="130/85" value={newPat.blood_pressure} onChange={e=>setNewPat({...newPat,blood_pressure:e.target.value})}/></div>
                      <div><label className="lbl">Blood Sugar</label><input className="inp" type="number" placeholder="mg/dL" value={newPat.blood_sugar} onChange={e=>setNewPat({...newPat,blood_sugar:e.target.value})}/></div>
                    </div>
                    <div><label className="lbl">Clinical Notes</label><textarea className="inp" rows={2} placeholder="Pre-existing conditions…" value={newPat.notes} onChange={e=>setNewPat({...newPat,notes:e.target.value})} style={{resize:"vertical"}}/></div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Drop zone */}
          <div className="card fadeUp1" style={{ padding: 0, overflow: "hidden" }}>
            <div
              onClick={() => !img && fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDrag(true) }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); loadFile(e.dataTransfer.files[0]) }}
              style={{
                minHeight: 220, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
                border: `2px dashed ${drag ? C.accent : img ? C.border : C.borderHi}`,
                borderRadius: 12,
                background: drag ? C.pale : img ? "#000" : C.bg1,
                cursor: img ? "default" : "pointer",
                overflow: "hidden", position: "relative", transition: "all .2s",
              }}
            >
              {img ? (
                <img src={img} alt="Fundus" style={{ width: "100%", maxHeight: 240, objectFit: "contain", display: "block" }}/>
              ) : (
                <div style={{ textAlign: "center", padding: 32 }}>
                  <div style={{ marginBottom: 14, color: C.faint }}><Icon name="camera" size={38} color={C.faint}/></div>
                  <div style={{ fontWeight: 700, color: C.sub, fontSize: 15, marginBottom: 6 }}>Drop your Fundus image here</div>
                  <div style={{ color: C.muted, fontSize: 12, marginBottom: 16 }}>or browse local files to start analysis</div>
                  <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                    {["JPEG/PNG","Min 1024px","Recent Uploads"].map(t => (
                      <span key={t} style={{ padding: "4px 10px", background: C.bg2, borderRadius: 20, fontSize: 11, color: C.muted, border: `1px solid ${C.border}` }}>{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {img && (
                <button
                  onClick={e => { e.stopPropagation(); setImg(null); setFile(null) }}
                  style={{ position: "absolute", top: 10, right: 10, background: "rgba(0,0,0,.55)", border: "none", color: "#fff", borderRadius: "50%", width: 28, height: 28, cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}
                >✕</button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => loadFile(e.target.files[0])}/>

            {/* File info strip */}
            <div style={{ padding: "11px 16px", borderTop: `1px solid ${C.border}`, background: C.bg1, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 48 }}>
              {!img
                ? <span style={{ fontSize: 12, color: C.faint }}>No image selected for preview</span>
                : <span style={{ fontSize: 12, color: C.accent, fontWeight: 600 }}>✓ {file?.name} · {(file?.size/1024).toFixed(0)} KB · {eyeSide === "OS" ? "Left Eye (OS)" : "Right Eye (OD)"}</span>
              }
            </div>
          </div>
        </div>

        {/* ── Right column ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

          {/* Upload Guidelines */}
          <div className="card fadeUp2" style={{ background: C.primary, border: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
              <Icon name="info" size={15} color="rgba(255,255,255,.8)"/>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#fff" }}>Upload Guidelines</span>
            </div>
            {[
              ["1","Resolution","Minimum 1024×1024 px. 4K recommended for deep learning precision."],
              ["2","Colour Profile","Standard sRGB. Avoid heavy filters or post-processing contrast adjustments."],
              ["3","File Type","JPEG, PNG, TIFF or BMP. Lossless formats yield better AI accuracy."],
            ].map(([n, title, desc]) => (
              <div key={n} style={{ display: "flex", gap: 12, marginBottom: 14 }}>
                <div style={{ width: 22, height: 22, borderRadius: 6, background: "rgba(255,255,255,.18)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "#fff", flexShrink: 0 }}>{n}</div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#fff", marginBottom: 2 }}>{title}</div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,.68)", lineHeight: 1.6 }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Sample Scan */}
          <div className="card fadeUp3" style={{ padding: 0, overflow: "hidden" }}>
            <div style={{ padding: "11px 16px", borderBottom: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>Sample Good Scan</span>
            </div>
            <div style={{ background: "#0d0d0d", padding: 12, display: "flex", justifyContent: "center", alignItems: "center", minHeight: 120 }}>
              <div style={{ width: 100, height: 100, borderRadius: "50%", background: "radial-gradient(circle at 38% 38%, #8B4513, #FF6B00, #FF8C00, #8B4513, #2D1B00)", border: "2px solid #333", position: "relative", overflow: "hidden", flexShrink: 0 }}>
                <div style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "radial-gradient(circle at 70% 28%, rgba(255,255,200,.42), transparent 50%)" }}/>
                <div style={{ position: "absolute", top: "34%", left: "55%", width: 18, height: 18, borderRadius: "50%", background: "#FFE599", opacity: .8 }}/>
              </div>
            </div>
            <div style={{ padding: "9px 16px", background: C.bg1, display: "flex", alignItems: "center", gap: 6 }}>
              <Icon name="check" size={13} color={C.accent}/>
              <span style={{ fontSize: 11, color: C.muted }}>Correct Illumination &amp; Focus</span>
            </div>
          </div>

          {/* Analysis progress */}
          {analyzing && (
            <div className="card fadeUp4" style={{ background: C.pale, border: `1px solid ${C.paleDeep}` }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: C.primary, marginBottom: 10 }}>{STEPS[step]}</div>
              <div style={{ height: 6, background: C.bg2, borderRadius: 3, overflow: "hidden", marginBottom: 8 }}>
                <div style={{ height: "100%", width: `${prog}%`, background: `linear-gradient(90deg,${C.accent},${C.primary})`, borderRadius: 3, transition: "width .3s ease" }}/>
              </div>
              <div style={{ fontSize: 11, color: C.muted }}>{Math.round(prog)}% complete</div>
            </div>
          )}

          {err && <Alert msg={err}/>}

          {/* CTA */}
          <button
            className="btn-primary"
            onClick={analyze}
            disabled={!img || analyzing}
            style={{ padding: "13px", fontSize: 15, borderRadius: 10, width: "100%", marginTop: "auto" }}
          >
            {analyzing ? <Spinner size={18} color="#fff"/> : <Icon name="scan" size={17} color="#fff"/>}
            {analyzing ? "Analysing…" : "Start AI Analysis"}
          </button>
          {!analyzing && (
            <div style={{ textAlign: "center", fontSize: 11, color: C.faint }}>
              Analysis typically completes in &lt;15 seconds
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
