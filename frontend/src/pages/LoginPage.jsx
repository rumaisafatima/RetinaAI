import { useState } from "react"
import { useRouter, useAuth } from "../components/Shell.jsx"
import { C } from "../theme.js"
import { Spinner, Alert } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

export default function LoginPage() {
  const { navigate }  = useRouter()
  const { login }     = useAuth()
  const [f, setF]     = useState({ email: "", password: "" })
  const [err, setErr] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPwd, setShowPwd] = useState(false)

  // ── Forgot Password modal state ──────────────────────────────────────────
  const [fpOpen,    setFpOpen]    = useState(false)
  const [fpEmail,   setFpEmail]   = useState("")
  const [fpNew,     setFpNew]     = useState("")
  const [fpConfirm, setFpConfirm] = useState("")
  const [fpCode,    setFpCode]    = useState("")
  const [fpStep,    setFpStep]    = useState("check")   // "check" | "admin-reset" | "not-admin"
  const [fpLoading, setFpLoading] = useState(false)
  const [fpMsg,     setFpMsg]     = useState({ type:"", text:"" })
  const [supOpen,   setSupOpen]   = useState(false)

  const openFP = () => {
    setFpOpen(true); setFpEmail(""); setFpNew(""); setFpConfirm(""); setFpCode("")
    setFpStep("check"); setFpMsg({ type:"", text:"" })
  }
  const closeFP = () => setFpOpen(false)

  // Step 1: check if the email belongs to a hospital_admin
  const checkRole = async () => {
    if (!fpEmail.trim()) { setFpMsg({ type:"err", text:"Please enter your email address." }); return }
    setFpLoading(true); setFpMsg({ type:"", text:"" })
    const res = await api.post("/api/auth/check-role", { email: fpEmail.trim() })
    setFpLoading(false)
    if (!res || res._error) { setFpMsg({ type:"err", text:"No account found with that email." }); return }
    if (res.role === "hospital_admin") {
      setFpStep("admin-reset")
    } else {
      setFpStep("not-admin")
    }
  }

  // Step 2 (admin only): submit new password
  const submitReset = async () => {
    if (!fpCode.trim())          { setFpMsg({ type:"err", text:"Please enter the verification code sent to your email (or printed in console)." }); return }
    if (fpNew.length < 8)        { setFpMsg({ type:"err", text:"Password must be at least 8 characters." }); return }
    if (fpNew !== fpConfirm)     { setFpMsg({ type:"err", text:"Passwords do not match." }); return }
    setFpLoading(true); setFpMsg({ type:"", text:"" })
    const res = await api.post("/api/auth/admin-reset-password", { email: fpEmail.trim(), new_password: fpNew, code: fpCode.trim() })
    setFpLoading(false)
    if (!res || res._error) { setFpMsg({ type:"err", text: res?._error || "Reset failed. Please try again." }); return }
    setFpMsg({ type:"ok", text:"Password updated successfully. You can now log in." })
    setTimeout(() => closeFP(), 2200)
  }

  const go = async () => {
    if (!f.email || !f.password) { setErr("Please enter your Clinician ID and password"); return }
    setLoading(true); setErr("")
    const res = await api.post("/api/auth/login", { email: f.email, password: f.password })
    setLoading(false)
    if (res?._error) { setErr(res._error); return }
    if (res?.access_token) {
      localStorage.setItem("ra_token", res.access_token)
      login(res.user)
      navigate(res.user.role === "hospital_admin" ? "/admin" : "/dashboard")
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: C.bg }}>

      {/* ── Left: Medical / Retina illustration panel ────────── */}
      <div style={{ flex: "0 0 50%", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        {/* Deep medical gradient */}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(160deg,#0D3D2B 0%,#1B4332 30%,#163829 55%,#0A2418 75%,#071D11 100%)" }} />
        {/* Ambient glow behind eye */}
        <div style={{ position: "absolute", top: "8%", left: "50%", transform: "translateX(-50%)", width: 340, height: 340, borderRadius: "50%", background: "radial-gradient(circle, rgba(64,145,108,.28) 0%, transparent 70%)" }} />

        {/* ── Main medical SVG illustration ── */}
        <svg viewBox="0 0 500 700" preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }}>

          {/* ── RETINAL EYE SCAN ── */}
          {/* Outer eye shape */}
          <ellipse cx="250" cy="195" rx="195" ry="98" fill="none" stroke="rgba(116,198,157,.13)" strokeWidth="1.5"/>
          <ellipse cx="250" cy="195" rx="175" ry="88" fill="none" stroke="rgba(116,198,157,.08)" strokeWidth="1"/>

          {/* Scanning rings — retinal topography */}
          <circle cx="250" cy="195" r="140" fill="none" stroke="rgba(116,198,157,.10)" strokeWidth="1" strokeDasharray="6 6"/>
          <circle cx="250" cy="195" r="110" fill="none" stroke="rgba(116,198,157,.14)" strokeWidth="1" strokeDasharray="5 5"/>
          <circle cx="250" cy="195" r="82"  fill="none" stroke="rgba(116,198,157,.20)" strokeWidth="1.2" strokeDasharray="4 5"/>
          <circle cx="250" cy="195" r="57"  fill="none" stroke="rgba(116,198,157,.28)" strokeWidth="1.5"/>
          <circle cx="250" cy="195" r="35"  fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="1.5"/>

          {/* Iris */}
          <circle cx="250" cy="195" r="55" fill="rgba(27,67,50,.55)" stroke="rgba(116,198,157,.5)" strokeWidth="2"/>
          {/* Iris texture — radial lines */}
          <line x1="250" y1="140" x2="250" y2="155" stroke="rgba(116,198,157,.4)" strokeWidth="1"/>
          <line x1="250" y1="235" x2="250" y2="250" stroke="rgba(116,198,157,.4)" strokeWidth="1"/>
          <line x1="195" y1="195" x2="210" y2="195" stroke="rgba(116,198,157,.4)" strokeWidth="1"/>
          <line x1="290" y1="195" x2="305" y2="195" stroke="rgba(116,198,157,.4)" strokeWidth="1"/>
          <line x1="211" y1="156" x2="221" y2="166" stroke="rgba(116,198,157,.3)" strokeWidth="1"/>
          <line x1="279" y1="224" x2="289" y2="234" stroke="rgba(116,198,157,.3)" strokeWidth="1"/>
          <line x1="289" y1="156" x2="279" y2="166" stroke="rgba(116,198,157,.3)" strokeWidth="1"/>
          <line x1="211" y1="224" x2="221" y2="234" stroke="rgba(116,198,157,.3)" strokeWidth="1"/>

          {/* Pupil */}
          <circle cx="250" cy="195" r="24" fill="rgba(7,29,17,.85)" stroke="rgba(255,255,255,.28)" strokeWidth="1.5"/>
          {/* Pupil highlight */}
          <circle cx="243" cy="188" r="5" fill="rgba(255,255,255,.18)"/>

          {/* Retinal blood vessels — branching from optic disc */}
          <path d="M250 195 Q230 180 200 165 Q175 152 155 145" fill="none" stroke="rgba(116,198,157,.35)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M200 165 Q190 155 178 148" fill="none" stroke="rgba(116,198,157,.25)" strokeWidth="1" strokeLinecap="round"/>
          <path d="M200 165 Q195 175 188 182" fill="none" stroke="rgba(116,198,157,.22)" strokeWidth="1" strokeLinecap="round"/>
          <path d="M250 195 Q270 178 295 162 Q318 148 340 142" fill="none" stroke="rgba(116,198,157,.35)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M295 162 Q305 155 315 160" fill="none" stroke="rgba(116,198,157,.22)" strokeWidth="1" strokeLinecap="round"/>
          <path d="M250 195 Q238 215 222 232 Q208 248 195 258" fill="none" stroke="rgba(116,198,157,.3)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M222 232 Q214 242 205 248" fill="none" stroke="rgba(116,198,157,.2)" strokeWidth="1" strokeLinecap="round"/>
          <path d="M250 195 Q265 218 278 238 Q290 255 300 265" fill="none" stroke="rgba(116,198,157,.3)" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M278 238 Q285 248 292 252" fill="none" stroke="rgba(116,198,157,.2)" strokeWidth="1" strokeLinecap="round"/>

          {/* AI scan beam — horizontal sweep */}
          <line x1="55" y1="195" x2="445" y2="195" stroke="rgba(116,198,157,.18)" strokeWidth="1" strokeDasharray="3 10"/>
          <line x1="250" y1="50"  x2="250" y2="340" stroke="rgba(116,198,157,.12)" strokeWidth="1" strokeDasharray="3 10"/>

          {/* ── AI DATA POINTS — diagnostic grid ── */}
          {[60,100,140,180,220,260,300,340,380,420].map(x =>
            [80,120,160].map(y => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="rgba(116,198,157,.22)"/>
            ))
          )}
          {/* Highlighted data nodes */}
          <circle cx="160" cy="120" r="4" fill="rgba(116,198,157,.5)"/>
          <circle cx="340" cy="140" r="4" fill="rgba(116,198,157,.5)"/>
          <circle cx="100" cy="160" r="3" fill="rgba(255,255,255,.3)"/>
          <circle cx="400" cy="155" r="3" fill="rgba(255,255,255,.3)"/>

          {/* ── HOSPITAL BUILDING SILHOUETTE ── */}
          {/* Main building */}
          <rect x="165" y="490" width="170" height="130" fill="rgba(7,29,17,.8)" rx="3"/>
          {/* Building windows grid */}
          <rect x="180" y="505" width="18" height="14" rx="2" fill="rgba(116,198,157,.3)"/>
          <rect x="205" y="505" width="18" height="14" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="230" y="505" width="18" height="14" rx="2" fill="rgba(116,198,157,.45)"/>
          <rect x="255" y="505" width="18" height="14" rx="2" fill="rgba(116,198,157,.2)"/>
          <rect x="280" y="505" width="18" height="14" rx="2" fill="rgba(116,198,157,.35)"/>
          <rect x="180" y="528" width="18" height="14" rx="2" fill="rgba(116,198,157,.2)"/>
          <rect x="205" y="528" width="18" height="14" rx="2" fill="rgba(116,198,157,.4)"/>
          <rect x="230" y="528" width="18" height="14" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="255" y="528" width="18" height="14" rx="2" fill="rgba(116,198,157,.35)"/>
          <rect x="280" y="528" width="18" height="14" rx="2" fill="rgba(116,198,157,.2)"/>
          <rect x="180" y="551" width="18" height="14" rx="2" fill="rgba(116,198,157,.3)"/>
          <rect x="205" y="551" width="18" height="14" rx="2" fill="rgba(116,198,157,.2)"/>
          <rect x="230" y="551" width="18" height="14" rx="2" fill="rgba(116,198,157,.4)"/>
          <rect x="255" y="551" width="18" height="14" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="280" y="551" width="18" height="14" rx="2" fill="rgba(116,198,157,.3)"/>
          {/* Main entrance */}
          <rect x="228" y="580" width="44" height="40" rx="2" fill="rgba(116,198,157,.15)"/>
          {/* Hospital cross on building */}
          <rect x="244" y="462" width="12" height="32" rx="2" fill="rgba(255,255,255,.5)"/>
          <rect x="234" y="472" width="32" height="12" rx="2" fill="rgba(255,255,255,.5)"/>

          {/* Side wings */}
          <rect x="95"  y="530" width="70" height="90" fill="rgba(7,29,17,.65)" rx="3"/>
          <rect x="335" y="530" width="70" height="90" fill="rgba(7,29,17,.65)" rx="3"/>
          {/* Wing windows */}
          <rect x="108" y="545" width="14" height="12" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="128" y="545" width="14" height="12" rx="2" fill="rgba(116,198,157,.3)"/>
          <rect x="108" y="564" width="14" height="12" rx="2" fill="rgba(116,198,157,.2)"/>
          <rect x="128" y="564" width="14" height="12" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="348" y="545" width="14" height="12" rx="2" fill="rgba(116,198,157,.3)"/>
          <rect x="368" y="545" width="14" height="12" rx="2" fill="rgba(116,198,157,.2)"/>
          <rect x="348" y="564" width="14" height="12" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="368" y="564" width="14" height="12" rx="2" fill="rgba(116,198,157,.3)"/>

          {/* ── DOCTOR SILHOUETTE (left) ── */}
          {/* Head */}
          <circle cx="88" cy="456" r="16" fill="rgba(255,255,255,.15)"/>
          {/* Body / white coat */}
          <path d="M68 474 Q66 520 88 525 Q110 520 108 474 Q98 470 88 470 Q78 470 68 474Z" fill="rgba(255,255,255,.12)"/>
          {/* Stethoscope arc */}
          <path d="M78 482 Q72 495 76 505 Q80 510 85 508" fill="none" stroke="rgba(116,198,157,.45)" strokeWidth="1.8" strokeLinecap="round"/>
          {/* Clipboard */}
          <rect x="95" y="484" width="16" height="20" rx="2" fill="rgba(116,198,157,.3)"/>
          <line x1="98" y1="490" x2="108" y2="490" stroke="rgba(255,255,255,.35)" strokeWidth="1"/>
          <line x1="98" y1="495" x2="108" y2="495" stroke="rgba(255,255,255,.25)" strokeWidth="1"/>
          <line x1="98" y1="500" x2="104" y2="500" stroke="rgba(255,255,255,.2)" strokeWidth="1"/>

          {/* ── PATIENT SILHOUETTE (right, seated) ── */}
          {/* Head */}
          <circle cx="412" cy="460" r="15" fill="rgba(255,255,255,.12)"/>
          {/* Body seated */}
          <path d="M397 476 Q395 510 412 514 Q429 510 427 476 Q420 472 412 472 Q404 472 397 476Z" fill="rgba(255,255,255,.10)"/>
          {/* Chin rest / eye exam equipment suggestion */}
          <rect x="392" y="514" width="40" height="6" rx="2" fill="rgba(116,198,157,.25)"/>
          <rect x="406" y="520" width="12" height="18" rx="2" fill="rgba(116,198,157,.2)"/>

          {/* ── CONNECTION LINES — doctor ↔ eye ↔ patient ── */}
          <line x1="104" y1="456" x2="175" y2="210" stroke="rgba(116,198,157,.15)" strokeWidth="1" strokeDasharray="4 6"/>
          <line x1="396" y1="460" x2="325" y2="210" stroke="rgba(116,198,157,.15)" strokeWidth="1" strokeDasharray="4 6"/>

          {/* ── FLOATING MEDICAL CROSSES ── */}
          <rect x="56"  y="390" width="6" height="18" rx="1.5" fill="rgba(255,255,255,.2)"/>
          <rect x="49"  y="397" width="20" height="6"  rx="1.5" fill="rgba(255,255,255,.2)"/>
          <rect x="430" y="380" width="6" height="16" rx="1.5" fill="rgba(255,255,255,.18)"/>
          <rect x="424" y="386" width="18" height="6"  rx="1.5" fill="rgba(255,255,255,.18)"/>
          <rect x="138" y="420" width="5" height="14" rx="1.5" fill="rgba(116,198,157,.35)"/>
          <rect x="132" y="426" width="17" height="5"  rx="1.5" fill="rgba(116,198,157,.35)"/>
          <rect x="360" y="430" width="5" height="14" rx="1.5" fill="rgba(116,198,157,.3)"/>
          <rect x="354" y="436" width="17" height="5"  rx="1.5" fill="rgba(116,198,157,.3)"/>

          {/* Ground / base line */}
          <rect x="0" y="618" width="500" height="82" fill="rgba(7,29,17,.7)"/>
          <line x1="0" y1="618" x2="500" y2="618" stroke="rgba(116,198,157,.2)" strokeWidth="1"/>

        </svg>

        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: "35%", background: "linear-gradient(0deg, rgba(7,29,17,.85) 0%, rgba(7,29,17,.4) 60%, transparent 100%)" }} />

        <div style={{ position: "absolute", bottom: 18, left: 0, right: 0, textAlign: "center", color: "rgba(255,255,255,.32)", fontSize: 11 }}>
          © 2026 RetinaAI Clinical Solutions. Trusted by 4 Hospitals.
        </div>
      </div>

      {/* ── Right: Login form ──────────────────────────────── */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 48, background: C.card }}>
        <div style={{ width: "100%", maxWidth: 400 }} className="fadeIn">

          {/* Logo — centered, stacked */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 36 }}>
            <div style={{
              width: 56, height: 56, borderRadius: 14,
              background: C.pale, border: `1.5px solid ${C.paleDeep}`,
              display: "flex", alignItems: "center", justifyContent: "center",
              marginBottom: 14,
              boxShadow: "0 2px 12px rgba(27,67,50,.10)",
            }}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={C.primary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: C.primary, letterSpacing: "-0.6px", lineHeight: 1.1, marginBottom: 8 }}>RetinaAI</div>
            <p style={{ color: C.muted, fontSize: 13, lineHeight: 1.6, textAlign: "center", margin: 0 }}>
              Welcome back to the Clinical Suite.<br/>Please enter your credentials.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {/* Clinician ID (email) */}
            <div>
              <label className="lbl">Clinician ID</label>
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)" }}>
                  <Icon name="user" size={15} color={C.faint} />
                </div>
                <input
                  className="inp"
                  style={{ paddingLeft: 38 }}
                  type="email"
                  placeholder="Enter your medical ID"
                  value={f.email}
                  onChange={e => setF({ ...f, email: e.target.value })}
                  onKeyDown={e => e.key === "Enter" && go()}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                <label className="lbl" style={{ margin: 0 }}>Password</label>
                <button onClick={openFP} style={{ background: "none", border: "none", color: C.amber, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                  Forgot Password?
                </button>
              </div>
              <div style={{ position: "relative" }}>
                <div style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)" }}>
                  <Icon name="lock" size={15} color={C.faint} />
                </div>
                <input
                  className="inp"
                  style={{ paddingLeft: 38, paddingRight: 44 }}
                  type={showPwd ? "text" : "password"}
                  placeholder="••••••••"
                  value={f.password}
                  onChange={e => setF({ ...f, password: e.target.value })}
                  onKeyDown={e => e.key === "Enter" && go()}
                />
                <button
                  onClick={() => setShowPwd(!showPwd)}
                  style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: C.faint, cursor: "pointer", padding: 4, display: "flex", alignItems: "center" }}
                >
                  <Icon name={showPwd ? "eyeOff" : "eye"} size={15} color={C.faint} />
                </button>
              </div>
            </div>

            {err && <Alert msg={err} />}

            {/* Primary CTA */}
            <button
              className="btn-primary"
              onClick={go}
              disabled={loading}
              style={{ width: "100%", padding: "13px", fontSize: 15, borderRadius: 10, marginTop: 2 }}
            >
              {loading ? <Spinner size={18} color="#fff" /> : null}
              {loading ? "Signing in…" : "Log in to Dashboard →"}
            </button>

          </div>

          <div style={{ textAlign: "center", marginTop: 28, fontSize: 11, color: C.faint }}>
            © 2026 RetinaAI Clinical Solutions · Professional Use Only.
          </div>
        </div>
      </div>

      {/* ── Forgot Password Modal ──────────────────────────── */}
      {fpOpen && (
        <div style={{
          position:"fixed", inset:0, background:"rgba(0,0,0,.45)", zIndex:300,
          display:"flex", alignItems:"center", justifyContent:"center", padding:24,
        }} onClick={closeFP}>
          <div style={{
            background:"#fff", borderRadius:16, padding:32, width:"100%", maxWidth:420,
            boxShadow:"0 20px 60px rgba(0,0,0,.18)",
          }} onClick={e => e.stopPropagation()}>

            {/* Header */}
            <div style={{ position:"relative", textAlign:"center", marginBottom:20 }}>
              <div style={{ fontSize:17, fontWeight:800, color:C.text, marginBottom:4 }}>Forgot Password</div>
              <div style={{ fontSize:12, color:C.muted, lineHeight:1.5 }}>
                Password reset access depends on your account role.
              </div>
              <button onClick={closeFP} style={{ position:"absolute", top:0, right:0, background:"none", border:"none", cursor:"pointer", color:C.faint, fontSize:18, lineHeight:1, padding:0 }}>✕</button>
            </div>

            {/* Policy notice */}
            <div style={{
              background:C.bg1, border:`1px solid ${C.border}`, borderRadius:10,
              padding:"12px 14px", marginBottom:20,
            }}>
              <div style={{ fontSize:11, fontWeight:700, color:C.primary, textTransform:"uppercase", letterSpacing:.8, marginBottom:6 }}>
                Password Reset Policy
              </div>
              <div style={{ fontSize:12, color:C.sub, lineHeight:1.6 }}>
                <span style={{ fontWeight:600, color:C.primary }}>Hospital Administrators</span>: can reset their own password using this form.<br/>
                <span style={{ fontWeight:600, color:C.muted }}>Ophthalmologists, Optometrists, Technicians & Researchers</span>: must contact their hospital administrator to have their password reset. Once logged in, staff can change their password anytime from <span style={{ fontWeight:600 }}>Settings</span>.
              </div>
            </div>

            {/* Step: enter email */}
            {fpStep === "check" && (
              <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                <div>
                  <label className="lbl">Your Email Address</label>
                  <input
                    className="inp"
                    type="email"
                    placeholder="Enter your account email"
                    value={fpEmail}
                    onChange={e => setFpEmail(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && checkRole()}
                    autoFocus
                  />
                </div>
                {fpMsg.text && (
                  <div style={{ fontSize:12, color: fpMsg.type==="err" ? C.red : C.accent, fontWeight:500 }}>{fpMsg.text}</div>
                )}
                <button className="btn-primary" onClick={checkRole} disabled={fpLoading} style={{ width:"100%", padding:"11px", borderRadius:9, fontSize:13 }}>
                  {fpLoading ? <Spinner size={16} color="#fff"/> : "Continue →"}
                </button>
              </div>
            )}

            {/* Step: admin can reset their own password */}
            {fpStep === "admin-reset" && (
              <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 12px", background:"#F0FDF4", borderRadius:8, border:"1px solid #BBF7D0" }}>
                  <span style={{ fontSize:16 }}>✓</span>
                  <span style={{ fontSize:12, color:"#166534", fontWeight:600 }}>Administrator account verified. Set your new password below.</span>
                </div>
                <div>
                  <label className="lbl">Verification Code</label>
                  <input className="inp" type="text" placeholder="6-digit code (sent to email / printed in console)" value={fpCode} onChange={e => setFpCode(e.target.value)}/>
                </div>
                <div>
                  <label className="lbl">New Password</label>
                  <input className="inp" type="password" placeholder="Min. 8 characters" value={fpNew} onChange={e => setFpNew(e.target.value)}/>
                </div>
                <div>
                  <label className="lbl">Confirm New Password</label>
                  <input className="inp" type="password" placeholder="Re-enter new password" value={fpConfirm} onChange={e => setFpConfirm(e.target.value)} onKeyDown={e => e.key === "Enter" && submitReset()}/>
                </div>
                {fpMsg.text && (
                  <div style={{ fontSize:12, color: fpMsg.type==="err" ? C.red : "#166534", fontWeight:500 }}>{fpMsg.text}</div>
                )}
                <button className="btn-primary" onClick={submitReset} disabled={fpLoading} style={{ width:"100%", padding:"11px", borderRadius:9, fontSize:13 }}>
                  {fpLoading ? <Spinner size={16} color="#fff"/> : "Reset Password"}
                </button>
                <button onClick={() => setFpStep("check")} style={{ background:"none", border:"none", color:C.muted, fontSize:12, cursor:"pointer" }}>← Use a different email</button>
              </div>
            )}

            {/* Step: non-admin — contact admin message */}
            {fpStep === "not-admin" && (
              <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                <div style={{ padding:"16px", background:"#FFF7ED", borderRadius:10, border:"1px solid #FDE68A", textAlign:"center" }}>
                  <div style={{ fontSize:28, marginBottom:8 }}>🔒</div>
                  <div style={{ fontSize:13, fontWeight:700, color:C.amber, marginBottom:6 }}>
                    Password Reset Not Available Here
                  </div>
                  <div style={{ fontSize:12, color:C.sub, lineHeight:1.7 }}>
                    Your account type does not support self-service password reset.<br/>
                    Please <span style={{ fontWeight:700 }}>contact your Hospital Administrator</span> and ask them to reset your password from the Staff Management panel.<br/><br/>
                    Once your admin resets it, you can log in and change it anytime from <span style={{ fontWeight:700 }}>Settings → Change Password</span>.
                  </div>
                </div>
                <button className="btn-outline" onClick={closeFP} style={{ width:"100%", padding:"11px", borderRadius:9, fontSize:13 }}>
                  Close
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* ── Floating Support Button ───────────────────────────── */}
      <button
        onClick={() => setSupOpen(true)}
        style={{
          position:"fixed", bottom:24, right:24,
          background:"#fff", border:`1px solid ${C.border}`,
          borderRadius:8, padding:"8px 18px",
          display:"flex", alignItems:"center", gap:8,
          boxShadow:"0 4px 20px rgba(0,0,0,.10)", cursor:"pointer",
          fontSize:13, fontWeight:600, color:C.sub, zIndex:100,
          transition:"box-shadow .2s",
        }}
        onMouseEnter={e => e.currentTarget.style.boxShadow="0 6px 28px rgba(0,0,0,.16)"}
        onMouseLeave={e => e.currentTarget.style.boxShadow="0 4px 20px rgba(0,0,0,.10)"}
      >
        <Icon name="help" size={15} color={C.primary}/>
        Support &amp; Info
      </button>

      {/* ── Support / About Info Panel ────────────────────────── */}
      {supOpen && (
        <div style={{
          position:"fixed", inset:0, background:"rgba(0,0,0,.45)", zIndex:400,
          display:"flex", alignItems:"center", justifyContent:"center", padding:24,
        }} onClick={() => setSupOpen(false)}>
          <div style={{
            background:"#fff", borderRadius:12, width:"100%", maxWidth:560,
            maxHeight:"90vh", overflowY:"auto",
            boxShadow:"0 16px 48px rgba(0,0,0,.18)",
          }} onClick={e => e.stopPropagation()}>

            {/* Header band */}
            <div style={{
              background:"linear-gradient(135deg,#1B4332 0%,#2D6A4F 60%,#40916C 100%)",
              borderRadius:"12px 12px 0 0", padding:"24px 32px 20px",
              position:"relative", textAlign:"center",
            }}>
              <button onClick={() => setSupOpen(false)} style={{
                position:"absolute", top:14, right:14,
                background:"rgba(255,255,255,.15)", border:"none", borderRadius:6,
                width:28, height:28, display:"flex", alignItems:"center", justifyContent:"center",
                cursor:"pointer", color:"#fff", fontSize:14, lineHeight:1,
              }}>✕</button>

              {/* Centered icon + title */}
              <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:10 }}>
                <div style={{
                  width:40, height:40, borderRadius:6,
                  background:"rgba(255,255,255,.15)", border:"1px solid rgba(255,255,255,.22)",
                  display:"flex", alignItems:"center", justifyContent:"center",
                }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                  </svg>
                </div>
                <div>
                  <div style={{ fontSize:18, fontWeight:800, color:"#fff", letterSpacing:"-0.3px", lineHeight:1.2 }}>RetinaAI Clinical Suite</div>
                  <div style={{ fontSize:11.5, color:"rgba(255,255,255,.72)", marginTop:4, lineHeight:1.5 }}>
                    Hospital-grade AI screening for diabetic retinopathy, built for clinical teams.
                  </div>
                </div>
              </div>
            </div>

            <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:18 }}>

              {/* Who Benefits — strict equal 5-col grid, no overflow */}
              <section>
                <div style={{ fontSize:10, fontWeight:700, color:"#9CA3AF", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
                  Who Can Use This Platform
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(5,minmax(0,1fr))", gap:7 }}>
                  {[
                    {
                      title:"Ophthalmologists",
                      desc:"Screen patients & review AI diagnoses",
                      svg:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
                    },
                    {
                      title:"Optometrists",
                      desc:"Retinal scans & progression tracking",
                      svg:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
                    },
                    {
                      title:"Technicians",
                      desc:"Upload images & run AI analysis",
                      svg:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>,
                    },
                    {
                      title:"Researchers",
                      desc:"Anonymised archives for clinical studies",
                      svg:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
                    },
                    {
                      title:"Administrators",
                      desc:"Manage staff & hospital-wide access",
                      svg:<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
                    },
                  ].map(({ title, desc, svg }) => (
                    <div key={title} style={{
                      padding:"11px 8px 12px", borderRadius:8, textAlign:"center",
                      background:"#F9FAFB", border:"1px solid #E5E7EB",
                      display:"flex", flexDirection:"column", alignItems:"center", gap:7,
                      minWidth:0,
                    }}>
                      <div style={{
                        width:32, height:32, borderRadius:6,
                        background:"#EDF7F1", border:"1px solid #C6E8D4",
                        display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0,
                      }}>{svg}</div>
                      <div style={{ fontSize:10.5, fontWeight:700, color:"#111827", lineHeight:1.3, wordBreak:"break-word" }}>{title}</div>
                      <div style={{ fontSize:9.5, color:"#6B7280", lineHeight:1.5 }}>{desc}</div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Key Features — numbered, even 2-col grid, 8 items */}
              <section>
                <div style={{ fontSize:10, fontWeight:700, color:"#9CA3AF", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
                  Key Features
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"5px 20px" }}>
                  {[
                    "AI grading across 5 severity stages from No DR to Proliferative DR",
                    "Grad-CAM heatmap overlays highlighting affected retinal regions",
                    "One-click PDF clinical reports with full scan metadata",
                    "Email reports directly to referring physicians and consultants",
                    "Automated critical alerts for high-severity cases",
                    "Multi-hospital architecture with isolated facility data",
                    "Role-based access control for every user type",
                    "Secure patient records with full scan history and audit trail",
                  ].map((text, i) => (
                    <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:7, padding:"5px 0", borderBottom:"1px solid #F3F4F6" }}>
                      <span style={{
                        flexShrink:0, width:17, height:17, borderRadius:4,
                        background:"#EDF7F1", border:"1px solid #C6E8D4",
                        fontSize:8.5, fontWeight:800, color:"#1B4332",
                        display:"flex", alignItems:"center", justifyContent:"center", marginTop:1,
                      }}>{i+1}</span>
                      <span style={{ fontSize:10.5, color:"#374151", lineHeight:1.55 }}>{text}</span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Workflow */}
              <section>
                <div style={{ fontSize:10, fontWeight:700, color:"#9CA3AF", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
                  Clinical Workflow
                </div>
                <div style={{ display:"flex", gap:0, alignItems:"flex-start" }}>
                  {[
                    { step:"1", label:"Register Patient", sub:"Enter details & assign clinician" },
                    { step:"2", label:"Upload Scan",      sub:"Submit fundus image for analysis" },
                    { step:"3", label:"AI Diagnosis",     sub:"Model grades DR with confidence" },
                    { step:"4", label:"Review & Act",     sub:"Export report or escalate case" },
                  ].map(({ step, label, sub }, i, arr) => (
                    <div key={step} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", position:"relative" }}>
                      {i < arr.length - 1 && (
                        <div style={{ position:"absolute", top:14, left:"50%", width:"100%", height:1.5, background:"#D1FAE5", zIndex:0 }}/>
                      )}
                      <div style={{
                        width:28, height:28, borderRadius:"50%",
                        background:"linear-gradient(135deg,#1B4332,#40916C)",
                        color:"#fff", fontWeight:700, fontSize:12,
                        display:"flex", alignItems:"center", justifyContent:"center",
                        position:"relative", zIndex:1, flexShrink:0, marginBottom:7,
                      }}>{step}</div>
                      <div style={{ textAlign:"center", fontSize:10.5, fontWeight:700, color:"#1B4332", marginBottom:2 }}>{label}</div>
                      <div style={{ textAlign:"center", fontSize:9.5, color:"#6B7280", lineHeight:1.5, padding:"0 4px" }}>{sub}</div>
                    </div>
                  ))}
                </div>
              </section>

            </div>

            {/* ── Footer bar ── */}
            <div style={{
              borderTop:"1px solid #E5E7EB",
              padding:"11px 24px",
              display:"flex", alignItems:"center", justifyContent:"space-between",
              background:"#F9FAFB", borderRadius:"0 0 12px 12px",
            }}>
              <span style={{ fontSize:10, color:"#9CA3AF" }}>
                © 2026 RetinaAI Clinical Solutions · Professional Use Only · v2.0
              </span>
              <span style={{ fontSize:10, color:"#6B7280" }}>
                Support:{" "}
                <a href="mailto:retinaai@gmail.com" style={{ color:"#1B4332", fontWeight:600, textDecoration:"none" }}>
                  retinaai@gmail.com
                </a>
              </span>
            </div>

          </div>
        </div>
      )}

    </div>
  )
}
