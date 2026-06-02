/* ── App Shell: Sidebar + Top Bar ──────────────────────────────────────── */
import { createContext, useContext, useState, useEffect, useRef } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { C } from "../theme.js"
import { Icon } from "../icons.jsx"
import { api } from "../api.js"

export const RouterCtx = createContext(null)
export const AuthCtx   = createContext(null)
export const useRouter = () => useContext(RouterCtx)
export const useAuth   = () => useContext(AuthCtx)

const ALL_NAV = [
  { path: "/dashboard", label: "Dashboard",        icon: "grid",    roles: ["ophthalmologist","optometrist","technician","researcher"] },
  { path: "/patients",  label: "Patient Registry", icon: "users",   roles: ["ophthalmologist","optometrist","technician","researcher"] },
  { path: "/archive",   label: "Archive",          icon: "history", roles: ["ophthalmologist","optometrist","technician","researcher"] },
  { path: "/admin",     label: "Staff Management", icon: "users",   roles: ["hospital_admin"] },
]

const TAB_MAP = {
  "/dashboard":      [],
  "/archive":        [],
  "/detection":      [],
  "/result":         [],
  "/patients":       [],
  "/patient-detail": [],
  "/admin":          [{ label:"Staff Management", route:"/admin" }],
  "/settings":       [],
}

const N_ICON  = { critical:"warning", warning:"bell", info:"activity" }
const N_COLOR = { critical:"#DC2626",  warning:"#B45309", info:"#40916C" }

