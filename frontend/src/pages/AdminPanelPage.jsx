import { useState, useEffect } from "react"
import { useAuth } from "../components/Shell.jsx"
import { C } from "../theme.js"
import { Spinner, Alert, RoleBadge } from "../components/ui.jsx"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

export default function AdminPanelPage() {
  const { user }                = useAuth()
  const [staff, setStaff]       = useState([])
  const [hospital, setHospital] = useState(null)
  const [loading, setLoading]   = useState(true)
  const [form, setForm]         = useState({ name:"", email:"", password:"", role:"ophthalmologist" })
  const [err, setErr]           = useState("")
  const [msg, setMsg]           = useState("")
  const [creating, setCreating] = useState(false)
  const [resetId, setResetId]   = useState(null)
  const [newPwd, setNewPwd]     = useState("")
  const [resetErr, setResetErr] = useState("")
  const [resetMsg, setResetMsg] = useState("")
  const [deleteTarget, setDeleteTarget] = useState(null)   // staff object to confirm deletion
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteErr, setDeleteErr] = useState("")

  const load = () => {
    api.get("/api/admin/hospital").then(h => setHospital(h))
    api.get("/api/admin/users").then(d => { if (Array.isArray(d)) setStaff(d); setLoading(false) })
  }
  useEffect(() => { load() }, [])

  const createStaff = async () => {
    if (!form.name || !form.email || !form.password) { setErr("Name, email and password are required"); return }
    setCreating(true); setErr(""); setMsg("")
    const res = await api.post("/api/admin/users", form)
    setCreating(false)
    if (res?._error) { setErr(res._error); return }
    setMsg(`✓ Account created for ${form.name}`)
    setForm({ name:"", email:"", password:"", role:"ophthalmologist" })
    load()
  }

  const toggleActive = async s => {
    const res = await api.patch(`/api/admin/users/${s.id}`, { is_active: !s.is_active })
    if (res?.id) load()
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleteLoading(true); setDeleteErr("")
    const res = await api.del(`/api/admin/users/${deleteTarget.id}`)
    setDeleteLoading(false)
    if (res?._error) { setDeleteErr(res._error); return }
    setDeleteTarget(null)
    load()
  }

  const submitReset = async id => {
    if (!newPwd || newPwd.length < 8) { setResetErr("Password must be at least 8 characters"); return }
    setResetErr(""); setResetMsg("")
    const res = await api.patch(`/api/admin/users/${id}/reset-password`, { new_password: newPwd })
    if (res?._error) { setResetErr(res._error); return }
    setResetMsg("Password reset successfully")
    setNewPwd(""); setResetId(null)
  }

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
        <div style={{ position:"relative", textAlign:"left" }}>
          <div style={{ fontSize:22, fontWeight:800, color:"#fff", letterSpacing:"-0.4px", marginBottom:4 }}>
            Staff Management
          </div>
          <div style={{ fontSize:13, color:"rgba(255,255,255,.75)" }}>
            {hospital ? `${hospital.name}${hospital.address ? " · " + hospital.address : ""}` : user?.hospital_name}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>

        {/* ── Create form ── */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="card fadeUp">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 20, paddingBottom: 14, borderBottom: `1px solid ${C.border}` }}>
              <Icon name="users" size={16} color={C.primary}/>
              <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>Create Staff Account</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div><label className="lbl">Full Name *</label><input className="inp" placeholder="Dr. Full Name" value={form.name} onChange={e => setForm({...form,name:e.target.value})}/></div>
              <div><label className="lbl">Email Address *</label><input className="inp" type="email" placeholder="staff@hospital.com" value={form.email} onChange={e => setForm({...form,email:e.target.value})}/></div>
              <div><label className="lbl">Temporary Password * (min 8 chars)</label><input className="inp" type="password" placeholder="••••••••" value={form.password} onChange={e => setForm({...form,password:e.target.value})}/></div>
              <div>
                <label className="lbl">Role *</label>
                <select className="inp" value={form.role} onChange={e => setForm({...form,role:e.target.value})}>
                  <option value="ophthalmologist">Ophthalmologist</option>
                  <option value="optometrist">Optometrist</option>
                  <option value="technician">Technician</option>
                  <option value="researcher">Researcher</option>
                </select>
              </div>
              <div style={{ padding: "9px 12px", background: C.bg1, borderRadius: 9, border: `1px solid ${C.border}`, fontSize: 12, color: C.muted }}>
                Hospital automatically set to <strong style={{ color: C.primary }}>{user?.hospital_name}</strong>. Staff cannot self-register.
              </div>
              {err && <Alert msg={err}/>}
              {msg && <Alert type="success" msg={msg}/>}
              <button className="btn-primary" onClick={createStaff} disabled={creating} style={{ padding: "12px", fontSize: 14, width: "100%" }}>
                {creating ? <Spinner size={16} color="#fff"/> : <Icon name="plus" size={15} color="#fff"/>}
                {creating ? "Creating…" : "Create Account"}
              </button>
            </div>
          </div>

          {/* Role reference */}
          <div className="card fadeUp1">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, paddingBottom: 12, borderBottom: `1px solid ${C.border}` }}>
              <Icon name="lock" size={15} color={C.primary}/>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Role Permissions</span>
            </div>
            {[
              ["ophthalmologist","Full clinical access · Create, scan, edit, delete patients"],
              ["optometrist",    "Full clinical access · Create, scan, edit, delete patients"],
              ["technician",     "Upload & run scans · View-only on patient records"],
              ["researcher",     "Read-only · No create, edit, scan or delete"],
            ].map(([role,desc]) => (
              <div key={role} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 0", borderBottom: `1px solid ${C.border}40` }}>
                <RoleBadge role={role}/>
                <span style={{ fontSize: 11, color: C.muted, lineHeight: 1.5 }}>{desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Staff list ── */}
        <div className="card fadeUp2" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "15px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Staff Accounts ({staff.length})</div>
          </div>

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner size={28}/></div>
          ) : staff.length === 0 ? (
            <div style={{ padding: 48, textAlign: "center", color: C.faint, fontSize: 13 }}>No staff accounts yet. Create the first one.</div>
          ) : staff.map(s => (
            <div key={s.id} style={{ padding: "14px 20px", borderBottom: `1px solid ${C.border}30` }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: "50%", background: C.pale, border: `1px solid ${C.paleDeep}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: C.primary, flexShrink: 0 }}>
                  {s.name?.charAt(0)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{s.name}</span>
                    <RoleBadge role={s.role}/>
                    <span style={{ padding: "2px 8px", borderRadius: 10, background: s.is_active ? C.pale : C.bg2, color: s.is_active ? C.accent : C.muted, fontSize: 10, fontWeight: 600, border: `1px solid ${s.is_active ? C.paleDeep : C.border}` }}>
                      {s.is_active ? "● Active" : "○ Inactive"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted }}>{s.email}</div>
                  <div style={{ fontSize: 10, color: C.faint, marginTop: 2 }}>Added: {new Date(s.created_at).toLocaleDateString()}</div>

                  {resetId === s.id && (
                    <div style={{ marginTop: 8, display: "flex", gap: 6 }}>
                      <input className="inp" type="password" placeholder="New password (min 8)" value={newPwd} onChange={e => setNewPwd(e.target.value)} style={{ flex: 1, padding: "7px 10px", fontSize: 12 }}/>
                      <button className="btn-sm" onClick={() => submitReset(s.id)} style={{ padding: "7px 12px", fontSize: 11 }}>Set</button>
                      <button className="btn-ghost" onClick={() => { setResetId(null); setNewPwd(""); setResetErr(""); setResetMsg("") }} style={{ padding: "7px 10px", fontSize: 11 }}>✕</button>
                    </div>
                  )}
                  {resetId === s.id && resetErr && <div style={{ fontSize: 11, color: C.red, marginTop: 4 }}>{resetErr}</div>}
                  {resetId === s.id && resetMsg && <div style={{ fontSize: 11, color: C.accent, marginTop: 4 }}>{resetMsg}</div>}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 5, flexShrink: 0 }}>
                  <button className="btn-ghost" onClick={() => { setResetId(resetId === s.id ? null : s.id); setNewPwd(""); setResetErr(""); setResetMsg("") }} style={{ padding: "5px 10px", fontSize: 10, whiteSpace: "nowrap" }}>
                    Reset Pwd
                  </button>
                  <button onClick={() => toggleActive(s)} className={s.is_active ? "btn-danger" : "btn-sm"} style={{ padding: "5px 10px", fontSize: 10, whiteSpace: "nowrap" }}>
                    {s.is_active ? "Deactivate" : "Reactivate"}
                  </button>
                  <button
                    onClick={() => { setDeleteTarget(s); setDeleteErr("") }}
                    style={{
                      padding: "5px 10px", fontSize: 10, whiteSpace: "nowrap",
                      background: "transparent", border: `1px solid #FCA5A5`,
                      color: "#DC2626", borderRadius: 7, cursor: "pointer",
                      fontWeight: 600, transition: "background .15s",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "#FEF2F2"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Delete Confirmation Modal ── */}
      {deleteTarget && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 500,
          display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
        }} onClick={() => !deleteLoading && setDeleteTarget(null)}>
          <div style={{
            background: "#fff", borderRadius: 14, padding: 28, width: "100%", maxWidth: 400,
            boxShadow: "0 20px 60px rgba(0,0,0,.18)",
          }} onClick={e => e.stopPropagation()}>

            {/* Icon + heading */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div style={{
                width: 42, height: 42, borderRadius: 10,
                background: "#FEF2F2", border: "1px solid #FECACA",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                </svg>
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#111827" }}>Delete Staff Account</div>
                <div style={{ fontSize: 12, color: "#6B7280", marginTop: 2 }}>This action cannot be undone</div>
              </div>
            </div>

            {/* Warning message */}
            <div style={{ padding: "12px 14px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: 9, marginBottom: 16 }}>
              <div style={{ fontSize: 12, color: "#991B1B", lineHeight: 1.65 }}>
                You are about to permanently delete the account for{" "}
                <strong>{deleteTarget.name}</strong> ({deleteTarget.email}).
                <br/>Their login access will be removed immediately. This does <strong>not</strong> delete any patient records or scans they performed.
              </div>
            </div>

            {/* Staff summary */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", background: "#F9FAFB", borderRadius: 8, border: "1px solid #E5E7EB", marginBottom: 18 }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: C.pale, border: `1px solid ${C.paleDeep}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: C.primary, flexShrink: 0 }}>
                {deleteTarget.name?.charAt(0)}
              </div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#111827" }}>{deleteTarget.name}</div>
                <div style={{ fontSize: 11, color: "#6B7280", textTransform: "capitalize" }}>{deleteTarget.role?.replace("_", " ")} · {deleteTarget.email}</div>
              </div>
            </div>

            {deleteErr && (
              <div style={{ fontSize: 12, color: "#DC2626", marginBottom: 12, padding: "8px 12px", background: "#FEF2F2", borderRadius: 7 }}>{deleteErr}</div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => !deleteLoading && setDeleteTarget(null)}
                style={{
                  flex: 1, padding: "11px", fontSize: 13, fontWeight: 600,
                  background: "transparent", border: `1px solid ${C.border}`,
                  borderRadius: 9, cursor: "pointer", color: C.muted,
                }}
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteLoading}
                style={{
                  flex: 1, padding: "11px", fontSize: 13, fontWeight: 700,
                  background: "#DC2626", color: "#fff", border: "none",
                  borderRadius: 9, cursor: deleteLoading ? "not-allowed" : "pointer",
                  opacity: deleteLoading ? .7 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                }}
              >
                {deleteLoading ? <Spinner size={15} color="#fff"/> : null}
                {deleteLoading ? "Deleting…" : "Yes, Delete Account"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
