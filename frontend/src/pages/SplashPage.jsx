import { useEffect } from "react"
import { useRouter } from "../components/Shell.jsx"
import { C } from "../theme.js"
import { Spinner } from "../components/ui.jsx"

export default function SplashPage() {
  const { navigate } = useRouter()

  useEffect(() => {
    const t = setTimeout(() => navigate("/login"), 2800)
    return () => clearTimeout(t)
  }, [])

  return (
    <div style={{
      minHeight: "100vh", background: C.bg,
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      position: "relative", overflow: "hidden",
    }}>
      {/* Blurred background blobs */}
      <div style={{ position: "absolute", top: "8%",  right: "8%",  width: 420, height: 420, borderRadius: "50%", background: C.pale,   opacity: .45, filter: "blur(80px)" }} />
      <div style={{ position: "absolute", bottom: "8%",left: "5%",  width: 320, height: 320, borderRadius: "50%", background: C.pale,   opacity: .35, filter: "blur(60px)" }} />
      <div style={{ position: "absolute", top: "40%",  left: "40%", width: 200, height: 200, borderRadius: "50%", background: C.bg2,    opacity: .6,  filter: "blur(40px)" }} />

      {/* Leaf decoration — top-left */}
      <div style={{ position: "absolute", top: 24, left: 28, opacity: .45 }}>
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
          <path d="M32 8C18 12 10 26 10 38c0 10 8 18 22 18 14 0 22-8 22-18C54 26 46 12 32 8z" fill={C.accent} opacity=".5"/>
          <path d="M32 8 Q36 28 32 56" stroke={C.primary} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
        </svg>
      </div>

      {/* Leaf decoration — bottom-right */}
      <div style={{ position: "absolute", bottom: 20, right: 28, opacity: .35, transform: "rotate(180deg)" }}>
        <svg width="80" height="80" viewBox="0 0 64 64" fill="none">
          <path d="M32 8C18 12 10 26 10 38c0 10 8 18 22 18 14 0 22-8 22-18C54 26 46 12 32 8z" fill={C.accent} opacity=".6"/>
          <path d="M32 8 Q36 28 32 56" stroke={C.primary} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
        </svg>
      </div>

      {/* Centre content */}
      <div style={{ textAlign: "center", zIndex: 1 }} className="fadeIn">
        {/* Logo circle */}
        <div style={{
          width: 96, height: 96, borderRadius: "50%",
          background: C.card, boxShadow: C.shadowLg,
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 28px",
          border: `2px solid ${C.pale}`,
        }}>
          <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
            <path d="M23 6C13 6 6 14 6 23s7 17 17 17 17-8 17-17S33 6 23 6z" fill={C.pale} stroke={C.primary} strokeWidth="1.4"/>
            <circle cx="23" cy="23" r="7.5" fill={C.primary}/>
            <circle cx="26" cy="20" r="2.8" fill="white" opacity=".65"/>
            {/* Leaf on top */}
            <path d="M20 7 Q23 2 26 7" stroke={C.accent} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
          </svg>
        </div>

        <h1 style={{ fontSize: 34, fontWeight: 800, color: C.primary, letterSpacing: "-0.6px", marginBottom: 8 }}>
          RetinaAI
        </h1>
        <p style={{ color: C.muted, fontSize: 14, marginBottom: 52, lineHeight: 1.5 }}>
          Advanced Diagnostics Rooted in<br/>Human Care
        </p>

        {/* Progress */}
        <div style={{ width: 230, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, justifyContent: "center" }}>
            <Spinner size={13} color={C.accent} />
            <span style={{ fontSize: 10, color: C.faint, letterSpacing: 1.8, fontWeight: 700, textTransform: "uppercase" }}>
              Initializing Clinical Suite
            </span>
          </div>
          <div style={{ height: 3, background: C.border, borderRadius: 2, overflow: "hidden" }}>
            <div style={{
              height: "100%",
              background: `linear-gradient(90deg, ${C.accent}, ${C.primary})`,
              borderRadius: 2,
              animation: "progBar 2.6s ease forwards",
            }} />
          </div>
        </div>
      </div>

      <div style={{ position: "absolute", bottom: 22, color: C.faint, fontSize: 11 }}>
        RetinaAI © 2025 • Version 3.0.0
      </div>
    </div>
  )
}