export default function AppShell({ children }) {
  const { navigate, current } = useRouter()
  const { user, logout }      = useAuth()
  const role    = user?.role || ""
  const nav     = ALL_NAV.filter(n => n.roles.includes(role))
  const canScan = ["ophthalmologist","optometrist","technician"].includes(role)
  const tabs    = TAB_MAP[current] || []

  const [notifications, setNotifications] = useState([])
  const [unread,        setUnread]        = useState(0)
  const [bellOpen,      setBellOpen]      = useState(false)
  const bellRef = useRef(null)

  const loadNotifications = async () => {
    const res = await api.get("/api/notifications")
    if (Array.isArray(res)) {
      setNotifications(res)
      setUnread(res.filter(n => !n.is_read).length)
    }
  }

  useEffect(() => {
    if (!user) return
    loadNotifications()
    const id = setInterval(loadNotifications, 60000)
    return () => clearInterval(id)
  }, [user])

  useEffect(() => {
    const handler = (e) => { if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false) }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const markRead = async (id) => {
    await api.patch(`/api/notifications/${id}/read`)
    setNotifications(prev => prev.map(n => n.id === id ? {...n, is_read: true} : n))
    setUnread(prev => Math.max(0, prev - 1))
  }

  const markAllRead = async () => {
    await api.patch("/api/notifications/read-all")
    setNotifications(prev => prev.map(n => ({...n, is_read: true})))
    setUnread(0)
  }

  const deleteNotif = async (id, e) => {
    e.stopPropagation()
    await api.del(`/api/notifications/${id}`)
    setNotifications(prev => {
      const n = prev.find(x => x.id === id)
      if (n && !n.is_read) setUnread(u => Math.max(0, u - 1))
      return prev.filter(x => x.id !== id)
    })
  }

  const handleNotifClick = (n) => {
    markRead(n.id)
    setBellOpen(false)
    if (n.patient_id) navigate("/patient-detail")
  }

  const relTime = (iso) => {
    const m = Math.floor((Date.now() - new Date(iso)) / 60000)
    if (m < 1) return "Just now"
    if (m < 60) return `${m}m ago`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}h ago`
    return `${Math.floor(h/24)}d ago`
  }

  const primaryColor = "#1B4332"
  const pale         = "#D8F3DC"
  const paleDeep     = "#B7E4C7"

  return (
    <div style={{ minHeight:"100vh", display:"flex", background:C.bg }}>

      {/* Sidebar */}
      <aside style={{ width:224, flexShrink:0, background:C.card, borderRight:`1px solid ${C.border}`, display:"flex", flexDirection:"column", position:"sticky", top:0, height:"100vh", overflow:"hidden" }}>

        {/* Brand — height locked to 72px to align with top bar */}
        <div style={{ height:72, display:"flex", alignItems:"center", padding:"0 20px", borderBottom:`1px solid ${C.border}`, flexShrink:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ width:40, height:40, borderRadius:10, background:pale, border:`1.5px solid ${paleDeep}`, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={primaryColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
            <div>
              <div style={{ fontSize:18, fontWeight:800, color:primaryColor, letterSpacing:"-0.5px", lineHeight:1.1 }}>RetinaAI</div>
              <div style={{ fontSize:10, color:C.muted, fontWeight:600, letterSpacing:1.1, textTransform:"uppercase", marginTop:2 }}>
                {role === "hospital_admin" ? "Admin Portal" : "Diagnostic Portal"}
              </div>
            </div>
          </div>
        </div>

        {user?.hospital_name && (
          <div style={{ padding:"9px 16px", background:C.bg1, borderBottom:`1px solid ${C.border}` }}>
            <div style={{ fontSize:9, color:C.faint, fontWeight:700, letterSpacing:1, textTransform:"uppercase", marginBottom:1 }}>Facility</div>
            <div style={{ fontSize:12, color:primaryColor, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{user.hospital_name}</div>
          </div>
        )}

        <nav style={{ flex:1, padding:"12px 10px", overflowY:"auto" }}>
          {nav.map(({ path, label, icon }) => {
            const active = current === path || current.startsWith(path + "/")
            return (
              <button key={path} className={`sidebar-item${active?" active":""}`} onClick={() => navigate(path)}>
                <Icon name={icon} size={15} color={active ? primaryColor : C.muted}/>
                <span>{label}</span>
                {active && <span style={{ marginLeft:"auto", width:6, height:6, borderRadius:"50%", background:primaryColor, flexShrink:0 }}/>}
              </button>
            )
          })}
        </nav>

        {canScan && (
          <div style={{ padding:"12px 14px", borderTop:`1px solid ${C.border}` }}>
            <button className="btn-primary" onClick={() => navigate("/detection")} style={{ width:"100%", padding:"10px", fontSize:13, borderRadius:9 }}>
              <Icon name="plus" size={14} color="#fff"/> New Screening
            </button>
          </div>
        )}

        <div style={{ padding:"13px 14px", borderTop:`1px solid ${C.border}`, display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ width:34, height:34, borderRadius:"50%", background:pale, border:`1px solid ${paleDeep}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700, color:primaryColor, flexShrink:0 }}>
            {user?.name?.charAt(0)}
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:12, fontWeight:700, color:C.text, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{user?.name}</div>
            <div style={{ fontSize:10, color:C.muted, textTransform:"capitalize" }}>{user?.role?.replace("_"," ")}</div>
          </div>
          <button onClick={logout} className="btn-icon" title="Sign out" style={{ padding:5 }}>
            <Icon name="logout" size={14} color={C.muted}/>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div style={{ flex:1, minHeight:"100vh", display:"flex", flexDirection:"column", overflow:"hidden" }}>

        {/* Top bar */}
        <header style={{ height:72, background:C.card, borderBottom:`1px solid ${C.border}`, boxShadow:`0 1px 8px rgba(0,0,0,.06)`, display:"flex", alignItems:"center", padding:"0 32px", gap:28, flexShrink:0, position:"relative", zIndex:100 }}>


          <div style={{ display:"flex", gap:4, alignItems:"center" }}>
            {tabs.map(tab => (
              <button key={tab.label} className={`topbar-tab${current === tab.route ? " active" : ""}`}
                onClick={() => {
                  navigate(tab.route)
                  if (tab.anchor) {
                    setTimeout(() => {
                      const el = document.getElementById(tab.anchor)
                      if (el) el.scrollIntoView({ behavior:"smooth", block:"start" })
                    }, 80)
                  }
                }}>
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ flex:1 }}/>

          {/* Bell */}
          <div ref={bellRef} style={{ position:"relative" }}>
            <button className="btn-icon" onClick={() => { setBellOpen(o => !o); if (!bellOpen) loadNotifications() }} style={{ position:"relative" }}>
              <Icon name="bell" size={16}/>
              {unread > 0 && (
                <span style={{ position:"absolute", top:2, right:2, width:16, height:16, borderRadius:"50%", background:"#DC2626", color:"#fff", fontSize:9, fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", border:`2px solid ${C.card}` }}>
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>

            {bellOpen && (
              <div style={{ position:"absolute", top:"calc(100% + 10px)", right:0, width:360, background:C.card, border:`1px solid ${C.border}`, borderRadius:14, boxShadow:C.shadowLg, zIndex:200, overflow:"hidden" }}>

                <div style={{ padding:"14px 16px", borderBottom:`1px solid ${C.border}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <div style={{ fontSize:13, fontWeight:700, color:C.text }}>
                    Notifications
                    {unread > 0 && <span style={{ marginLeft:6, padding:"1px 7px", borderRadius:10, background:"#DC2626", color:"#fff", fontSize:10, fontWeight:700 }}>{unread}</span>}
                  </div>
                  {unread > 0 && (
                    <button onClick={markAllRead} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, color:C.accent, fontWeight:600 }}>Mark all read</button>
                  )}
                </div>

                <div style={{ maxHeight:380, overflowY:"auto" }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding:"36px 16px", textAlign:"center" }}>
                      <Icon name="bell" size={28} color={C.faint}/>
                      <div style={{ fontSize:13, color:C.faint, marginTop:8 }}>No notifications</div>
                    </div>
                  ) : notifications.map(n => (
                    <div key={n.id} onClick={() => handleNotifClick(n)}
                      style={{ padding:"12px 16px", borderBottom:`1px solid ${C.border}30`, cursor:"pointer", background: n.is_read ? "transparent" : `${N_COLOR[n.type]||C.accent}08`, display:"flex", gap:12, alignItems:"flex-start", transition:"background .15s" }}
                      onMouseOver={e => e.currentTarget.style.background = C.bg1}
                      onMouseOut={e  => e.currentTarget.style.background = n.is_read ? "transparent" : `${N_COLOR[n.type]||C.accent}08`}
                    >
                      <div style={{ width:34, height:34, borderRadius:9, flexShrink:0, background:`${N_COLOR[n.type]||C.accent}15`, display:"flex", alignItems:"center", justifyContent:"center", marginTop:1 }}>
                        <Icon name={N_ICON[n.type]||"bell"} size={15} color={N_COLOR[n.type]||C.accent}/>
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontSize:12, fontWeight:700, color:C.text, marginBottom:2, display:"flex", alignItems:"center", gap:6 }}>
                          {n.title}
                          {!n.is_read && <span style={{ width:6, height:6, borderRadius:"50%", background:N_COLOR[n.type]||C.accent, flexShrink:0 }}/>}
                        </div>
                        <div style={{ fontSize:11, color:C.muted, lineHeight:1.5, marginBottom:4 }}>{n.message}</div>
                        <div style={{ fontSize:10, color:C.faint }}>{relTime(n.created_at)}</div>
                      </div>
                      <button onClick={e => deleteNotif(n.id, e)} style={{ background:"none", border:"none", cursor:"pointer", color:C.faint, padding:"2px", flexShrink:0, marginTop:2 }} title="Dismiss">✕</button>
                    </div>
                  ))}
                </div>

                {notifications.length > 0 && (
                  <div style={{ padding:"10px 16px", borderTop:`1px solid ${C.border}`, textAlign:"center" }}>
                    <button onClick={() => { setBellOpen(false); navigate("/reports") }} style={{ background:"none", border:"none", cursor:"pointer", fontSize:12, color:C.accent, fontWeight:600 }}>
                      View all scan reports →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button className="btn-icon" onClick={() => navigate("/settings")} title="Settings">
            <Icon name="settings" size={16}/>
          </button>
        </header>

        <main style={{ flex:1, overflowY:"auto", padding:"30px 32px" }}>
          {children}
        </main>
      </div>
    </div>
  )
}
