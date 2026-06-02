import { useState } from "react"
import { useAuth } from "../components/Shell.jsx"
import { C } from "../theme.js"
import { Toggle, SectionHeader } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

/* ── Password strength ── */
function pwdStrength(pwd) {
  if (!pwd) return { score: 0, label: "", color: C.border }
  let score = 0
  if (pwd.length >= 8)  score++
  if (pwd.length >= 12) score++
  if (/[A-Z]/.test(pwd)) score++
  if (/[0-9]/.test(pwd)) score++
  if (/[^A-Za-z0-9]/.test(pwd)) score++
  if (score <= 1) return { score, label: "Weak",   color: C.red }
  if (score <= 2) return { score, label: "Fair",   color: "#F59E0B" }
  if (score <= 3) return { score, label: "Good",   color: "#65A30D" }
  return               { score, label: "Strong", color: C.accent }
}

/* ── Avatar initials ── */
function BigAvatar({ name = "", role = "" }) {
  const initials = name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase()
  return (
    <div style={{ display:"flex", alignItems:"center", gap:18 }}>
      <div style={{
        width:72, height:72, borderRadius:"50%", flexShrink:0,
        background:`linear-gradient(135deg, ${C.primary} 0%, #2D6A4F 100%)`,
        display:"flex", alignItems:"center", justifyContent:"center",
        fontSize:26, fontWeight:800, color:"#fff",
        boxShadow:`0 6px 20px ${C.primary}40`,
        border:`3px solid ${C.pale}`,
      }}>{initials}</div>
      <div>
        <div style={{ fontSize:20, fontWeight:800, color:C.text, marginBottom:3 }}>{name}</div>
        <div style={{ fontSize:12, color:C.muted, textTransform:"capitalize" }}>
          {role?.replace(/_/g," ")}
        </div>
      </div>
    </div>
  )
}

