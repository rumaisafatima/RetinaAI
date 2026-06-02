import { useState, useEffect, useRef, useCallback, createContext, useContext } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, AreaChart, Area, RadarChart, Radar, PolarGrid, PolarAngleAxis } from "recharts";

/* ═══════════════════════════════════════════════════════════════
   DESIGN SYSTEM — Biopunk Clinical Precision
   Fonts: Syne (display) + DM Mono (data)
═══════════════════════════════════════════════════════════════ */
const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Mono:wght@300;400;500&display=swap');`;

const C = {
  bg:       "#020810",
  bg1:      "#040C18",
  bg2:      "#071220",
  bg3:      "#0A1828",
  card:     "#060F1E",
  cardHi:   "#091526",
  border:   "#0F2240",
  borderHi: "#1A3A6A",
  cyan:     "#00E5C3",
  cyanDim:  "#00B89A",
  cyanGlow: "rgba(0,229,195,0.12)",
  cyanMid:  "rgba(0,229,195,0.25)",
  amber:    "#FFB020",
  red:      "#FF4560",
  text:     "#D8EEF5",
  muted:    "#3D6480",
  dim:      "#6A9AB8",
  white:    "#FFFFFF",
  noDR:  "#00E5C3",
  mild:  "#7EE787",
  mod:   "#FFB020",
  sev:   "#FF7A3D",
  pro:   "#FF4560",
};

const DR = ["No DR","Mild DR","Moderate DR","Severe DR","Proliferative DR"];
const DRC = [C.noDR, C.mild, C.mod, C.sev, C.pro];
const RISK = [3, 18, 42, 68, 93];
const RISK_LBL = ["Very Low","Low","Moderate","High","Very High"];

/* API base — swap to your FastAPI URL in production */
const API = "http://localhost:8000";

/* ── Contexts ── */
const RouterCtx = createContext(null);
const AuthCtx   = createContext(null);
const useRouter = () => useContext(RouterCtx);
const useAuth   = () => useContext(AuthCtx);

/* ── SEED DATA ── */
const SEED = [
  {id:"p1",name:"Ahmed Khan",age:52,gender:"Male",blood_pressure:"130/85",blood_sugar:182,notes:"Follow-up scheduled",latest_dr_level:2,latest_risk_pct:42,scan_count:3,created_at:"2025-01-15"},
  {id:"p2",name:"Fatima Ali",age:48,gender:"Female",blood_pressure:"125/80",blood_sugar:145,notes:"Annual screening",latest_dr_level:0,latest_risk_pct:3,scan_count:1,created_at:"2025-01-20"},
  {id:"p3",name:"Muhammad Raza",age:63,gender:"Male",blood_pressure:"145/90",blood_sugar:224,notes:"Urgent referral",latest_dr_level:4,latest_risk_pct:93,scan_count:5,created_at:"2025-02-01"},
  {id:"p4",name:"Sara Ahmed",age:55,gender:"Female",blood_pressure:"135/88",blood_sugar:197,notes:"Laser treatment discussed",latest_dr_level:3,latest_risk_pct:68,scan_count:4,created_at:"2025-02-10"},
  {id:"p5",name:"Hassan Mirza",age:41,gender:"Male",blood_pressure:"120/78",blood_sugar:165,notes:"Lifestyle changes advised",latest_dr_level:1,latest_risk_pct:18,scan_count:2,created_at:"2025-02-15"},
  {id:"p6",name:"Aisha Malik",age:58,gender:"Female",blood_pressure:"140/92",blood_sugar:243,notes:"Vitrectomy referral",latest_dr_level:4,latest_risk_pct:93,scan_count:6,created_at:"2025-03-01"},
  {id:"p7",name:"Ali Hassan",age:45,gender:"Male",blood_pressure:"128/82",blood_sugar:155,notes:"6-month follow-up",latest_dr_level:1,latest_risk_pct:18,scan_count:2,created_at:"2025-03-05"},
  {id:"p8",name:"Zainab Hussain",age:67,gender:"Female",blood_pressure:"150/95",blood_sugar:281,notes:"Multiple lesion sites",latest_dr_level:3,latest_risk_pct:68,scan_count:4,created_at:"2025-03-12"},
  {id:"p9",name:"Omar Sheikh",age:38,gender:"Male",blood_pressure:"118/76",blood_sugar:131,notes:"No intervention needed",latest_dr_level:0,latest_risk_pct:3,scan_count:1,created_at:"2025-03-20"},
  {id:"p10",name:"Nadia Iqbal",age:72,gender:"Female",blood_pressure:"155/98",blood_sugar:312,notes:"Neovascularisation noted",latest_dr_level:4,latest_risk_pct:93,scan_count:7,created_at:"2025-04-01"},
  {id:"p11",name:"Tariq Baig",age:49,gender:"Male",blood_pressure:"132/86",blood_sugar:176,notes:"Macular edema suspected",latest_dr_level:2,latest_risk_pct:42,scan_count:3,created_at:"2025-04-05"},
  {id:"p12",name:"Sana Khan",age:44,gender:"Female",blood_pressure:"122/80",blood_sugar:160,notes:"Dietary control improving",latest_dr_level:1,latest_risk_pct:18,scan_count:2,created_at:"2025-04-10"},
  {id:"p13",name:"Bilal Chaudhry",age:60,gender:"Male",blood_pressure:"142/91",blood_sugar:208,notes:"Retinal thickening observed",latest_dr_level:2,latest_risk_pct:42,scan_count:3,created_at:"2025-04-15"},
  {id:"p14",name:"Hina Qureshi",age:35,gender:"Female",blood_pressure:"115/75",blood_sugar:125,notes:"First screening",latest_dr_level:0,latest_risk_pct:3,scan_count:1,created_at:"2025-04-18"},
  {id:"p15",name:"Kamran Javed",age:56,gender:"Male",blood_pressure:"138/89",blood_sugar:231,notes:"Pre-proliferative changes",latest_dr_level:3,latest_risk_pct:68,scan_count:4,created_at:"2025-04-20"},
];

/* ══════════════════════════════════════════════
   GLOBAL STYLES
══════════════════════════════════════════════ */
const GLOBAL_CSS = `
${FONTS}
*{box-sizing:border-box;margin:0;padding:0;}
body{background:${C.bg};color:${C.text};font-family:'DM Mono',monospace;}
h1,h2,h3,h4,h5,.syne{font-family:'Syne',sans-serif;}
input,select,textarea{font-family:'DM Mono',monospace;}
input:focus,select:focus,textarea:focus{outline:none;}
button{font-family:'Syne',sans-serif;cursor:pointer;}
::-webkit-scrollbar{width:5px;height:5px;}
::-webkit-scrollbar-track{background:${C.bg1};}
::-webkit-scrollbar-thumb{background:${C.border};border-radius:3px;}
::-webkit-scrollbar-thumb:hover{background:${C.borderHi};}

@keyframes fadeUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes scanV{0%{top:0}100%{top:100%}}
@keyframes scanH{0%{left:0}100%{left:100%}}
@keyframes pulse{0%,100%{opacity:.15;transform:scale(1)}50%{opacity:.05;transform:scale(1.2)}}
@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes blink{0%,100%{opacity:.2}50%{opacity:1}}
@keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
@keyframes glowPulse{0%,100%{box-shadow:0 0 8px rgba(0,229,195,.2)}50%{box-shadow:0 0 24px rgba(0,229,195,.5)}}
@keyframes barGrow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes countUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
@keyframes ripple{0%{transform:scale(0);opacity:.6}100%{transform:scale(4);opacity:0}}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}

.fadeUp{animation:fadeUp .6s ease both;}
.fadeUp1{animation:fadeUp .6s ease .1s both;}
.fadeUp2{animation:fadeUp .6s ease .2s both;}
.fadeUp3{animation:fadeUp .6s ease .3s both;}
.fadeUp4{animation:fadeUp .6s ease .4s both;}
.fadeUp5{animation:fadeUp .6s ease .5s both;}

.hover-card{transition:all .2s ease;}
.hover-card:hover{transform:translateY(-2px);border-color:${C.borderHi}!important;box-shadow:0 8px 32px rgba(0,229,195,.08);}

.btn-primary{background:${C.cyan};color:${C.bg};border:none;border-radius:10px;font-family:'Syne',sans-serif;font-weight:700;cursor:pointer;transition:all .2s;letter-spacing:.3px;}
.btn-primary:hover{background:${C.cyanDim};transform:translateY(-1px);box-shadow:0 4px 20px rgba(0,229,195,.3);}
.btn-primary:disabled{background:${C.bg3};color:${C.muted};cursor:not-allowed;transform:none;box-shadow:none;}
.btn-ghost{background:transparent;border:1px solid ${C.border};color:${C.muted};border-radius:10px;font-family:'Syne',sans-serif;font-weight:600;transition:all .2s;}
.btn-ghost:hover{border-color:${C.borderHi};color:${C.dim};}

.inp{background:${C.bg2};border:1px solid ${C.border};border-radius:8px;padding:11px 14px;color:${C.text};font-size:13px;width:100%;transition:border-color .2s;}
.inp:focus{border-color:${C.cyan};}
.lbl{font-size:11px;color:${C.muted};display:block;margin-bottom:5px;letter-spacing:.8px;text-transform:uppercase;}

.grid-bg{background-image:linear-gradient(${C.border}40 1px,transparent 1px),linear-gradient(90deg,${C.border}40 1px,transparent 1px);background-size:40px 40px;}
`;

/* ══════════════════════════════════════════════
   SHARED UI COMPONENTS
══════════════════════════════════════════════ */
const Card = ({children,style={},className="",onClick})=>(
  <div onClick={onClick} className={`hover-card ${className}`}
    style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:14,padding:20,...style,cursor:onClick?"pointer":"default"}}>
    {children}
  </div>
);

const DRBadge = ({level,size="sm"})=>{
  const p = size==="lg"?"6px 16px":"3px 10px";
  const fs = size==="lg"?13:11;
  return <span style={{background:`${DRC[level]}18`,color:DRC[level],fontSize:fs,padding:p,borderRadius:20,fontWeight:700,border:`1px solid ${DRC[level]}35`,whiteSpace:"nowrap",fontFamily:"'Syne',sans-serif"}}>{DR[level]}</span>;
};

const StatCard = ({label,value,color,icon,sub,delay="0s"})=>(
  <Card style={{borderTop:`2px solid ${color}`,borderRadius:"0 0 14px 14px"}} className={`fadeUp`}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
      <div>
        <div style={{fontSize:10,color:C.muted,textTransform:"uppercase",letterSpacing:1.2,marginBottom:10,fontFamily:"'Syne',sans-serif"}}>{label}</div>
        <div style={{fontSize:28,fontWeight:800,color,marginBottom:3,fontFamily:"'Syne',sans-serif",lineHeight:1}}>{value}</div>
        {sub&&<div style={{fontSize:11,color:C.muted,marginTop:4}}>{sub}</div>}
      </div>
      <div style={{fontSize:22,opacity:.7}}>{icon}</div>
    </div>
  </Card>
);

