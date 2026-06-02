/* ── RetinaAI · Root Application ──────────────────────────────────────────
   Uses React Router v7 for real browser history, back/forward, deep links.
   Auth state and scan/patient context live here and flow down via AuthCtx.
──────────────────────────────────────────────────────────────────────────── */
import { useState, useEffect, useCallback } from "react"
import {
  BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation,
} from "react-router-dom"
import { GLOBAL_CSS } from "./theme.js"
import { AuthCtx, RouterCtx } from "./components/Shell.jsx"
import Shell                   from "./components/Shell.jsx"
import { decodeJWT, API }      from "./api.js"

import SplashPage        from "./pages/SplashPage.jsx"
import LoginPage         from "./pages/LoginPage.jsx"
import DashboardPage     from "./pages/DashboardPage.jsx"
import ScanPage          from "./pages/ScanPage.jsx"
import ResultPage        from "./pages/ResultPage.jsx"
import PatientsPage      from "./pages/PatientsPage.jsx"
import PatientDetailPage from "./pages/PatientDetailPage.jsx"
import AdminPanelPage    from "./pages/AdminPanelPage.jsx"
import SettingsPage      from "./pages/SettingsPage.jsx"
import ArchivePage       from "./pages/ArchivePage.jsx"
import ReportsPage       from "./pages/ReportsPage.jsx"

/* ── Route guard wrapper ─────────────────────────────────────────────────── */
function RequireAuth({ user, adminOnly, children }) {
  const location = useLocation()
  if (!user) return <Navigate to="/login" state={{ from: location }} replace/>
  if (adminOnly && user.role !== "hospital_admin") return <Navigate to="/dashboard" replace/>
  return children
}

/* ── RouterCtx bridge — exposes navigate + current to existing components ── */
function RouterBridge({ children }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (
    <RouterCtx.Provider value={{ navigate, current: pathname }}>
      {children}
    </RouterCtx.Provider>
  )
}

/* ── Inner app — has access to React Router hooks ────────────────────────── */
function AppInner() {
  const [user,        setUser]        = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [lastResult,  setLastResult]  = useState(null)
  const [viewPatient, setViewPatient] = useState(null)
  const [patientBackTo, setPatientBackTo] = useState("/patients")
  const navigate = useNavigate()

  /* Rehydrate JWT on first load */
  useEffect(() => {
    const token = localStorage.getItem("ra_token")
    if (!token) { setAuthLoading(false); return }

    const payload = decodeJWT(token)
    if (!payload || payload.exp * 1000 < Date.now()) {
      localStorage.removeItem("ra_token")
      setAuthLoading(false)
      return
    }

    fetch(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(profile => {
        if (profile?.id) setUser(profile)
        else localStorage.removeItem("ra_token")
      })
      .catch(() => localStorage.removeItem("ra_token"))
      .finally(() => setAuthLoading(false))
  }, [])

  const login = useCallback((u) => {
    setUser(u)
    navigate(u.role === "hospital_admin" ? "/admin" : "/dashboard", { replace: true })
  }, [navigate])

  // updateUser — updates auth state in place WITHOUT navigating (used by Settings)
  const updateUser = useCallback((u) => { setUser(u) }, [])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem("ra_token")
    navigate("/login", { replace: true })
  }, [navigate])

  if (authLoading) return null   // wait for JWT rehydration before rendering routes

  return (
    <AuthCtx.Provider value={{ user, login, logout, updateUser }}>
      <style>{GLOBAL_CSS}</style>
      <Routes>
        {/* Public */}
        <Route path="/"       element={<Navigate to="/splash" replace/>}/>
        <Route path="/splash" element={<SplashPage/>}/>
        <Route path="/login"  element={user ? <Navigate to={user.role === "hospital_admin" ? "/admin" : "/dashboard"} replace/> : <LoginPage/>}/>

        {/* Protected — all roles */}
        <Route path="/dashboard" element={
          <RequireAuth user={user}>
            <Shell><DashboardPage onView={p => { setViewPatient(p); setPatientBackTo("/dashboard"); navigate("/patient-detail") }}/></Shell>
          </RequireAuth>
        }/>
        <Route path="/detection" element={
          <RequireAuth user={user}>
            <Shell>
              <ScanPage onResult={r => { setLastResult(r); navigate("/result") }}/>
            </Shell>
          </RequireAuth>
        }/>
        <Route path="/result" element={
          <RequireAuth user={user}>
            <Shell><ResultPage result={lastResult} onViewPatient={p => { setViewPatient(p); setPatientBackTo("/result"); navigate("/patient-detail") }}/></Shell>
          </RequireAuth>
        }/>
        <Route path="/patients" element={
          <RequireAuth user={user}>
            <Shell><PatientsPage onView={p => { setViewPatient(p); setPatientBackTo("/patients"); navigate("/patient-detail") }}/></Shell>
          </RequireAuth>
        }/>
        <Route path="/patient-detail" element={
          <RequireAuth user={user}>
            <Shell><PatientDetailPage patient={viewPatient} backTo={patientBackTo}/></Shell>
          </RequireAuth>
        }/>
        <Route path="/settings" element={
          <RequireAuth user={user}>
            <Shell><SettingsPage/></Shell>
          </RequireAuth>
        }/>
        <Route path="/archive" element={
          <RequireAuth user={user}>
            <Shell><ArchivePage onReport={scan => {
              // handleReport in ArchivePage already pre-fetched images as blob URLs
              // and set scan.image — pass through directly, no overwrite needed
              setLastResult(scan)
              navigate("/result")
            }}/></Shell>
          </RequireAuth>
        }/>
        <Route path="/reports" element={
          <RequireAuth user={user}>
            <Shell><ReportsPage onReport={scan => {
              setLastResult(scan)
              navigate("/result")
            }}/></Shell>
          </RequireAuth>
        }/>

        {/* Admin only */}
        <Route path="/admin" element={
          <RequireAuth user={user} adminOnly>
            <Shell><AdminPanelPage/></Shell>
          </RequireAuth>
        }/>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/splash" replace/>}/>
      </Routes>
    </AuthCtx.Provider>
  )
}

/* ── Root — wraps everything in BrowserRouter + RouterBridge ─────────────── */
export default function App() {
  return (
    <BrowserRouter>
      <RouterBridge>
        <AppInner/>
      </RouterBridge>
    </BrowserRouter>
  )
}