/* ── Stat chip ── */
function StatChip({ label, value, icon, color }) {
  return (
    <div style={{
      display:"flex", alignItems:"center", gap:10, padding:"10px 14px",
      background:C.bg1, borderRadius:10, border:`1px solid ${C.border}`,
    }}>
      <div style={{
        width:34, height:34, borderRadius:9, flexShrink:0,
        background:`${color}15`, display:"flex", alignItems:"center", justifyContent:"center",
      }}>
        <Icon name={icon} size={15} color={color}/>
      </div>
      <div>
        <div style={{ fontSize:10, color:C.muted, fontWeight:700, textTransform:"uppercase", letterSpacing:.7 }}>{label}</div>
        <div style={{ fontSize:13, fontWeight:700, color:C.text, marginTop:1 }}>{value}</div>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const { user, updateUser } = useAuth()

  /* ── Profile ── */
  const [name,       setName]       = useState(user?.name || "")
  const [license,    setLicense]    = useState(user?.license_number || "")
  const [profSaved,  setProfSaved]  = useState(false)
  const [profErr,    setProfErr]    = useState("")
  const [profSaving, setProfSaving] = useState(false)

  /* ── Preferences ── */
  const [sensitivity, setSensitivity] = useState(user?.preferences?.sensitivity ?? 65)
  const [alerts,      setAlerts]      = useState(user?.preferences?.alerts      ?? true)
  const [prefSaved,   setPrefSaved]   = useState(false)
  const [prefSaving,  setPrefSaving]  = useState(false)

  /* ── Password ── */
  const [curPwd,    setCurPwd]    = useState("")
  const [newPwd,    setNewPwd]    = useState("")
  const [confirmPwd,setConfirmPwd]= useState("")
  const [showCur,   setShowCur]   = useState(false)
  const [showNew,   setShowNew]   = useState(false)
  const [pwdSaving, setPwdSaving] = useState(false)
  const [pwdMsg,    setPwdMsg]    = useState(null)

  const strength = pwdStrength(newPwd)

  const saveProfile = async () => {
    if (!name.trim()) { setProfErr("Name cannot be empty"); return }
    setProfSaving(true); setProfErr("")
    const res = await api.patch("/api/auth/me", { name: name.trim(), license_number: license.trim() || null })
    setProfSaving(false)
    if (res?._error) { setProfErr(res._error); return }
    if (res?.id) { updateUser(res); setProfSaved(true); setTimeout(() => setProfSaved(false), 3000) }
  }

  const savePreferences = async () => {
    setPrefSaving(true)
    const res = await api.patch("/api/auth/preferences", { sensitivity, alerts })
    setPrefSaving(false)
    if (res?.id) { updateUser(res); setPrefSaved(true); setTimeout(() => setPrefSaved(false), 3000) }
  }

  const changePassword = async () => {
    if (!curPwd || !newPwd) { setPwdMsg({ ok:false, text:"Please fill in all fields." }); return }
    if (newPwd !== confirmPwd) { setPwdMsg({ ok:false, text:"New passwords do not match." }); return }
    if (newPwd.length < 8)    { setPwdMsg({ ok:false, text:"Password must be at least 8 characters." }); return }
    setPwdSaving(true); setPwdMsg(null)
    const res = await api.post("/api/auth/change-password", { current_password: curPwd, new_password: newPwd })
    setPwdSaving(false)
    if (res?._error || res?.detail) {
      setPwdMsg({ ok:false, text: res._error || res.detail || "Failed to change password." })
    } else {
      setPwdMsg({ ok:true, text:"Password changed successfully." })
      setCurPwd(""); setNewPwd(""); setConfirmPwd("")
    }
  }

  const sensitivityLabel = sensitivity < 40 ? "Balanced" : sensitivity < 75 ? "Standard" : "High Precision"
  const sensitivityColor = sensitivity < 40 ? C.accent : sensitivity < 75 ? "#D97706" : C.red

  return (
    <div style={{ maxWidth: 820 }}>

      {/* ── Page header banner ── */}
      <div style={{
        background:`linear-gradient(135deg, ${C.primary} 0%, #2D6A4F 60%, #40916C 100%)`,
        borderRadius:16, padding:"28px 32px", marginBottom:22,
        position:"relative", overflow:"hidden",
      }}>
        {/* decorative circles */}
        <div style={{ position:"absolute", top:-40, right:-40, width:200, height:200, borderRadius:"50%", background:"rgba(255,255,255,.05)" }}/>
        <div style={{ position:"absolute", bottom:-60, right:80, width:140, height:140, borderRadius:"50%", background:"rgba(255,255,255,.04)" }}/>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", position:"relative" }}>
          <div style={{ textAlign:"left" }}>
            <div style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4 }}>
              System Settings
            </div>
            <div style={{ fontSize:13, color:"rgba(255,255,255,.7)" }}>
              Manage your clinical profile, diagnostic preferences, and account security.
            </div>
          </div>
        </div>
      </div>

      {/* ── Clinician Profile ── */}
      <div id="profile" className="card fadeUp" style={{ marginBottom:18, scrollMarginTop:24 }}>
        {/* Banner row */}
        <div style={{
          background:`linear-gradient(135deg, ${C.primary}10 0%, ${C.pale} 100%)`,
          borderRadius:10, padding:"20px 22px", marginBottom:20,
          border:`1px solid ${C.paleDeep}`,
          display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:16,
        }}>
          <BigAvatar name={user?.name || name} role={user?.role}/>
          <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
            <StatChip label="Hospital"    value={user?.hospital_name || "City Eye Hospital"} icon="hospital" color={C.primary}/>
            <StatChip label="Role"        value={(user?.role||"").replace(/_/g," ")||"—"}   icon="user"     color={C.accent}/>
            <StatChip label="Member Since" value={user?.created_at ? new Date(user.created_at).toLocaleDateString("en-GB",{month:"short",year:"numeric"}) : "—"} icon="calendar" color="#7C3AED"/>
          </div>
        </div>

        <div style={{ fontSize:13, fontWeight:700, color:C.text, marginBottom:14 }}>Edit Profile</div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16, marginBottom:16 }}>
          <div>
            <label className="lbl">Full Name</label>
            <input className="inp" value={name} onChange={e => { setName(e.target.value); setProfSaved(false) }}
              placeholder="Dr. Full Name"/>
          </div>
          <div>
            <label className="lbl">Medical License Number</label>
            <input className="inp" value={license}
              onChange={e => { setLicense(e.target.value); setProfSaved(false) }}
              placeholder="e.g. PMC-12345"/>
          </div>
          <div>
            <label className="lbl">Email Address</label>
            <div style={{ position:"relative" }}>
              <input className="inp" value={user?.email || ""} readOnly
                style={{ background:C.bg2, cursor:"not-allowed", color:C.muted, paddingRight:36 }}/>
              <div style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)" }}>
                <Icon name="lock" size={13} color={C.faint}/>
              </div>
            </div>
          </div>
          <div>
            <label className="lbl">Role</label>
            <div style={{ position:"relative" }}>
              <input className="inp" value={(user?.role||"").replace(/_/g," ")} readOnly
                style={{ background:C.bg2, cursor:"not-allowed", color:C.muted, textTransform:"capitalize", paddingRight:36 }}/>
              <div style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)" }}>
                <Icon name="lock" size={13} color={C.faint}/>
              </div>
            </div>
          </div>
        </div>

        <div style={{ padding:"10px 14px", background:`${C.accent}10`, borderRadius:9,
          border:`1px solid ${C.accent}30`, fontSize:12, color:C.accent,
          display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
          <Icon name="info" size={13} color={C.accent}/>
          Email and role are assigned by your Hospital Administrator and cannot be changed here.
        </div>

        {profErr   && <div style={{ marginBottom:10, padding:"10px 14px", borderRadius:9, background:"#FEE2E2", color:C.red,    fontSize:12, border:"1px solid #FECACA", display:"flex", alignItems:"center", gap:8 }}><Icon name="x" size={13} color={C.red}/>{profErr}</div>}
        {profSaved && <div style={{ marginBottom:10, padding:"10px 14px", borderRadius:9, background:C.pale,   color:C.accent, fontSize:12, border:`1px solid ${C.paleDeep}`, display:"flex", alignItems:"center", gap:8 }}><Icon name="check" size={13} color={C.accent}/>Profile saved successfully</div>}

        <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
          <button className="btn-ghost" onClick={() => { setName(user?.name || ""); setLicense(user?.license_number || ""); setProfErr(""); setProfSaved(false) }}>
            Discard Changes
          </button>
          <button className="btn-primary" onClick={saveProfile} disabled={profSaving} style={{ padding:"10px 24px" }}>
            {profSaving ? "Saving…" : "Save Profile"}
          </button>
        </div>
      </div>

      {/* ── Diagnostic Preferences ── */}
      <div id="preferences" className="card fadeUp1" style={{ marginBottom:18, scrollMarginTop:24 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
          <div style={{ width:36, height:36, borderRadius:9, background:`${C.accent}15`, display:"flex", alignItems:"center", justifyContent:"center" }}>
            <Icon name="scan" size={16} color={C.accent}/>
          </div>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:C.text }}>Diagnostic Preferences</div>
            <div style={{ fontSize:11, color:C.muted }}>Fine-tune AI sensitivity and display settings for retinal scan analysis.</div>
          </div>
        </div>

        {/* Sensitivity slider */}
        <div style={{ padding:"16px 18px", background:C.bg1, borderRadius:12, border:`1px solid ${C.border}`, marginBottom:16 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:12 }}>
            <div>
              <div style={{ fontSize:13, fontWeight:600, color:C.text }}>AI Detection Sensitivity</div>
              <div style={{ fontSize:11, color:C.muted, marginTop:3 }}>
                Higher sensitivity catches more cases but may increase false positives.
              </div>
            </div>
            <span style={{
              padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700,
              background:`${sensitivityColor}15`, color:sensitivityColor,
              border:`1px solid ${sensitivityColor}30`,
            }}>{sensitivityLabel} · {sensitivity}%</span>
          </div>
          {/* Track */}
          <div style={{ position:"relative", marginBottom:6 }}>
            <input type="range" min="0" max="100" value={sensitivity}
              onChange={e => setSensitivity(Number(e.target.value))}
              style={{ accentColor:C.primary, width:"100%", cursor:"pointer" }}/>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between" }}>
            <span style={{ fontSize:10, color:C.muted }}>Balanced (fewer false positives)</span>
            <span style={{ fontSize:10, color:C.muted }}>High Precision (maximum sensitivity)</span>
          </div>
        </div>

        {/* Clinical Alerts toggle — wired to backend notification pipeline */}
        <div style={{
          display:"flex", justifyContent:"space-between", alignItems:"center",
          padding:"14px 16px", background:C.bg1, borderRadius:10,
          border:`1px solid ${alerts ? C.accent+"40" : C.border}`, marginBottom:10,
          transition:"border-color .2s",
        }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:32, height:32, borderRadius:8, background:"#D9770615", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <Icon name="bell" size={14} color="#D97706"/>
            </div>
            <div>
              <div style={{ fontSize:13, fontWeight:600, color:C.text }}>Clinical Alerts</div>
              <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>
                {alerts
                  ? "Notifications are active — you will be alerted for high-risk scans and stage changes."
                  : "Notifications silenced — only critical stage-worsening alerts will still fire."}
              </div>
            </div>
          </div>
          <Toggle on={alerts} onClick={() => setAlerts(v => !v)}/>
        </div>

        {prefSaved && (
          <div style={{ marginTop:12, padding:"10px 14px", borderRadius:9, background:C.pale, color:C.accent,
            fontSize:12, border:`1px solid ${C.paleDeep}`, display:"flex", alignItems:"center", gap:8 }}>
            <Icon name="check" size={13} color={C.accent}/>Preferences saved successfully
          </div>
        )}
        <div style={{ display:"flex", justifyContent:"flex-end", marginTop:16 }}>
          <button className="btn-primary" onClick={savePreferences} disabled={prefSaving} style={{ padding:"10px 24px" }}>
            {prefSaving ? "Saving…" : "Save Preferences"}
          </button>
        </div>
      </div>

      {/* ── Security & Access ── */}
      <div id="security" className="card fadeUp2" style={{ marginBottom:18, scrollMarginTop:24 }}>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
          <div style={{ width:36, height:36, borderRadius:9, background:"#7C3AED15", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <Icon name="lock" size={16} color="#7C3AED"/>
          </div>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:C.text }}>Security & Access</div>
            <div style={{ fontSize:11, color:C.muted }}>Keep your account secure with a strong password.</div>
          </div>
        </div>

        {/* Change Password */}
        <div style={{ padding:"18px 20px", background:C.bg1, borderRadius:12, border:`1px solid ${C.border}`, marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:700, color:C.text, marginBottom:16 }}>Change Password</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12, marginBottom:14 }}>
            {/* Current password */}
            <div>
              <label className="lbl">Current Password</label>
              <div style={{ position:"relative" }}>
                <input className="inp" type={showCur ? "text" : "password"} value={curPwd}
                  onChange={e => setCurPwd(e.target.value)} placeholder="••••••••" style={{ paddingRight:38 }}/>
                <button onClick={() => setShowCur(v => !v)} style={{
                  position:"absolute", right:10, top:"50%", transform:"translateY(-50%)",
                  background:"none", border:"none", cursor:"pointer", color:C.muted, padding:2,
                }}>
                  <Icon name={showCur ? "eyeOff" : "eye"} size={14} color={C.faint}/>
                </button>
              </div>
            </div>
            {/* New password */}
            <div>
              <label className="lbl">New Password</label>
              <div style={{ position:"relative" }}>
                <input className="inp" type={showNew ? "text" : "password"} value={newPwd}
                  onChange={e => setNewPwd(e.target.value)} placeholder="Min. 8 characters" style={{ paddingRight:38 }}/>
                <button onClick={() => setShowNew(v => !v)} style={{
                  position:"absolute", right:10, top:"50%", transform:"translateY(-50%)",
                  background:"none", border:"none", cursor:"pointer", padding:2,
                }}>
                  <Icon name={showNew ? "eyeOff" : "eye"} size={14} color={C.faint}/>
                </button>
              </div>
            </div>
            {/* Confirm */}
            <div>
              <label className="lbl">Confirm New Password</label>
              <input className="inp" type="password" value={confirmPwd}
                onChange={e => setConfirmPwd(e.target.value)} placeholder="Repeat new password"/>
            </div>
          </div>

          {/* Strength meter */}
          {newPwd && (
            <div style={{ marginBottom:12 }}>
              <div style={{ display:"flex", gap:4, marginBottom:5 }}>
                {[1,2,3,4,5].map(i => (
                  <div key={i} style={{
                    flex:1, height:4, borderRadius:4,
                    background: i <= strength.score ? strength.color : C.bg2,
                    transition:"background .2s",
                  }}/>
                ))}
              </div>
              <div style={{ fontSize:11, color:strength.color, fontWeight:600 }}>
                Password strength: {strength.label}
                {strength.score < 3 && " — try adding numbers, capitals or symbols"}
              </div>
            </div>
          )}

          {/* Match indicator */}
          {confirmPwd && (
            <div style={{ marginBottom:12, fontSize:11, fontWeight:600,
              color: newPwd === confirmPwd ? C.accent : C.red }}>
              {newPwd === confirmPwd ? "✓ Passwords match" : "✕ Passwords do not match"}
            </div>
          )}

          {pwdMsg && (
            <div style={{ marginBottom:12, padding:"10px 14px", borderRadius:9, fontSize:12,
              background: pwdMsg.ok ? C.pale : "#FEE2E2",
              color:      pwdMsg.ok ? C.accent : C.red,
              border:`1px solid ${pwdMsg.ok ? C.paleDeep : "#FECACA"}`,
              display:"flex", alignItems:"center", gap:8 }}>
              <Icon name={pwdMsg.ok ? "check" : "x"} size={13} color={pwdMsg.ok ? C.accent : C.red}/>
              {pwdMsg.text}
            </div>
          )}

          <div style={{ display:"flex", justifyContent:"flex-end" }}>
            <button className="btn-primary" onClick={changePassword} disabled={pwdSaving} style={{ padding:"10px 24px" }}>
              {pwdSaving ? "Updating…" : "Update Password"}
            </button>
          </div>
        </div>

        {/* 2FA + Biometric */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
          {[
            { icon:"clipboard", title:"Two-Factor Authentication (2FA)", desc:"Protect your account with an authenticator app or SMS code.", color:"#D97706" },
            { icon:"fingerprint", title:"Biometric Unlock", desc:"Enable TouchID or FaceID for mobile clinical access.", color:"#7C3AED" },
          ].map((item) => (
            <div key={item.title} style={{
              display:"flex", gap:14, padding:"14px 16px",
              background:C.bg1, borderRadius:12, border:`1px solid ${C.border}`, opacity:0.75,
            }}>
              <div style={{ width:40, height:40, borderRadius:10, background:`${item.color}15`,
                display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
                <Icon name={item.icon} size={18} color={item.color}/>
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13, fontWeight:600, color:C.text, marginBottom:3 }}>{item.title}</div>
                <div style={{ fontSize:11, color:C.muted, marginBottom:10 }}>{item.desc}</div>
                <span style={{ fontSize:10, fontWeight:700, color:C.muted, background:C.bg2,
                  padding:"3px 10px", borderRadius:20, border:`1px solid ${C.border}` }}>COMING SOON</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Hospital Network (admin only) ── */}
      {user?.role === "hospital_admin" && (
        <div className="card fadeUp3" style={{ marginBottom:24 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
            <div style={{ width:36, height:36, borderRadius:9, background:`${C.primary}15`, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <Icon name="hospital" size={16} color={C.primary}/>
            </div>
            <div>
              <div style={{ fontSize:14, fontWeight:700, color:C.text }}>Hospital Network Settings</div>
              <div style={{ fontSize:11, color:C.muted }}>Configure integrations for your hospital facility.</div>
            </div>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
            {[
              { icon:"activity", title:"DICOM Node Configuration", desc:"Configure PACS / DICOM node IP for image routing.", color:C.primary },
              { icon:"clipboard", title:"EMR Integration", desc:"Authenticate with Epic Systems, Cerner, or local EMR.", color:"#7C3AED" },
            ].map(item => (
              <div key={item.title} style={{
                padding:"16px 18px", border:`1px solid ${C.border}`, borderRadius:12, background:C.bg1, opacity:0.75,
              }}>
                <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
                  <div style={{ width:32, height:32, borderRadius:8, background:`${item.color}15`, display:"flex", alignItems:"center", justifyContent:"center" }}>
                    <Icon name={item.icon} size={14} color={item.color}/>
                  </div>
                  <div style={{ fontSize:13, fontWeight:600, color:C.text }}>{item.title}</div>
                </div>
                <div style={{ fontSize:11, color:C.muted, marginBottom:12 }}>{item.desc}</div>
                <span style={{ fontSize:10, fontWeight:700, color:C.muted, background:C.bg2,
                  padding:"3px 10px", borderRadius:20, border:`1px solid ${C.border}` }}>COMING SOON</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