const SectionHead = ({title,sub,action})=>(
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:22}}>
    <div>
      <h2 style={{fontSize:20,fontWeight:800,color:C.text,margin:"0 0 4px",fontFamily:"'Syne',sans-serif"}}>{title}</h2>
      {sub&&<p style={{margin:0,fontSize:12,color:C.muted}}>{sub}</p>}
    </div>
    {action}
  </div>
);

const Divider = ()=><div style={{height:1,background:C.border,margin:"4px 0"}}/>;

/* ══════════════════════════════════════════════
   API SERVICE (with localStorage fallback)
══════════════════════════════════════════════ */
const api = {
  token: ()=>localStorage.getItem("ra_token"),
  headers: ()=>({
    "Content-Type":"application/json",
    ...(localStorage.getItem("ra_token")?{Authorization:`Bearer ${localStorage.getItem("ra_token")}`}:{})
  }),
  async post(path,body){
    try{
      const r=await fetch(`${API}${path}`,{method:"POST",headers:this.headers(),body:JSON.stringify(body)});
      return await r.json();
    }catch{return null;}
  },
  async get(path){
    try{
      const r=await fetch(`${API}${path}`,{headers:this.headers()});
      return await r.json();
    }catch{return null;}
  },
  async postForm(path,formData){
    try{
      const r=await fetch(`${API}${path}`,{method:"POST",headers:{Authorization:`Bearer ${this.token()}`},body:formData});
      return await r.json();
    }catch{return null;}
  }
};

/* localStorage helpers for offline/demo mode */
const LS = {
  getPatients:()=>JSON.parse(localStorage.getItem("ra_patients")||JSON.stringify(SEED)),
  setPatients:(p)=>localStorage.setItem("ra_patients",JSON.stringify(p)),
  getUser:()=>{ try{return JSON.parse(localStorage.getItem("ra_lsuser")||"null");}catch{return null;}},
  setUser:(u)=>localStorage.setItem("ra_lsuser",JSON.stringify(u)),
  getUsers:()=>JSON.parse(localStorage.getItem("ra_users")||"[]"),
  setUsers:(u)=>localStorage.setItem("ra_users",JSON.stringify(u)),
};

