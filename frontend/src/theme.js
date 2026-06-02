/* ── RetinaAI Design System ─────────────────────────────────────────────── */

export const C = {
  bg:        "#EDE8DC",
  bg1:       "#F5F1EA",
  bg2:       "#E4DDD2",
  bg3:       "#D6CEBF",
  card:      "#FFFFFF",
  border:    "#E0D9CE",
  borderHi:  "#BAB2A6",
  primary:   "#1B4332",
  mid:       "#2D6A4F",
  accent:    "#40916C",
  light:     "#74C69D",
  pale:      "#D8F3DC",
  paleDeep:  "#B7E4C7",
  text:      "#1C1917",
  sub:       "#374151",
  muted:     "#6B7280",
  faint:     "#9CA3AF",
  red:       "#DC2626",
  redPale:   "#FEE2E2",
  amber:     "#92400E",
  amberMid:  "#B45309",
  amberPale: "#FDE68A",
  amberBg:   "#FFFBEB",
  shadow:    "0 1px 3px rgba(27,67,50,.08), 0 1px 2px rgba(0,0,0,.04)",
  shadowMd:  "0 4px 12px rgba(27,67,50,.10), 0 2px 4px rgba(0,0,0,.05)",
  shadowLg:  "0 10px 24px rgba(27,67,50,.12), 0 4px 8px rgba(0,0,0,.06)",
}

export const DRC      = ["#059669","#65A30D","#D97706","#DC2626","#7F1D1D"]
export const DRBG     = ["#D1FAE5","#ECFCCB","#FEF3C7","#FEE2E2","#FEE2E2"]
export const DR       = ["Normal","Mild NPDR","Moderate NPDR","Severe NPDR","Proliferative DR"]
export const DR_STAGE = ["Stage 0 (Normal)","Stage 1 (Mild)","Stage 2 (Mod.)","Stage 3 (Severe)","Stage 4 (Prolif.)"]
export const RISK     = [3, 18, 42, 68, 93]
export const RISK_LBL = ["Very Low","Low","Moderate","High","Very High"]
export const URGENCY  = ["Routine","Monitoring","Monitoring","Urgent","Emergency"]
export const URG_C    = ["#059669","#40916C","#D97706","#DC2626","#7F1D1D"]
export const URG_BG   = ["#D1FAE5","#D8F3DC","#FEF3C7","#FEE2E2","#FEE2E2"]

export const GLOBAL_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
*{box-sizing:border-box;margin:0;padding:0;}
body{background:${C.bg};color:${C.text};font-family:'Inter',sans-serif;font-size:14px;letter-spacing:.1px;}
input,select,textarea,button{font-family:'Inter',sans-serif;}
input:focus,select:focus,textarea:focus{outline:none;}
button{cursor:pointer;}
::-webkit-scrollbar{width:5px;height:5px;}
::-webkit-scrollbar-track{background:${C.bg2};}
::-webkit-scrollbar-thumb{background:${C.borderHi};border-radius:3px;}
::-webkit-scrollbar-thumb:hover{background:${C.muted};}

@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes progBar{from{width:0%}to{width:100%}}

.fadeUp {animation:fadeUp .35s ease both;}
.fadeUp1{animation:fadeUp .35s ease .07s both;}
.fadeUp2{animation:fadeUp .35s ease .14s both;}
.fadeUp3{animation:fadeUp .35s ease .21s both;}
.fadeUp4{animation:fadeUp .35s ease .28s both;}
.fadeIn {animation:fadeIn  .3s  ease both;}

/* Buttons */
.btn-primary{background:${C.primary};color:#fff;border:none;border-radius:9px;font-weight:600;font-size:14px;padding:11px 22px;transition:all .18s;display:inline-flex;align-items:center;gap:8px;justify-content:center;}
.btn-primary:hover{background:${C.mid};box-shadow:${C.shadowMd};}
.btn-primary:disabled{background:${C.bg3};color:${C.muted};cursor:not-allowed;box-shadow:none;}
.btn-outline{background:transparent;color:${C.primary};border:1.5px solid ${C.primary};border-radius:9px;font-weight:600;font-size:14px;padding:10px 22px;transition:all .18s;display:inline-flex;align-items:center;gap:8px;justify-content:center;}
.btn-outline:hover{background:${C.pale};}
.btn-amber{background:${C.amber};color:#fff;border:none;border-radius:9px;font-weight:600;font-size:14px;padding:11px 22px;transition:all .18s;display:inline-flex;align-items:center;gap:8px;justify-content:center;}
.btn-amber:hover{background:${C.amberMid};}
.btn-ghost{background:transparent;color:${C.sub};border:1px solid ${C.border};border-radius:8px;font-weight:500;font-size:13px;padding:8px 16px;transition:all .18s;display:inline-flex;align-items:center;gap:6px;}
.btn-ghost:hover{border-color:${C.borderHi};background:${C.bg1};}
.btn-danger{background:transparent;color:${C.red};border:1px solid ${C.red}40;border-radius:8px;font-weight:500;font-size:12px;padding:6px 12px;transition:all .18s;}
.btn-danger:hover{background:${C.redPale};}
.btn-sm{background:${C.primary};color:#fff;border:none;border-radius:7px;font-weight:600;font-size:12px;padding:6px 14px;transition:all .18s;}
.btn-sm:hover{background:${C.mid};}
.btn-icon{background:transparent;border:none;display:flex;align-items:center;justify-content:center;border-radius:8px;padding:7px;transition:background .15s;color:${C.muted};}
.btn-icon:hover{background:${C.bg2};color:${C.sub};}

/* Inputs */
.inp{background:${C.bg1};border:1.5px solid ${C.border};border-radius:9px;padding:10px 14px;color:${C.text};font-size:14px;width:100%;transition:border-color .18s,background .18s;}
.inp:focus{border-color:${C.accent};background:#fff;}
.inp::placeholder{color:${C.faint};}
.lbl{font-size:11px;color:${C.sub};display:block;margin-bottom:6px;letter-spacing:.6px;font-weight:600;text-transform:uppercase;}

/* Cards */
.card{background:${C.card};border:1px solid ${C.border};border-radius:14px;padding:20px;box-shadow:${C.shadow};}
.card-hover{transition:all .18s;}
.card-hover:hover{box-shadow:${C.shadowMd};border-color:${C.borderHi};}

/* Misc */
.pill{display:inline-flex;align-items:center;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;}
.table-row{display:grid;align-items:center;padding:13px 20px;border-bottom:1px solid ${C.border}40;transition:background .15s;}
.table-row:hover{background:${C.bg1};}
.sidebar-item{display:flex;align-items:center;gap:10px;padding:9px 14px;border-radius:9px;border:none;width:100%;background:transparent;color:${C.muted};transition:all .15s;font-size:13px;font-weight:500;text-align:left;}
.sidebar-item:hover{background:${C.bg};color:${C.sub};}
.sidebar-item.active{background:${C.pale};color:${C.primary};font-weight:600;}
.topbar-tab{background:none;border:none;font-family:inherit;font-size:14px;font-weight:500;color:${C.muted};padding:8px 14px;border-radius:8px;position:relative;transition:all .15s;cursor:pointer;letter-spacing:-.1px;}
.topbar-tab:hover{color:${C.sub};background:${C.bg1};}
.topbar-tab.active{color:${C.primary};font-weight:700;background:${C.pale};}
.topbar-tab.active::after{content:'';position:absolute;bottom:-17px;left:12px;right:12px;height:2.5px;background:${C.primary};border-radius:2px;}
`