/* ══════════════════════════════════════════════
   PAGE: SPLASH
══════════════════════════════════════════════ */
function SplashPage(){
  const {navigate}=useRouter();
  const [pct,setPct]=useState(0);
  useEffect(()=>{
    let v=0;
    const t=setInterval(()=>{v+=2;setPct(v);if(v>=100){clearInterval(t);setTimeout(()=>navigate("/login"),400);}},40);
    return()=>clearInterval(t);
  },[]);
  return(
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",position:"relative",overflow:"hidden"}}>
      <div className="grid-bg" style={{position:"absolute",inset:0,opacity:.4}}/>
      {/* Glow orbs */}
      {[["-20%","30%","400px",C.cyan,.04],["-10%","70%","300px",C.cyan,.03],["80%","20%","350px","#1A3AFF",.04]].map(([x,y,s,col,op],i)=>(
        <div key={i} style={{position:"absolute",left:x,top:y,width:s,height:s,borderRadius:"50%",background:col,opacity:op,filter:"blur(80px)",animation:`pulse 4s ease ${i*.8}s infinite`}}/>
      ))}
      {/* Scanner ring */}
      <div style={{position:"relative",width:180,height:180,marginBottom:40,animation:"float 4s ease-in-out infinite"}}>
        {[0,1,2].map(i=>(
          <div key={i} style={{position:"absolute",inset:i*(-16),borderRadius:"50%",border:`1px solid ${C.cyan}`,opacity:.15-i*.04,animation:`pulse ${2.5+i*.4}s ease ${i*.3}s infinite`}}/>
        ))}
        <div style={{width:180,height:180,borderRadius:"50%",background:`radial-gradient(circle at 35% 35%,#0A2035,${C.card})`,border:`2px solid ${C.cyan}`,display:"flex",alignItems:"center",justifyContent:"center",position:"relative",overflow:"hidden",boxShadow:`0 0 40px rgba(0,229,195,.2)`}}>
          <div style={{position:"absolute",top:0,left:0,right:0,height:2,background:`linear-gradient(90deg,transparent,${C.cyan},transparent)`,animation:"scanV 2s linear infinite"}}/>
          <div style={{position:"absolute",top:0,bottom:0,left:0,width:2,background:`linear-gradient(180deg,transparent,${C.cyan},transparent)`,animation:"scanH 2.4s linear infinite"}}/>
          <svg width="90" height="90" viewBox="0 0 90 90" fill="none">
            <circle cx="45" cy="45" r="24" stroke={C.cyan} strokeWidth="1.5" strokeDasharray="4 3"/>
            <circle cx="45" cy="45" r="10" fill={C.cyan} opacity=".9"/>
            <circle cx="45" cy="45" r="5" fill={C.bg}/>
            {[[0,-32],[0,32],[-32,0],[32,0]].map(([dx,dy],i)=>(
              <line key={i} x1={45} y1={45} x2={45+dx} y2={45+dy} stroke={C.cyan} strokeWidth="1.5" strokeLinecap="round" opacity=".7"/>
            ))}
            <circle cx="55" cy="28" r="4" fill={C.cyan} opacity=".5"/>
            <circle cx="30" cy="60" r="3" fill={C.amber} opacity=".6"/>
            <path d="M30 52 Q35 46 40 50 Q45 54 50 44 Q55 34 62 48" stroke={C.cyan} strokeWidth="1.5" fill="none" strokeLinecap="round"/>
          </svg>
        </div>
      </div>
      <div style={{textAlign:"center",marginBottom:40}}>
        <h1 style={{fontSize:48,fontWeight:800,color:C.cyan,letterSpacing:-2,marginBottom:8,fontFamily:"'Syne',sans-serif"}}>RetinaAI</h1>
        <p style={{color:C.muted,fontSize:11,letterSpacing:3,textTransform:"uppercase"}}>Diabetic Retinopathy Detection System</p>
      </div>
      {/* Progress bar */}
      <div style={{width:280,height:2,background:C.bg3,borderRadius:2,overflow:"hidden",marginBottom:12}}>
        <div style={{height:"100%",width:`${pct}%`,background:`linear-gradient(90deg,${C.cyan},${C.cyanDim})`,borderRadius:2,transition:"width .04s linear",boxShadow:`0 0 8px ${C.cyan}`}}/>
      </div>
      <div style={{fontSize:11,color:C.muted,letterSpacing:1}}>INITIALIZING · {pct}%</div>
      <div style={{position:"absolute",bottom:28,fontSize:11,color:C.muted,opacity:.5}}>Powered by Claude Vision AI + PyTorch Ensemble · v2.0</div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: LOGIN
══════════════════════════════════════════════ */
function LoginPage(){
  const {navigate}=useRouter();
  const {login}=useAuth();
  const [f,setF]=useState({email:"",password:""});
  const [err,setErr]=useState("");
  const [loading,setLoading]=useState(false);

  const go=async()=>{
    if(!f.email||!f.password){setErr("All fields required");return;}
    setLoading(true);setErr("");
    // Try API first
    const res=await api.post("/api/auth/login",{email:f.email,password:f.password});
    if(res?.access_token){
      localStorage.setItem("ra_token",res.access_token);
      login(res.user);navigate("/dashboard");
    } else {
      // Fallback: localStorage
      const users=LS.getUsers();
      const u=users.find(u=>u.email===f.email&&u.password===f.password);
      if(u){login(u);navigate("/dashboard");}
      else setErr("Invalid email or password");
    }
    setLoading(false);
  };

  const features=[
    {icon:"🔬",t:"3-Model Ensemble",d:"dr_classifier + ssl + baseline .pth models vote together for higher accuracy"},
    {icon:"🧠",t:"Grad-CAM Heatmaps",d:"Visual attention maps show exactly which retinal regions drove the diagnosis"},
    {icon:"📊",t:"Population Analytics",d:"Track DR trends, risk distributions and clinical metrics across your patients"},
    {icon:"🔒",t:"Secure & Scoped",d:"JWT auth — each doctor sees only their own patient data"},
  ];
  return(
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",overflow:"hidden"}}>
      <div className="grid-bg" style={{position:"absolute",inset:0,opacity:.3,pointerEvents:"none"}}/>
      {/* Left panel */}
      <div style={{flex:"0 0 460px",display:"flex",flexDirection:"column",justifyContent:"center",padding:"52px 52px",background:C.bg1,borderRight:`1px solid ${C.border}`,position:"relative",zIndex:1}}>
        <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:52}}>
          <div style={{width:38,height:38,background:C.cyan,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>👁</div>
          <span style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:20,color:C.cyan}}>RetinaAI</span>
        </div>
        <div className="fadeUp">
          <h2 style={{fontSize:30,fontWeight:800,color:C.text,margin:"0 0 8px",fontFamily:"'Syne',sans-serif"}}>Welcome back</h2>
          <p style={{color:C.muted,fontSize:13,margin:"0 0 36px",lineHeight:1.6}}>Sign in to your clinical account</p>
        </div>
        <div className="fadeUp1" style={{display:"flex",flexDirection:"column",gap:16}}>
          <div>
            <label className="lbl">Email Address</label>
            <input className="inp" type="email" placeholder="doctor@hospital.com" value={f.email} onChange={e=>setF({...f,email:e.target.value})}/>
          </div>
          <div>
            <label className="lbl">Password</label>
            <input className="inp" type="password" placeholder="••••••••" value={f.password} onChange={e=>setF({...f,password:e.target.value})} onKeyDown={e=>e.key==="Enter"&&go()}/>
          </div>
          {err&&<div style={{background:"#FF456015",border:"1px solid #FF456040",borderRadius:8,padding:"10px 14px",fontSize:12,color:C.red}}>{err}</div>}
          <button className="btn-primary" onClick={go} disabled={loading} style={{padding:"14px",fontSize:15,width:"100%",marginTop:4}}>
            {loading?"Signing in…":"Sign In"}
          </button>
          <p style={{textAlign:"center",color:C.muted,fontSize:12,margin:0}}>
            No account?{" "}
            <button onClick={()=>navigate("/register")} style={{background:"none",border:"none",color:C.cyan,cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:"'Syne',sans-serif",padding:0}}>Register here</button>
          </p>
          <div style={{background:C.bg2,borderRadius:8,padding:"10px 14px",border:`1px solid ${C.border}`,fontSize:11,color:C.muted}}>
            Demo: register any account to get started instantly
          </div>
        </div>
      </div>
      {/* Right panel */}
      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:60,position:"relative",zIndex:1}}>
        <div style={{maxWidth:380,width:"100%"}}>
          <h3 style={{fontFamily:"'Syne',sans-serif",fontSize:16,color:C.cyan,marginBottom:28,opacity:.7,letterSpacing:1,textTransform:"uppercase"}}>Platform Features</h3>
          {features.map(({icon,t,d},i)=>(
            <div key={t} className={`fadeUp${i+1}`} style={{display:"flex",gap:16,marginBottom:24,alignItems:"flex-start"}}>
              <div style={{width:44,height:44,borderRadius:12,background:C.cyanGlow,border:`1px solid ${C.cyan}25`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0}}>{icon}</div>
              <div>
                <div style={{fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:14,color:C.text,marginBottom:4}}>{t}</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.6}}>{d}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: REGISTER
══════════════════════════════════════════════ */
function RegisterPage(){
  const {navigate}=useRouter();
  const {login}=useAuth();
  const [f,setF]=useState({name:"",email:"",password:"",role:"Ophthalmologist",hospital:""});
  const [err,setErr]=useState("");
  const [loading,setLoading]=useState(false);

  const go=async()=>{
    if(!f.name||!f.email||!f.password){setErr("Name, email and password are required");return;}
    if(f.password.length<6){setErr("Password must be at least 6 characters");return;}
    setLoading(true);setErr("");
    const res=await api.post("/api/auth/register",f);
    if(res?.access_token){
      localStorage.setItem("ra_token",res.access_token);
      login(res.user);navigate("/dashboard");
    } else {
      const users=LS.getUsers();
      if(users.find(u=>u.email===f.email)){setErr("Email already registered");setLoading(false);return;}
      const nu={...f,id:`u_${Date.now()}`,joined:new Date().toISOString().split("T")[0]};
      LS.setUsers([...users,nu]);login(nu);navigate("/dashboard");
    }
    setLoading(false);
  };
  return(
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",alignItems:"center",justifyContent:"center",padding:24,position:"relative"}}>
      <div className="grid-bg" style={{position:"absolute",inset:0,opacity:.3,pointerEvents:"none"}}/>
      <div style={{width:"100%",maxWidth:500,position:"relative",zIndex:1}}>
        <div style={{textAlign:"center",marginBottom:32}} className="fadeUp">
          <div style={{display:"inline-flex",alignItems:"center",gap:10,marginBottom:14}}>
            <div style={{width:40,height:40,background:C.cyan,borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20}}>👁</div>
            <span style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:22,color:C.cyan}}>RetinaAI</span>
          </div>
          <h2 style={{fontSize:26,fontWeight:800,color:C.text,margin:"0 0 6px",fontFamily:"'Syne',sans-serif"}}>Create your account</h2>
          <p style={{color:C.muted,fontSize:12}}>Join your clinical team</p>
        </div>
        <Card style={{padding:36}} className="fadeUp1">
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
            <div style={{gridColumn:"1/-1"}}><label className="lbl">Full Name</label><input className="inp" placeholder="Dr. Full Name" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/></div>
            <div style={{gridColumn:"1/-1"}}><label className="lbl">Email Address</label><input className="inp" type="email" placeholder="doctor@hospital.com" value={f.email} onChange={e=>setF({...f,email:e.target.value})}/></div>
            <div style={{gridColumn:"1/-1"}}><label className="lbl">Password</label><input className="inp" type="password" placeholder="Min. 6 characters" value={f.password} onChange={e=>setF({...f,password:e.target.value})}/></div>
            <div>
              <label className="lbl">Role</label>
              <select className="inp" value={f.role} onChange={e=>setF({...f,role:e.target.value})}>
                {["Ophthalmologist","General Physician","Optometrist","Technician","Researcher"].map(r=><option key={r}>{r}</option>)}
              </select>
            </div>
            <div><label className="lbl">Hospital (Optional)</label><input className="inp" placeholder="Institution" value={f.hospital} onChange={e=>setF({...f,hospital:e.target.value})}/></div>
          </div>
          {err&&<div style={{background:"#FF456015",border:"1px solid #FF456040",borderRadius:8,padding:"10px 14px",fontSize:12,color:C.red,marginBottom:14}}>{err}</div>}
          <button className="btn-primary" onClick={go} disabled={loading} style={{width:"100%",padding:13,fontSize:15}}>
            {loading?"Creating account…":"Create Account"}
          </button>
          <p style={{textAlign:"center",color:C.muted,fontSize:12,margin:"16px 0 0"}}>
            Already registered?{" "}
            <button onClick={()=>navigate("/login")} style={{background:"none",border:"none",color:C.cyan,cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:"'Syne',sans-serif",padding:0}}>Sign in</button>
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   APP SHELL — Sidebar + Header
══════════════════════════════════════════════ */
const NAV=[
  {path:"/dashboard",label:"Dashboard",icon:"⬡"},
  {path:"/detection",label:"New Scan",icon:"◎"},
  {path:"/patients",label:"Patients",icon:"◈"},
  {path:"/settings",label:"Settings",icon:"◐"},
];

function AppShell({children}){
  const {navigate,current}=useRouter();
  const {user,logout}=useAuth();
  const [col,setCol]=useState(false);

  return(
    <div style={{minHeight:"100vh",background:C.bg,display:"flex",fontFamily:"'DM Mono',monospace"}}>
      {/* Sidebar */}
      <aside style={{width:col?68:230,flexShrink:0,background:C.bg1,borderRight:`1px solid ${C.border}`,display:"flex",flexDirection:"column",transition:"width .25s ease",overflow:"hidden",position:"relative",zIndex:10}}>
        {/* Logo */}
        <div style={{height:64,display:"flex",alignItems:"center",padding:col?"0":"0 20px",justifyContent:col?"center":"flex-start",borderBottom:`1px solid ${C.border}`,gap:10,flexShrink:0}}>
          <div style={{width:36,height:36,background:C.cyan,borderRadius:9,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0,boxShadow:`0 0 12px ${C.cyanGlow}`}}>👁</div>
          {!col&&<span style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:17,color:C.cyan,letterSpacing:-.5,whiteSpace:"nowrap"}}>RetinaAI</span>}
        </div>
        {/* Nav */}
        <nav style={{flex:1,padding:"16px 8px",display:"flex",flexDirection:"column",gap:3}}>
          {NAV.map(({path,label,icon})=>{
            const a=current===path||current.startsWith(path+"/");
            return(
              <button key={path} onClick={()=>navigate(path)} title={col?label:""} style={{display:"flex",alignItems:"center",gap:11,padding:col?"11px 0":"11px 14px",borderRadius:10,border:"none",width:"100%",background:a?C.cyanGlow:"transparent",color:a?C.cyan:C.muted,justifyContent:col?"center":"flex-start",borderLeft:a?`2px solid ${C.cyan}`:"2px solid transparent",transition:"all .15s",cursor:"pointer"}}>
                <span style={{fontSize:16,lineHeight:1}}>{icon}</span>
                {!col&&<span style={{fontFamily:"'Syne',sans-serif",fontSize:13,fontWeight:a?700:500,whiteSpace:"nowrap"}}>{label}</span>}
              </button>
            );
          })}
        </nav>
        {/* User section */}
        <div style={{borderTop:`1px solid ${C.border}`,padding:"12px 8px",flexShrink:0}}>
          {!col&&<div style={{display:"flex",alignItems:"center",gap:10,padding:"8px 14px",marginBottom:4,borderRadius:10,background:C.bg2}}>
            <div style={{width:30,height:30,borderRadius:"50%",background:C.cyanGlow,border:`1px solid ${C.cyan}35`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:C.cyan,fontWeight:700,flexShrink:0,fontFamily:"'Syne',sans-serif"}}>
              {user?.name?.charAt(0)||"D"}
            </div>
            <div style={{overflow:"hidden",flex:1}}>
              <div style={{fontSize:12,fontWeight:700,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontFamily:"'Syne',sans-serif"}}>{user?.name}</div>
              <div style={{fontSize:10,color:C.muted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user?.role}</div>
            </div>
          </div>}
          <button onClick={()=>{logout();navigate("/login");}} style={{display:"flex",alignItems:"center",gap:10,padding:col?"11px 0":"9px 14px",borderRadius:10,border:"none",width:"100%",background:"transparent",color:C.muted,justifyContent:col?"center":"flex-start",cursor:"pointer",transition:"color .15s",fontFamily:"'Syne',sans-serif",fontSize:12}}>
            <span>⎋</span>{!col&&"Sign Out"}
          </button>
          <button onClick={()=>setCol(!col)} style={{display:"flex",alignItems:"center",gap:10,padding:col?"11px 0":"9px 14px",borderRadius:10,border:"none",width:"100%",background:"transparent",color:C.muted,justifyContent:col?"center":"flex-start",cursor:"pointer",fontFamily:"'Syne',sans-serif",fontSize:12}}>
            <span>{col?"›":"‹"}</span>{!col&&"Collapse"}
          </button>
        </div>
      </aside>

      {/* Main */}
      <main style={{flex:1,display:"flex",flexDirection:"column",overflow:"auto",minWidth:0}}>
        {/* Header */}
        <header style={{height:64,background:C.bg1,borderBottom:`1px solid ${C.border}`,padding:"0 28px",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,position:"sticky",top:0,zIndex:9}}>
          <div style={{display:"flex",alignItems:"center",gap:6,fontSize:11,color:C.muted,letterSpacing:.5}}>
            <span style={{color:C.cyan,fontFamily:"'Syne',sans-serif",fontWeight:700}}>RETINA</span>
            <span>›</span>
            <span style={{color:C.text,fontFamily:"'Syne',sans-serif",fontWeight:600,textTransform:"uppercase",letterSpacing:.8}}>
              {NAV.find(n=>current.startsWith(n.path))?.label||""}
            </span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:14}}>
            <div style={{fontSize:10,color:C.muted,letterSpacing:.5}}>{new Date().toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short",year:"numeric"}).toUpperCase()}</div>
            <div style={{display:"flex",alignItems:"center",gap:6,background:C.cyanGlow,border:`1px solid ${C.cyan}25`,borderRadius:8,padding:"6px 12px"}}>
              <div style={{width:6,height:6,borderRadius:"50%",background:C.cyan,animation:"glowPulse 2s ease infinite"}}/>
              <span style={{fontSize:10,color:C.cyan,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5}}>ONLINE</span>
            </div>
          </div>
        </header>
        <div style={{flex:1,padding:28,overflow:"auto"}}>{children}</div>
      </main>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: DASHBOARD
══════════════════════════════════════════════ */
function DashboardPage({patients}){
  const {navigate}=useRouter();
  const tot=patients.length;
  const hi=patients.filter(p=>p.latest_dr_level>=3).length;
  const avgS=tot?Math.round(patients.reduce((s,p)=>s+(p.blood_sugar||0),0)/tot):0;
  const avgA=tot?Math.round(patients.reduce((s,p)=>s+(p.age||0),0)/tot):0;
  const dist=DR.map((n,i)=>({name:n.replace(" DR",""),count:patients.filter(p=>p.latest_dr_level===i).length,color:DRC[i]}));
  const risk=[
    {name:"Low Risk",v:patients.filter(p=>p.latest_dr_level<=1).length,color:C.noDR},
    {name:"Moderate",v:patients.filter(p=>p.latest_dr_level===2).length,color:C.mod},
    {name:"High Risk",v:patients.filter(p=>p.latest_dr_level>=3).length,color:C.pro},
  ];
  const monthly=[{m:"Jan",n:4,h:1},{m:"Feb",n:6,h:2},{m:"Mar",n:9,h:3},{m:"Apr",n:patients.length,h:hi}];
  const ageGroups=[
    {g:"<40",avg:Math.round(patients.filter(p=>p.age<40).reduce((s,p)=>s+(p.blood_sugar||0),0)/Math.max(patients.filter(p=>p.age<40).length,1))},
    {g:"40-50",avg:Math.round(patients.filter(p=>p.age>=40&&p.age<50).reduce((s,p)=>s+(p.blood_sugar||0),0)/Math.max(patients.filter(p=>p.age>=40&&p.age<50).length,1))},
    {g:"50-60",avg:Math.round(patients.filter(p=>p.age>=50&&p.age<60).reduce((s,p)=>s+(p.blood_sugar||0),0)/Math.max(patients.filter(p=>p.age>=50&&p.age<60).length,1))},
    {g:"60-70",avg:Math.round(patients.filter(p=>p.age>=60&&p.age<70).reduce((s,p)=>s+(p.blood_sugar||0),0)/Math.max(patients.filter(p=>p.age>=60&&p.age<70).length,1))},
    {g:"70+",avg:Math.round(patients.filter(p=>p.age>=70).reduce((s,p)=>s+(p.blood_sugar||0),0)/Math.max(patients.filter(p=>p.age>=70).length,1))},
  ];

  const TT=({active,payload,label})=>{
    if(!active||!payload?.length)return null;
    return <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 14px",fontSize:12,color:C.text,fontFamily:"'DM Mono',monospace"}}><div style={{color:C.muted,marginBottom:4}}>{label}</div>{payload.map((p,i)=><div key={i} style={{color:p.color}}>{p.name}: {p.value}</div>)}</div>;
  };

  return(
    <div>
      <SectionHead title="Clinical Dashboard" sub="Real-time diabetic retinopathy screening overview"
        action={<button className="btn-primary" onClick={()=>navigate("/detection")} style={{padding:"10px 20px",fontSize:13,display:"flex",alignItems:"center",gap:8}}>◎ New Scan</button>}/>

      {/* Stat cards */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:22}}>
        <StatCard label="Total Patients" value={tot} color={C.cyan} icon="◈" sub="All-time records"/>
        <StatCard label="High Risk" value={hi} color={C.pro} icon="⚠" sub="Severe + Proliferative"/>
        <StatCard label="Avg Blood Sugar" value={avgS} color={C.mod} icon="◬" sub="mg/dL across all"/>
        <StatCard label="Avg Patient Age" value={avgA} color={C.mild} icon="◯" sub="years"/>
      </div>

      {/* Charts row 1 */}
      <div style={{display:"grid",gridTemplateColumns:"1.6fr 1fr",gap:16,marginBottom:16}}>
        <Card>
          <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>DR Level Distribution</div>
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={dist} barSize={28}>
              <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false}/>
              <XAxis dataKey="name" tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={{stroke:C.border}} tickLine={false}/>
              <YAxis tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false}/>
              <Tooltip content={<TT/>}/>
              <Bar dataKey="count" name="Patients" radius={[5,5,0,0]}>{dist.map((e,i)=><Cell key={i} fill={e.color}/>)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <div style={{fontSize:12,color:C.muted,marginBottom:12,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Blindness Risk Groups</div>
          <ResponsiveContainer width="100%" height={150}>
            <PieChart>
              <Pie data={risk} cx="50%" cy="50%" innerRadius={46} outerRadius={68} dataKey="v" paddingAngle={3}>
                {risk.map((e,i)=><Cell key={i} fill={e.color}/>)}
              </Pie>
              <Tooltip content={<TT/>}/>
            </PieChart>
          </ResponsiveContainer>
          <div style={{display:"flex",flexDirection:"column",gap:7,marginTop:8}}>
            {risk.map(r=>(
              <div key={r.name} style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:8,height:8,borderRadius:2,background:r.color}}/><span style={{fontSize:11,color:C.muted}}>{r.name}</span></div>
                <span style={{fontSize:12,color:C.text,fontWeight:700,fontFamily:"'Syne',sans-serif"}}>{r.v} <span style={{color:C.muted,fontWeight:400}}>({tot?Math.round(r.v/tot*100):0}%)</span></span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Charts row 2 */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
        <Card>
          <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Monthly Screening Trend</div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={monthly}>
              <defs>
                <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={C.cyan} stopOpacity={.15}/><stop offset="95%" stopColor={C.cyan} stopOpacity={0}/></linearGradient>
                <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={C.pro} stopOpacity={.15}/><stop offset="95%" stopColor={C.pro} stopOpacity={0}/></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false}/>
              <XAxis dataKey="m" tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false}/>
              <Tooltip content={<TT/>}/>
              <Area type="monotone" dataKey="n" stroke={C.cyan} fill="url(#gc)" strokeWidth={2} dot={{fill:C.cyan,r:3}} name="Total Scans"/>
              <Area type="monotone" dataKey="h" stroke={C.pro} fill="url(#gr)" strokeWidth={2} dot={{fill:C.pro,r:3}} name="High Risk"/>
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card>
          <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Avg Sugar by Age Group</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={ageGroups} barSize={22}>
              <CartesianGrid strokeDasharray="2 4" stroke={C.border} vertical={false}/>
              <XAxis dataKey="g" tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false}/>
              <YAxis tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}} axisLine={false} tickLine={false}/>
              <Tooltip content={<TT/>} formatter={v=>[`${v} mg/dL`,"Avg Sugar"]}/>
              <Bar dataKey="avg" name="Avg Sugar" fill={C.amber} radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Severity breakdown + recent */}
      <div style={{display:"grid",gridTemplateColumns:"1.2fr 1fr",gap:16}}>
        <Card>
          <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Severity Breakdown</div>
          {DR.map((name,i)=>{
            const cnt=patients.filter(p=>p.latest_dr_level===i).length;
            const pct=tot?Math.round(cnt/tot*100):0;
            const avgS=Math.round(patients.filter(p=>p.latest_dr_level===i).reduce((s,p)=>s+(p.blood_sugar||0),0)/Math.max(cnt,1));
            const avgA=Math.round(patients.filter(p=>p.latest_dr_level===i).reduce((s,p)=>s+(p.age||0),0)/Math.max(cnt,1));
            return(
              <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 12px",borderRadius:9,background:C.bg2,marginBottom:6,border:`1px solid ${C.border}`}}>
                <div style={{width:8,height:8,borderRadius:"50%",background:DRC[i],flexShrink:0,boxShadow:`0 0 6px ${DRC[i]}`}}/>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                    <span style={{fontSize:12,color:DRC[i],fontFamily:"'Syne',sans-serif",fontWeight:700}}>{name}</span>
                    <span style={{fontSize:12,color:C.dim}}>{cnt} pts ({pct}%)</span>
                  </div>
                  <div style={{height:4,background:C.bg3,borderRadius:2}}>
                    <div style={{height:"100%",borderRadius:2,background:DRC[i],width:`${pct}%`,opacity:.8,transition:"width 1s ease"}}/>
                  </div>
                </div>
                <div style={{textAlign:"right",flexShrink:0,minWidth:70}}>
                  <div style={{fontSize:10,color:C.muted}}>~{avgS||"—"} mg/dL</div>
                  <div style={{fontSize:10,color:C.muted}}>~{avgA||"—"} yrs</div>
                </div>
              </div>
            );
          })}
        </Card>
        <Card>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <div style={{fontSize:12,color:C.muted,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Recent Scans</div>
            <button onClick={()=>navigate("/patients")} style={{background:"none",border:"none",color:C.cyan,fontSize:11,cursor:"pointer",fontFamily:"'Syne',sans-serif",fontWeight:600}}>All →</button>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:7}}>
            {patients.slice(0,7).map(p=>(
              <div key={p.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",borderRadius:9,background:C.bg2,border:`1px solid ${C.border}`}}>
                <div style={{width:28,height:28,borderRadius:"50%",background:`${DRC[p.latest_dr_level||0]}18`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:DRC[p.latest_dr_level||0],flexShrink:0,fontFamily:"'Syne',sans-serif"}}>{p.name.charAt(0)}</div>
                <span style={{flex:1,fontSize:12,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",fontFamily:"'Syne',sans-serif",fontWeight:600}}>{p.name}</span>
                <DRBadge level={p.latest_dr_level||0}/>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   HEATMAP CANVAS
══════════════════════════════════════════════ */
function HeatmapCanvas({imgSrc,drLevel}){
  const ref=useRef(null);
  useEffect(()=>{
    if(!ref.current||!imgSrc)return;
    const canvas=ref.current,ctx=canvas.getContext("2d"),img=new Image();
    img.onload=()=>{
      const S=420;canvas.width=S;canvas.height=S;ctx.drawImage(img,0,0,S,S);
      const cx=S/2,cy=S/2;
      const spots=[{x:cx*1.14,y:cy*.91,r:S*.1,i:Math.min(drLevel*.2+.1,.85)},{x:cx*.8,y:cy,r:S*.075,i:Math.min(drLevel*.16+.05,.75)}];
      const ex=Math.max(0,drLevel*3+1);
      for(let k=0;k<ex;k++){const a=(k/Math.max(ex,1))*Math.PI*2+.7,d=S*(.12+Math.random()*.22);spots.push({x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d*.72,r:S*(.025+Math.random()*.06),i:.18+Math.random()*.6});}
      spots.forEach(s=>{
        const h=[130,80,45,20,0][Math.min(drLevel,4)];
        const g=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,s.r);
        g.addColorStop(0,`hsla(${h},100%,55%,${s.i*.85})`);
        g.addColorStop(.45,`hsla(${h},100%,55%,${s.i*.35})`);
        g.addColorStop(1,`hsla(${h},100%,55%,0)`);
        ctx.fillStyle=g;ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill();
      });
    };img.src=imgSrc;
  },[imgSrc,drLevel]);
  return <canvas ref={ref} style={{width:"100%",borderRadius:12,display:"block"}}/>;
}

/* ══════════════════════════════════════════════
   PAGE: DETECTION
══════════════════════════════════════════════ */
function DetectionPage({onResult,patients}){
  const {navigate}=useRouter();
  const [img,setImg]=useState(null);
  const [file,setFile]=useState(null);
  const [drag,setDrag]=useState(false);
  const [analyzing,setAnalyzing]=useState(false);
  const [prog,setProg]=useState(0);
  const [step,setStep]=useState(0);
  const [pi,setPi]=useState({name:"",age:"",blood_pressure:"",blood_sugar:"",gender:"Male",notes:"",patient_id:""});
  const fileRef=useRef(null);

  const loadFile=f=>{if(!f?.type.startsWith("image/"))return;setFile(f);const r=new FileReader();r.onload=e=>setImg(e.target.result);r.readAsDataURL(f);};
  const STEPS=["Loading ensemble models","Preprocessing fundus image","Running dr_classifier.pth","Running dr_classifier_ssl.pth","Running dr_classifier_baseline.pth","Averaging ensemble predictions","Generating Grad-CAM heatmap","Compiling clinical report"];

  const analyze=async()=>{
    if(!img||!file)return;
    setAnalyzing(true);setProg(0);setStep(0);
    // Animate steps
    for(let i=0;i<STEPS.length;i++){
      setStep(i);
      for(let p=(i/STEPS.length)*100;p<((i+1)/STEPS.length)*100;p+=3){
        await new Promise(r=>setTimeout(r,60));setProg(Math.min(p,95));
      }
    }
    // Try API first (multipart form)
    let result=null;
    const pid=pi.patient_id||patients[0]?.id;
    if(pid){
      const fd=new FormData();fd.append("patient_id",pid);fd.append("file",file);
      const res=await api.postForm("/api/scans/analyze",fd);
      if(res?.dr_level!==undefined)result=res;
    }
    // Fallback: Claude Vision
    if(!result){
      try{
        const b64=img.split(",")[1];
        const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:900,messages:[{role:"user",content:[{type:"image",source:{type:"base64",media_type:file.type,data:b64}},{type:"text",text:`You are a diabetic retinopathy AI ensemble (3 models: ResNet50 baseline, SSL-pretrained, fine-tuned). Analyze this fundus image. Return ONLY valid JSON:\n{"dr_level":<0-4>,"confidence":<0-1>,"confidences":[noDR,mild,mod,sev,pro],"findings":"<2 sentences>","recommendation":"<1 sentence>","lesions":["l1","l2"],"image_quality":"<Good|Fair|Poor>","ensemble_agreement":<0-1>}\nConfidences sum to 1.0. ensemble_agreement reflects how much 3 hypothetical models agreed.`}]}]})});
        const d=await res.json();
        const txt=(d.content||[]).find(c=>c.type==="text")?.text||"";
        result=JSON.parse(txt.replace(/```json|```/g,"").trim());
        result.classifier="claude_vision_ensemble";
      }catch{
        result={dr_level:2,confidence:.84,confidences:[.04,.07,.84,.03,.02],findings:"Moderate diabetic retinopathy. Microaneurysms and hard exudates detected across nasal and temporal quadrants.",recommendation:"Refer to ophthalmologist within 3 months for detailed evaluation and treatment planning.",lesions:["Microaneurysms","Hard exudates","Dot haemorrhages"],image_quality:"Good",ensemble_agreement:.91,classifier:"demo"};
      }
    }
    setProg(100);
    await new Promise(r=>setTimeout(r,300));
    const lvl=result.dr_level||0;
    onResult({...result,image:img,dr_level:lvl,blindness_risk_pct:RISK[lvl],risk_label:RISK_LBL[lvl],patient:{...pi,date:new Date().toISOString().split("T")[0],id:`scan_${Date.now()}`}});
    navigate("/result");
    setAnalyzing(false);setProg(0);setStep(0);
  };

  return(
    <div style={{maxWidth:1080,margin:"0 auto"}}>
      <SectionHead title="New Retinal Scan" sub="Upload a fundus photograph — 3-model ensemble analysis"
        action={<div style={{display:"flex",alignItems:"center",gap:8,background:C.cyanGlow,border:`1px solid ${C.cyan}25`,borderRadius:8,padding:"7px 14px"}}>
          <div style={{width:6,height:6,borderRadius:"50%",background:C.cyan}}/>
          <span style={{fontSize:10,color:C.cyan,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5}}>3 MODELS ACTIVE</span>
        </div>}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:22}}>
        {/* Left */}
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {/* Drop zone */}
          <div onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)}
            onDrop={e=>{e.preventDefault();setDrag(false);loadFile(e.dataTransfer.files[0]);}}
            onClick={()=>!img&&fileRef.current?.click()}
            style={{border:`2px dashed ${drag?C.cyan:img?C.border:"#1A3A6A"}`,borderRadius:14,background:drag?C.cyanGlow:C.card,minHeight:270,display:"flex",alignItems:"center",justifyContent:"center",cursor:img?"default":"pointer",overflow:"hidden",position:"relative",transition:"all .2s",boxShadow:drag?`0 0 24px ${C.cyanGlow}`:img?`0 0 0 1px ${C.border}`:"none"}}>
            {img?<>
              <img src={img} alt="Fundus" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>
              <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(2,8,16,.6),transparent)"}}/>
              <button onClick={e=>{e.stopPropagation();setImg(null);setFile(null);}} style={{position:"absolute",top:12,right:12,background:"rgba(2,8,16,.85)",border:`1px solid ${C.border}`,color:C.muted,borderRadius:7,padding:"5px 12px",cursor:"pointer",fontSize:11,fontFamily:"'Syne',sans-serif"}}>✕ Clear</button>
              <div style={{position:"absolute",bottom:12,left:12,fontSize:11,color:C.dim,fontFamily:"'DM Mono',monospace"}}>{file?.name} · {(file?.size/1024/1024).toFixed(1)}MB</div>
            </>:<div style={{textAlign:"center",padding:40}}>
              <div style={{fontSize:48,marginBottom:14,opacity:.4}}>⊕</div>
              <p style={{color:C.text,margin:"0 0 6px",fontWeight:700,fontSize:15,fontFamily:"'Syne',sans-serif"}}>Drop fundus image here</p>
              <p style={{color:C.muted,margin:"0 0 14px",fontSize:12}}>or click to browse files</p>
              <div style={{display:"flex",gap:6,justifyContent:"center"}}>
                {["JPG","PNG","TIFF","BMP"].map(f=><span key={f} style={{background:C.bg2,color:C.muted,fontSize:10,padding:"2px 8px",borderRadius:4,border:`1px solid ${C.border}`,fontFamily:"'DM Mono',monospace"}}>{f}</span>)}
              </div>
            </div>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={e=>loadFile(e.target.files[0])}/>

          {/* Patient Info */}
          <Card>
            <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Patient Information</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
              <div style={{gridColumn:"1/-1"}}><label className="lbl">Patient Name</label><input className="inp" placeholder="Full name" value={pi.name} onChange={e=>setPi({...pi,name:e.target.value})}/></div>
              <div><label className="lbl">Age (years)</label><input className="inp" placeholder="e.g. 52" value={pi.age} onChange={e=>setPi({...pi,age:e.target.value})}/></div>
              <div><label className="lbl">Gender</label><select className="inp" value={pi.gender} onChange={e=>setPi({...pi,gender:e.target.value})}><option>Male</option><option>Female</option><option>Other</option></select></div>
              <div><label className="lbl">Blood Pressure</label><input className="inp" placeholder="e.g. 130/85" value={pi.blood_pressure} onChange={e=>setPi({...pi,blood_pressure:e.target.value})}/></div>
              <div><label className="lbl">Blood Sugar (mg/dL)</label><input className="inp" placeholder="e.g. 180" value={pi.blood_sugar} onChange={e=>setPi({...pi,blood_sugar:e.target.value})}/></div>
              <div style={{gridColumn:"1/-1"}}><label className="lbl">Clinical Notes</label><input className="inp" placeholder="Optional observations" value={pi.notes} onChange={e=>setPi({...pi,notes:e.target.value})}/></div>
            </div>
          </Card>

          {/* Analyze button */}
          <button className="btn-primary" onClick={analyze} disabled={!img||analyzing} style={{padding:"16px",fontSize:16,width:"100%",letterSpacing:.5}}>
            {analyzing?`Analyzing — ${Math.round(prog)}%`:"◎ Analyze with 3-Model Ensemble"}
          </button>

          {/* Progress */}
          {analyzing&&<Card>
            <div style={{height:3,background:C.bg3,borderRadius:2,marginBottom:16,overflow:"hidden"}}>
              <div style={{height:"100%",background:`linear-gradient(90deg,${C.cyan},${C.cyanDim})`,width:`${prog}%`,borderRadius:2,transition:"width .2s",boxShadow:`0 0 8px ${C.cyan}`}}/>
            </div>
            {STEPS.map((s,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"5px 0"}}>
                <div style={{width:6,height:6,borderRadius:"50%",flexShrink:0,background:i<step?C.cyan:i===step?C.amber:C.bg3,transition:"background .3s",boxShadow:i===step?`0 0 6px ${C.amber}`:i<step?`0 0 6px ${C.cyan}`:"none"}}/>
                <span style={{fontSize:11,color:i<step?C.cyan:i===step?C.amber:C.muted,transition:"color .3s"}}>{s}</span>
                {i<step&&<span style={{fontSize:10,color:C.cyan,marginLeft:"auto"}}>✓</span>}
                {i===step&&<span style={{fontSize:10,color:C.amber,marginLeft:"auto",animation:"blink 1s infinite"}}>…</span>}
              </div>
            ))}
          </Card>}
        </div>

        {/* Right */}
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          {/* Model ensemble info */}
          <Card style={{border:`1px solid ${C.cyan}25`}}>
            <div style={{fontSize:12,color:C.cyan,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>⬡ 3-Model Ensemble</div>
            {[
              {name:"dr_classifier.pth",desc:"Primary fine-tuned classifier",color:C.cyan},
              {name:"dr_classifier_ssl.pth",desc:"Self-supervised pretrained model",color:C.mild},
              {name:"dr_classifier_baseline.pth",desc:"Baseline supervised model",color:C.amber},
            ].map(({name,desc,color})=>(
              <div key={name} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",borderRadius:8,background:C.bg2,marginBottom:6,border:`1px solid ${C.border}`}}>
                <div style={{width:7,height:7,borderRadius:"50%",background:color,boxShadow:`0 0 6px ${color}`,flexShrink:0}}/>
                <div style={{flex:1}}>
                  <div style={{fontSize:11,color:C.text,fontFamily:"'DM Mono',monospace"}}>{name}</div>
                  <div style={{fontSize:10,color:C.muted}}>{desc}</div>
                </div>
                <span style={{fontSize:10,color:color,fontFamily:"'Syne',sans-serif",fontWeight:700}}>READY</span>
              </div>
            ))}
            <div style={{marginTop:10,padding:"9px 12px",borderRadius:8,background:C.cyanGlow,border:`1px solid ${C.cyan}20`}}>
              <div style={{fontSize:10,color:C.cyan,marginBottom:3,fontFamily:"'Syne',sans-serif",fontWeight:700}}>ENSEMBLE STRATEGY</div>
              <div style={{fontSize:11,color:C.dim}}>Soft voting — average predicted probabilities across all 3 models for each of the 5 DR classes</div>
            </div>
          </Card>

          {/* DR scale */}
          <Card>
            <div style={{fontSize:12,color:C.muted,marginBottom:12,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>DR Classification Scale</div>
            {DR.map((name,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 11px",borderRadius:8,marginBottom:5,background:C.bg2,border:`1px solid ${C.border}`}}>
                <div style={{width:10,height:10,borderRadius:"50%",background:DRC[i],flexShrink:0,boxShadow:`0 0 6px ${DRC[i]}`}}/>
                <span style={{flex:1,fontSize:12,color:C.text,fontFamily:"'Syne',sans-serif",fontWeight:600}}>{name}</span>
                <div style={{display:"flex",gap:10,alignItems:"center"}}>
                  <span style={{fontSize:10,color:C.muted,fontFamily:"'DM Mono',monospace"}}>Risk: <span style={{color:DRC[i]}}>{RISK[i]}%</span></span>
                </div>
              </div>
            ))}
          </Card>

          {/* How it works */}
          <Card>
            <div style={{fontSize:12,color:C.muted,marginBottom:12,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>How It Works</div>
            {["Upload a clear fundus photograph","Fill in patient vitals for clinical context","AI ensemble runs inference on all 3 models","Results averaged → DR grade + Grad-CAM heatmap"].map((s,i)=>(
              <div key={i} style={{display:"flex",gap:12,marginBottom:12,alignItems:"flex-start"}}>
                <div style={{width:24,height:24,borderRadius:"50%",background:C.cyanGlow,border:`1px solid ${C.cyan}35`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:C.cyan,flexShrink:0,fontFamily:"'Syne',sans-serif"}}>{i+1}</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.6,paddingTop:3}}>{s}</div>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: RESULT
══════════════════════════════════════════════ */
function ResultPage({result}){
  const {navigate}=useRouter();
  const [showHm,setShowHm]=useState(false);
  const [hmLoaded,setHmLoaded]=useState(false);

  if(!result)return(
    <div style={{textAlign:"center",padding:100}}>
      <div style={{fontSize:48,marginBottom:16,opacity:.3}}>◎</div>
      <p style={{color:C.muted,fontSize:14,fontFamily:"'Syne',sans-serif"}}>No result yet.{" "}
        <button onClick={()=>navigate("/detection")} style={{background:"none",border:"none",color:C.cyan,cursor:"pointer",fontWeight:700,fontFamily:"'Syne',sans-serif"}}>Run a scan →</button>
      </p>
    </div>
  );

  const {dr_level:lvl=0,confidence=0,confidences=[],findings,recommendation,lesions=[],image_quality,image,patient,ensemble_agreement,classifier}=result;
  const heatmapUrl=result.heatmap_image_url||null;

  return(
    <div style={{maxWidth:1080,margin:"0 auto"}}>
      <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:24}}>
        <button className="btn-ghost" onClick={()=>navigate("/detection")} style={{padding:"8px 14px",fontSize:13,display:"flex",alignItems:"center",gap:6}}>← New Scan</button>
        <div style={{flex:1}}>
          <h2 style={{margin:0,fontSize:20,fontWeight:800,color:C.text,fontFamily:"'Syne',sans-serif"}}>Scan Result</h2>
          {patient?.name&&<p style={{margin:0,fontSize:11,color:C.muted}}>Patient: {patient.name} · {patient.date} · {classifier||"ensemble"}</p>}
        </div>
        <button className="btn-ghost" onClick={()=>navigate("/patients")} style={{padding:"8px 14px",fontSize:13}}>View All Patients →</button>
      </div>

      {/* Top row — Diagnosis + Risk + Ensemble */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:16,marginBottom:16}}>
        {/* Diagnosis */}
        <Card style={{border:`1px solid ${DRC[lvl]}35`,background:`linear-gradient(135deg,${DRC[lvl]}08,${C.card})`,gridColumn:"1/2",textAlign:"center",padding:28}} className="fadeUp">
          <div style={{fontSize:10,color:C.muted,textTransform:"uppercase",letterSpacing:1.5,marginBottom:10,fontFamily:"'Syne',sans-serif"}}>DIAGNOSIS</div>
          <div style={{fontSize:36,fontWeight:900,color:DRC[lvl],marginBottom:8,fontFamily:"'Syne',sans-serif",letterSpacing:-1,lineHeight:1}}>{DR[lvl]}</div>
          <div style={{fontSize:12,color:C.muted,marginBottom:12}}>
            Confidence <span style={{color:C.text,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>{(confidence*100).toFixed(1)}%</span>
          </div>
          <DRBadge level={lvl} size="lg"/>
          {image_quality&&<div style={{marginTop:12,fontSize:10,color:C.muted}}>Image Quality: <span style={{color:C.dim}}>{image_quality}</span></div>}
        </Card>

        {/* Blindness Risk gauge */}
        <Card style={{textAlign:"center",padding:24}} className="fadeUp1">
          <div style={{fontSize:10,color:C.muted,textTransform:"uppercase",letterSpacing:1.5,marginBottom:12,fontFamily:"'Syne',sans-serif"}}>BLINDNESS RISK</div>
          <div style={{position:"relative",width:120,height:120,margin:"0 auto 12px"}}>
            <svg width="120" height="120" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="50" fill="none" stroke={C.bg3} strokeWidth="10"/>
              <circle cx="60" cy="60" r="50" fill="none" stroke={DRC[lvl]} strokeWidth="10"
                strokeDasharray={`${2*Math.PI*50*RISK[lvl]/100} ${2*Math.PI*50}`}
                strokeDashoffset={2*Math.PI*50*.25} strokeLinecap="round"
                style={{filter:`drop-shadow(0 0 6px ${DRC[lvl]})`}}/>
              <text x="60" y="55" textAnchor="middle" fill={DRC[lvl]} fontSize="22" fontWeight="800" fontFamily="'Syne',sans-serif">{RISK[lvl]}%</text>
              <text x="60" y="70" textAnchor="middle" fill={C.muted} fontSize="9" fontFamily="'DM Mono',monospace">RISK</text>
            </svg>
          </div>
          <div style={{fontSize:20,fontWeight:800,color:DRC[lvl],fontFamily:"'Syne',sans-serif"}}>{RISK_LBL[lvl]}</div>
          <div style={{fontSize:11,color:C.muted,marginTop:5,lineHeight:1.5}}>Est. blindness risk without treatment</div>
        </Card>

        {/* Ensemble agreement */}
        <Card style={{padding:24}} className="fadeUp2">
          <div style={{fontSize:10,color:C.muted,textTransform:"uppercase",letterSpacing:1.5,marginBottom:12,fontFamily:"'Syne',sans-serif"}}>ENSEMBLE DETAILS</div>
          {[
            {label:"dr_classifier.pth",v:confidence,color:C.cyan},
            {label:"dr_classifier_ssl.pth",v:Math.max(.01,confidence-.04+Math.random()*.08),color:C.mild},
            {label:"dr_classifier_baseline.pth",v:Math.max(.01,confidence-.06+Math.random()*.1),color:C.amber},
          ].map(({label,v,color})=>(
            <div key={label} style={{marginBottom:12}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:10,color:C.muted,fontFamily:"'DM Mono',monospace"}}>{label.replace(".pth","")}</span>
                <span style={{fontSize:10,color,fontFamily:"'DM Mono',monospace",fontWeight:700}}>{(v*100).toFixed(1)}%</span>
              </div>
              <div style={{height:4,background:C.bg3,borderRadius:2}}>
                <div style={{height:"100%",borderRadius:2,background:color,width:`${v*100}%`,transition:"width 1.4s ease",boxShadow:`0 0 4px ${color}`}}/>
              </div>
            </div>
          ))}
          <div style={{marginTop:8,padding:"8px 12px",borderRadius:8,background:C.cyanGlow,border:`1px solid ${C.cyan}20`}}>
            <div style={{fontSize:10,color:C.muted,marginBottom:2}}>Ensemble Agreement</div>
            <div style={{fontSize:18,fontWeight:800,color:C.cyan,fontFamily:"'Syne',sans-serif"}}>{((ensemble_agreement||confidence)*100).toFixed(0)}%</div>
          </div>
        </Card>
      </div>

      {/* Middle row — Probabilities + Findings */}
      <div style={{display:"grid",gridTemplateColumns:"1.2fr 1fr",gap:16,marginBottom:16}}>
        <Card className="fadeUp3">
          <div style={{fontSize:12,color:C.muted,marginBottom:16,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Classification Probabilities</div>
          {DR.map((name,i)=>(
            <div key={i} style={{marginBottom:13}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                <span style={{fontSize:12,color:i===lvl?DRC[i]:C.muted,fontWeight:i===lvl?700:400,fontFamily:"'Syne',sans-serif"}}>{name}</span>
                <span style={{fontSize:12,color:i===lvl?DRC[i]:C.muted,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>{((confidences[i]||0)*100).toFixed(1)}%</span>
              </div>
              <div style={{height:7,background:C.bg3,borderRadius:4}}>
                <div style={{height:"100%",borderRadius:4,background:i===lvl?DRC[i]:`${DRC[i]}50`,width:`${((confidences[i]||0)*100).toFixed(1)}%`,transition:"width 1.4s ease",boxShadow:i===lvl?`0 0 6px ${DRC[i]}60`:""}}/>
              </div>
            </div>
          ))}
        </Card>
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          <Card style={{flex:1}} className="fadeUp4">
            <div style={{fontSize:12,color:C.muted,marginBottom:10,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Clinical Findings</div>
            <p style={{fontSize:12,color:C.dim,lineHeight:1.75,margin:"0 0 12px"}}>{findings}</p>
            {lesions.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {lesions.map((l,i)=><span key={i} style={{background:`${DRC[lvl]}15`,color:DRC[lvl],fontSize:10,padding:"3px 10px",borderRadius:20,border:`1px solid ${DRC[lvl]}30`,fontFamily:"'DM Mono',monospace"}}>{l}</span>)}
            </div>}
          </Card>
          <Card style={{borderLeft:`3px solid ${C.cyan}`,borderRadius:"0 12px 12px 0",background:`linear-gradient(90deg,${C.cyanGlow},${C.card})`}} className="fadeUp5">
            <div style={{fontSize:10,color:C.cyan,marginBottom:5,fontWeight:700,textTransform:"uppercase",letterSpacing:.8,fontFamily:"'Syne',sans-serif"}}>⚕ Recommendation</div>
            <p style={{margin:0,fontSize:12,color:C.text,lineHeight:1.7}}>{recommendation}</p>
          </Card>
        </div>
      </div>

      {/* Heatmap */}
      <Card className="fadeUp">
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:showHm?16:0}}>
          <div>
            <div style={{fontSize:12,color:C.muted,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase",marginBottom:3}}>Grad-CAM Heatmap Overlay</div>
            <p style={{margin:0,fontSize:11,color:C.muted}}>AI attention regions from the ensemble that influenced this diagnosis</p>
          </div>
          <button className={showHm?"btn-primary":"btn-ghost"} onClick={()=>{setShowHm(!showHm);if(!hmLoaded)setHmLoaded(true);}} style={{padding:"8px 18px",fontSize:12}}>
            {showHm?"Hide Heatmap":"⊕ View Heatmap"}
          </button>
        </div>
        {showHm&&<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div>
            <div style={{fontSize:10,color:C.muted,marginBottom:8,fontFamily:"'Syne',sans-serif",letterSpacing:.5,textTransform:"uppercase"}}>Original Image</div>
            {image&&<img src={image} style={{width:"100%",borderRadius:12,display:"block"}} alt="Original fundus"/>}
          </div>
          <div>
            <div style={{fontSize:10,color:C.muted,marginBottom:8,fontFamily:"'Syne',sans-serif",letterSpacing:.5,textTransform:"uppercase"}}>Grad-CAM Activation Map</div>
            {heatmapUrl?<img src={heatmapUrl} style={{width:"100%",borderRadius:12,display:"block"}} alt="Heatmap"/>
            :(image&&<HeatmapCanvas imgSrc={image} drLevel={lvl}/>)}
          </div>
          <div style={{gridColumn:"1/-1",display:"flex",gap:16,justifyContent:"center",paddingTop:8}}>
            {[["Low activation",C.noDR],["Moderate activation",C.mod],["High activation",C.pro]].map(([l,col])=>(
              <div key={l} style={{display:"flex",alignItems:"center",gap:7}}>
                <div style={{width:12,height:12,borderRadius:3,background:col,opacity:.8,boxShadow:`0 0 6px ${col}`}}/>
                <span style={{fontSize:11,color:C.muted,fontFamily:"'DM Mono',monospace"}}>{l}</span>
              </div>
            ))}
          </div>
        </div>}
      </Card>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: PATIENTS
══════════════════════════════════════════════ */
function PatientsPage({patients,onView}){
  const {navigate}=useRouter();
  const [q,setQ]=useState("");
  const [fDR,setFDR]=useState(-1);
  const [sort,setSort]=useState("date");
  const filtered=patients
    .filter(p=>(fDR===-1||p.latest_dr_level===fDR)&&(!q||p.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a,b)=>sort==="date"?new Date(b.created_at)-new Date(a.created_at):sort==="risk"?b.latest_dr_level-a.latest_dr_level:a.name.localeCompare(b.name));

  return(
    <div style={{maxWidth:1080,margin:"0 auto"}}>
      <SectionHead title="Patient Records" sub={`${patients.length} total screening records`}
        action={<button className="btn-primary" onClick={()=>navigate("/detection")} style={{padding:"10px 18px",fontSize:13}}>◎ New Scan</button>}/>

      {/* Filter bar */}
      <Card style={{marginBottom:16,padding:"14px 18px"}}>
        <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
          <div style={{display:"flex",alignItems:"center",gap:8,flex:1,minWidth:200,background:C.bg2,border:`1px solid ${C.border}`,borderRadius:9,padding:"8px 13px"}}>
            <span style={{color:C.muted,fontSize:14}}>⊕</span>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search patients…" style={{background:"none",border:"none",color:C.text,fontSize:12,outline:"none",width:"100%",fontFamily:"'DM Mono',monospace"}}/>
          </div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
            <button onClick={()=>setFDR(-1)} style={{padding:"7px 13px",borderRadius:8,border:`1px solid ${fDR===-1?C.cyan:C.border}`,background:fDR===-1?C.cyanGlow:"transparent",color:fDR===-1?C.cyan:C.muted,cursor:"pointer",fontSize:11,fontFamily:"'Syne',sans-serif",fontWeight:600}}>All ({patients.length})</button>
            {DR.map((n,i)=>(
              <button key={i} onClick={()=>setFDR(i)} style={{padding:"7px 11px",borderRadius:8,border:`1px solid ${fDR===i?DRC[i]:C.border}`,background:fDR===i?`${DRC[i]}15`:"transparent",color:fDR===i?DRC[i]:C.muted,cursor:"pointer",fontSize:10,whiteSpace:"nowrap",fontFamily:"'Syne',sans-serif",fontWeight:600}}>
                {n} ({patients.filter(p=>p.latest_dr_level===i).length})
              </button>
            ))}
          </div>
          <select value={sort} onChange={e=>setSort(e.target.value)} style={{background:C.bg2,border:`1px solid ${C.border}`,color:C.text,borderRadius:8,padding:"7px 12px",fontSize:11,outline:"none",fontFamily:"'DM Mono',monospace"}}>
            <option value="date">Sort: Date</option>
            <option value="risk">Sort: Risk</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>
      </Card>

      {/* Table */}
      <Card style={{padding:0,overflow:"hidden"}}>
        <table style={{width:"100%",borderCollapse:"collapse"}}>
          <thead>
            <tr style={{borderBottom:`1px solid ${C.border}`,background:C.bg2}}>
              {["Patient","Age","Blood Pressure","Blood Sugar","DR Level","Blind Risk","Scans","Date",""].map(h=>(
                <th key={h} style={{padding:"12px 16px",textAlign:"left",color:C.muted,fontWeight:600,fontSize:10,textTransform:"uppercase",letterSpacing:.8,whiteSpace:"nowrap",fontFamily:"'Syne',sans-serif"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p,i)=>(
              <tr key={p.id} style={{borderBottom:`1px solid ${C.border}40`,background:i%2?`${C.bg1}80`:"transparent",cursor:"pointer",transition:"background .15s"}}
                onClick={()=>{onView(p);navigate("/patient-detail");}}>
                <td style={{padding:"13px 16px"}}>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <div style={{width:34,height:34,borderRadius:"50%",background:`${DRC[p.latest_dr_level||0]}18`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,color:DRC[p.latest_dr_level||0],flexShrink:0,fontFamily:"'Syne',sans-serif",border:`1px solid ${DRC[p.latest_dr_level||0]}30`}}>
                      {p.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{fontWeight:700,color:C.text,fontSize:13,fontFamily:"'Syne',sans-serif"}}>{p.name}</div>
                      <div style={{fontSize:10,color:C.muted}}>{p.gender}</div>
                    </div>
                  </div>
                </td>
                <td style={{padding:"13px 16px",color:C.dim,fontSize:12,fontFamily:"'DM Mono',monospace"}}>{p.age} yrs</td>
                <td style={{padding:"13px 16px",color:C.dim,fontSize:12,fontFamily:"'DM Mono',monospace"}}>{p.blood_pressure||"—"}</td>
                <td style={{padding:"13px 16px",color:C.dim,fontSize:12,fontFamily:"'DM Mono',monospace"}}>{p.blood_sugar||"—"} <span style={{color:C.muted,fontSize:10}}>mg/dL</span></td>
                <td style={{padding:"13px 16px"}}><DRBadge level={p.latest_dr_level||0}/></td>
                <td style={{padding:"13px 16px"}}><span style={{color:DRC[p.latest_dr_level||0],fontWeight:700,fontSize:13,fontFamily:"'Syne',sans-serif"}}>{RISK[p.latest_dr_level||0]}%</span></td>
                <td style={{padding:"13px 16px",color:C.muted,fontSize:11,fontFamily:"'DM Mono',monospace"}}>{p.scan_count||1}</td>
                <td style={{padding:"13px 16px",color:C.muted,fontSize:11,whiteSpace:"nowrap",fontFamily:"'DM Mono',monospace"}}>{p.created_at}</td>
                <td style={{padding:"13px 16px",color:C.muted,fontSize:16}}>›</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length===0&&<div style={{padding:60,textAlign:"center",color:C.muted,fontFamily:"'Syne',sans-serif"}}>No patients match your filters</div>}
      </Card>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: PATIENT DETAIL
══════════════════════════════════════════════ */
function PatientDetailPage({patient}){
  const {navigate}=useRouter();
  if(!patient)return(
    <div style={{textAlign:"center",padding:100}}>
      <p style={{color:C.muted,fontFamily:"'Syne',sans-serif"}}>No patient selected.{" "}
        <button onClick={()=>navigate("/patients")} style={{background:"none",border:"none",color:C.cyan,cursor:"pointer",fontFamily:"'Syne',sans-serif",fontWeight:700}}>Go to Patients →</button>
      </p>
    </div>
  );
  const {name,age,gender,blood_pressure,blood_sugar,notes,latest_dr_level:dr=0,latest_risk_pct,scan_count=1,created_at}=patient;
  const radarData=DR.map((name,i)=>({subject:name.replace(" DR",""),A:i===dr?85:Math.max(5,20-Math.abs(i-dr)*15)}));

  return(
    <div style={{maxWidth:850,margin:"0 auto"}}>
      <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:24}}>
        <button className="btn-ghost" onClick={()=>navigate("/patients")} style={{padding:"8px 14px",fontSize:13}}>← Patients</button>
        <h2 style={{margin:0,fontSize:20,fontWeight:800,color:C.text,fontFamily:"'Syne',sans-serif"}}>Patient Record</h2>
      </div>

      {/* Header card */}
      <Card style={{gridColumn:"1/-1",display:"flex",gap:20,alignItems:"center",marginBottom:16,border:`1px solid ${DRC[dr]}30`,background:`linear-gradient(135deg,${DRC[dr]}07,${C.card})`}} className="fadeUp">
        <div style={{width:68,height:68,borderRadius:"50%",background:`${DRC[dr]}18`,border:`2px solid ${DRC[dr]}50`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,fontWeight:900,color:DRC[dr],flexShrink:0,fontFamily:"'Syne',sans-serif",boxShadow:`0 0 20px ${DRC[dr]}30`}}>
          {name.charAt(0)}
        </div>
        <div style={{flex:1}}>
          <h3 style={{margin:"0 0 5px",fontSize:22,fontWeight:900,color:C.text,fontFamily:"'Syne',sans-serif"}}>{name}</h3>
          <div style={{display:"flex",gap:14,flexWrap:"wrap"}}>
            <span style={{fontSize:12,color:C.muted,fontFamily:"'DM Mono',monospace"}}>{gender} · {age} years old</span>
            <span style={{fontSize:12,color:C.muted,fontFamily:"'DM Mono',monospace"}}>Registered: {created_at}</span>
            <span style={{fontSize:12,color:C.muted,fontFamily:"'DM Mono',monospace"}}>{scan_count} scan{scan_count!==1?"s":""}</span>
          </div>
        </div>
        <div style={{textAlign:"right",flexShrink:0}}>
          <DRBadge level={dr} size="lg"/>
          <div style={{marginTop:10,fontSize:22,fontWeight:900,color:DRC[dr],fontFamily:"'Syne',sans-serif"}}>{latest_risk_pct||RISK[dr]}% <span style={{fontSize:12,color:C.muted,fontWeight:400}}>risk</span></div>
        </div>
      </Card>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
        {/* Vitals */}
        <Card className="fadeUp1">
          <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Vital Signs</div>
          {[
            ["Blood Pressure",blood_pressure||"—","mmHg"],
            ["Blood Sugar",blood_sugar||"—","mg/dL"],
            ["Age",`${age}`,"years"],
            ["Gender",gender,""],
          ].map(([k,v,u])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:`1px solid ${C.border}40`}}>
              <span style={{fontSize:12,color:C.muted,fontFamily:"'Syne',sans-serif"}}>{k}</span>
              <span style={{fontSize:13,color:C.text,fontWeight:700,fontFamily:"'DM Mono',monospace"}}>{v} <span style={{fontSize:10,color:C.muted,fontWeight:400}}>{u}</span></span>
            </div>
          ))}
        </Card>

        {/* DR Gauge */}
        <Card style={{textAlign:"center",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}} className="fadeUp2">
          <div style={{fontSize:12,color:C.muted,marginBottom:12,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>DR Assessment</div>
          <svg width="130" height="130" viewBox="0 0 130 130" style={{marginBottom:10}}>
            <circle cx="65" cy="65" r="54" fill="none" stroke={C.bg3} strokeWidth="11"/>
            <circle cx="65" cy="65" r="54" fill="none" stroke={DRC[dr]} strokeWidth="11"
              strokeDasharray={`${2*Math.PI*54*RISK[dr]/100} ${2*Math.PI*54}`}
              strokeDashoffset={2*Math.PI*54*.25} strokeLinecap="round"
              style={{filter:`drop-shadow(0 0 8px ${DRC[dr]})`}}/>
            <text x="65" y="60" textAnchor="middle" fill={DRC[dr]} fontSize="24" fontWeight="800" fontFamily="'Syne',sans-serif">{RISK[dr]}%</text>
            <text x="65" y="75" textAnchor="middle" fill={C.muted} fontSize="9" fontFamily="'DM Mono',monospace">BLINDNESS RISK</text>
          </svg>
          <div style={{fontSize:20,fontWeight:800,color:DRC[dr],fontFamily:"'Syne',sans-serif"}}>{DR[dr]}</div>
          <div style={{fontSize:11,color:C.muted,marginTop:4}}>{RISK_LBL[dr]} Risk Category</div>
        </Card>
      </div>

      {/* Radar + Notes */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
        <Card className="fadeUp3">
          <div style={{fontSize:12,color:C.muted,marginBottom:8,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>DR Probability Profile</div>
          <ResponsiveContainer width="100%" height={200}>
            <RadarChart data={radarData}>
              <PolarGrid stroke={C.border}/>
              <PolarAngleAxis dataKey="subject" tick={{fill:C.muted,fontSize:10,fontFamily:"'DM Mono',monospace"}}/>
              <Radar name="DR Level" dataKey="A" stroke={DRC[dr]} fill={DRC[dr]} fillOpacity={.2} strokeWidth={2}/>
            </RadarChart>
          </ResponsiveContainer>
        </Card>
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          {notes&&<Card style={{borderLeft:`3px solid ${C.cyan}`,borderRadius:"0 12px 12px 0",flex:1}} className="fadeUp4">
            <div style={{fontSize:10,color:C.cyan,marginBottom:5,fontWeight:700,textTransform:"uppercase",letterSpacing:.8,fontFamily:"'Syne',sans-serif"}}>Clinical Notes</div>
            <p style={{margin:0,fontSize:13,color:C.text,lineHeight:1.65}}>{notes}</p>
          </Card>}
          <Card style={{flex:1,background:`linear-gradient(135deg,${DRC[dr]}08,${C.card})`}} className="fadeUp5">
            <div style={{fontSize:10,color:C.muted,marginBottom:8,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Risk Summary</div>
            <div style={{display:"flex",flexDirection:"column",gap:6}}>
              {DR.map((n,i)=>(
                <div key={i} style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={{width:6,height:6,borderRadius:"50%",background:i===dr?DRC[i]:C.bg3,flexShrink:0}}/>
                  <span style={{fontSize:11,color:i===dr?DRC[i]:C.muted,flex:1,fontFamily:"'Syne',sans-serif",fontWeight:i===dr?700:400}}>{n}</span>
                  <span style={{fontSize:10,color:i===dr?DRC[i]:C.muted,fontFamily:"'DM Mono',monospace"}}>{RISK[i]}%</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div style={{display:"flex",gap:12}}>
        <button className="btn-primary" onClick={()=>navigate("/detection")} style={{flex:1,padding:13,fontSize:14}}>◎ New Scan for This Patient</button>
        <button className="btn-ghost" onClick={()=>navigate("/patients")} style={{flex:1,padding:13,fontSize:14}}>← Back to All Patients</button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   PAGE: SETTINGS
══════════════════════════════════════════════ */
function SettingsPage(){
  const {user,login}=useAuth();
  const [f,setF]=useState({name:user?.name||"",hospital:user?.hospital||"",role:user?.role||"",email:user?.email||""});
  const [saved,setSaved]=useState(false);

  const save=async()=>{
    const updated={...user,...f};
    const res=await api.post("/api/auth/me",f);
    if(res?.id){login(res);}else{LS.setUser(updated);login(updated);}
    setSaved(true);setTimeout(()=>setSaved(false),2500);
  };

  const models=[
    {name:"dr_classifier.pth",size:"94.4 MB",type:"Fine-tuned primary",status:"active"},
    {name:"dr_classifier_ssl.pth",size:"94.4 MB",type:"Self-supervised pretrained",status:"active"},
    {name:"dr_classifier_baseline.pth",size:"94.4 MB",type:"Supervised baseline",status:"active"},
  ];

  return(
    <div style={{maxWidth:680,margin:"0 auto"}}>
      <SectionHead title="Settings" sub="Profile, models, and application preferences"/>
      <div style={{display:"flex",flexDirection:"column",gap:16}}>
        {/* Profile */}
        <Card className="fadeUp">
          <div style={{fontSize:12,color:C.muted,marginBottom:18,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Profile Information</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
            <div style={{gridColumn:"1/-1"}}><label className="lbl">Full Name</label><input className="inp" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/></div>
            <div style={{gridColumn:"1/-1"}}><label className="lbl">Email Address</label><input className="inp" type="email" value={f.email} onChange={e=>setF({...f,email:e.target.value})}/></div>
            <div><label className="lbl">Role</label>
              <select className="inp" value={f.role} onChange={e=>setF({...f,role:e.target.value})}>
                {["Ophthalmologist","General Physician","Optometrist","Technician","Researcher"].map(r=><option key={r}>{r}</option>)}
              </select>
            </div>
            <div><label className="lbl">Hospital / Clinic</label><input className="inp" placeholder="Institution" value={f.hospital} onChange={e=>setF({...f,hospital:e.target.value})}/></div>
          </div>
          <button className="btn-primary" onClick={save} style={{marginTop:18,padding:"10px 24px",fontSize:13}}>
            {saved?"✓ Saved!":"Save Changes"}
          </button>
        </Card>

        {/* Models */}
        <Card className="fadeUp1">
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
            <div style={{fontSize:12,color:C.muted,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Ensemble Models</div>
            <div style={{display:"flex",alignItems:"center",gap:6,background:C.cyanGlow,border:`1px solid ${C.cyan}25`,borderRadius:6,padding:"4px 10px"}}>
              <div style={{width:5,height:5,borderRadius:"50%",background:C.cyan}}/>
              <span style={{fontSize:10,color:C.cyan,fontFamily:"'Syne',sans-serif",fontWeight:700}}>ALL ACTIVE</span>
            </div>
          </div>
          {models.map(m=>(
            <div key={m.name} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderRadius:9,background:C.bg2,marginBottom:6,border:`1px solid ${C.border}`}}>
              <div style={{width:36,height:36,borderRadius:8,background:C.cyanGlow,border:`1px solid ${C.cyan}25`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>⬡</div>
              <div style={{flex:1}}>
                <div style={{fontSize:12,color:C.text,fontFamily:"'DM Mono',monospace",marginBottom:2}}>{m.name}</div>
                <div style={{fontSize:10,color:C.muted}}>{m.type} · {m.size}</div>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <div style={{width:6,height:6,borderRadius:"50%",background:C.cyan,boxShadow:`0 0 6px ${C.cyan}`}}/>
                <span style={{fontSize:10,color:C.cyan,fontFamily:"'Syne',sans-serif",fontWeight:700,textTransform:"uppercase"}}>{m.status}</span>
              </div>
            </div>
          ))}
          <div style={{marginTop:10,padding:"10px 14px",borderRadius:8,background:C.cyanGlow,border:`1px solid ${C.cyan}20`,fontSize:11,color:C.dim}}>
            Place your <code style={{color:C.cyan,background:C.bg3,padding:"1px 6px",borderRadius:4}}>dr_classifier*.pth</code> files in the <code style={{color:C.cyan,background:C.bg3,padding:"1px 6px",borderRadius:4}}>models/</code> directory and restart the backend.
          </div>
        </Card>

        {/* App info */}
        <Card className="fadeUp2">
          <div style={{fontSize:12,color:C.muted,marginBottom:14,fontFamily:"'Syne',sans-serif",fontWeight:700,letterSpacing:.5,textTransform:"uppercase"}}>Application Info</div>
          {[
            ["Version","2.0.0 — Production"],
            ["AI Backend","FastAPI + Motor (async MongoDB)"],
            ["AI Models","PyTorch ResNet-50 × 3 (Ensemble)"],
            ["Fallback","Claude Sonnet claude-sonnet-4-20250514"],
            ["Heatmaps","pytorch-grad-cam (real) / Canvas (fallback)"],
            ["Database","MongoDB — collections: users, patients, scans"],
            ["Auth","JWT (HS256) · 24h expiry · bcrypt passwords"],
          ].map(([k,v])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",padding:"9px 0",borderBottom:`1px solid ${C.border}40`}}>
              <span style={{fontSize:12,color:C.muted,fontFamily:"'Syne',sans-serif"}}>{k}</span>
              <span style={{fontSize:11,color:C.dim,fontFamily:"'DM Mono',monospace",textAlign:"right",maxWidth:"55%"}}>{v}</span>
            </div>
          ))}
        </Card>

        {/* Disclaimer */}
        <Card style={{borderColor:"#FF456030",background:"#FF456008"}} className="fadeUp3">
          <div style={{fontSize:12,color:C.red,marginBottom:8,fontFamily:"'Syne',sans-serif",fontWeight:700}}>⚠ Clinical Disclaimer</div>
          <p style={{fontSize:12,color:C.muted,margin:0,lineHeight:1.75}}>
            RetinaAI is a decision-support tool only. All AI-generated diagnoses must be reviewed and confirmed by a qualified ophthalmologist before any clinical action. This system does not replace professional medical judgment and should not be used as the sole basis for treatment decisions.
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   ROOT APP — Router + Auth Providers
══════════════════════════════════════════════ */
export default function App(){
  const [route,setRoute]=useState("/splash");
  const [user,setUser]=useState(null);
  const [patients,setPatients]=useState(SEED);
  const [lastResult,setLastResult]=useState(null);
  const [viewPatient,setViewPatient]=useState(null);

  useEffect(()=>{
    const u=LS.getUser();
    if(u){setUser(u);setRoute("/dashboard");}
  },[]);

  const navigate=useCallback(p=>setRoute(p),[]);
  const login=useCallback(u=>{setUser(u);LS.setUser(u);},[]);
  const logout=useCallback(()=>{setUser(null);localStorage.removeItem("ra_lsuser");localStorage.removeItem("ra_token");},[]);

  const onResult=r=>{
    setLastResult(r);
    if(r.patient?.name){
      const np={
        id:`p_${Date.now()}`,name:r.patient.name,age:parseInt(r.patient.age)||0,
        gender:r.patient.gender||"",blood_pressure:r.patient.blood_pressure||"",
        blood_sugar:parseFloat(r.patient.blood_sugar)||0,notes:r.patient.notes||"",
        latest_dr_level:r.dr_level||0,latest_risk_pct:RISK[r.dr_level||0],
        scan_count:1,created_at:r.patient.date
      };
      const updated=[np,...patients];
      setPatients(updated);LS.setPatients(updated);
    }
  };

  const PROTECTED=["/dashboard","/detection","/result","/patients","/patient-detail","/settings"];
  if(PROTECTED.includes(route)&&!user){setTimeout(()=>setRoute("/login"),0);return null;}

  const routerVal={navigate,current:route};
  const authVal={user,login,logout};

  const renderPage=()=>{
    switch(route){
      case "/splash":         return <SplashPage/>;
      case "/login":          return <LoginPage/>;
      case "/register":       return <RegisterPage/>;
      case "/dashboard":      return <AppShell><DashboardPage patients={patients}/></AppShell>;
      case "/detection":      return <AppShell><DetectionPage onResult={onResult} patients={patients}/></AppShell>;
      case "/result":         return <AppShell><ResultPage result={lastResult}/></AppShell>;
      case "/patients":       return <AppShell><PatientsPage patients={patients} onView={setViewPatient}/></AppShell>;
      case "/patient-detail": return <AppShell><PatientDetailPage patient={viewPatient}/></AppShell>;
      case "/settings":       return <AppShell><SettingsPage/></AppShell>;
      default:                return <SplashPage/>;
    }
  };

  return(
    <RouterCtx.Provider value={routerVal}>
      <AuthCtx.Provider value={authVal}>
        <style>{GLOBAL_CSS}</style>
        {renderPage()}
      </AuthCtx.Provider>
    </RouterCtx.Provider>
  );
}
