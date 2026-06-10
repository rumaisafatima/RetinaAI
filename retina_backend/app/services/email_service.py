"""
RetinaAI — Email Service (Resend API)
──────────────────────────────────────
Sends HTML emails via the Resend transactional email API (https://resend.com).

From address is always the platform's verified domain, but the display name is
set to the hospital that performed the scan — so patients see e.g.:
    "City Eye Hospital via RetinaAI <noreply@retinaai.com>"

If RESEND_API_KEY is not set, all send calls return False silently and the
API still succeeds — the UI shows a clear setup prompt instead.

Setup (takes 2 minutes):
  1. Go to https://resend.com → sign up free
  2. Dashboard → API Keys → Create API Key → copy it
  3. Add to retina_backend/.env:
       RESEND_API_KEY=re_xxxxxxxxxxxxxxxx
  4. Restart the backend
  5. For production: verify your domain in Resend → set FROM_EMAIL=noreply@yourdomain.com
"""

import os
import math
import base64
import io
import logging
import httpx
from datetime import datetime

logger = logging.getLogger(__name__)

def _get_resend_key() -> str:
    try:
        from app.core.config import get_settings
        return get_settings().RESEND_API_KEY or ""
    except Exception:
        return os.getenv("RESEND_API_KEY", "")

def _get_from_email() -> str:
    try:
        from app.core.config import get_settings
        return get_settings().FROM_EMAIL or "onboarding@resend.dev"
    except Exception:
        return os.getenv("FROM_EMAIL", "onboarding@resend.dev")

DR_LABELS = ["No DR", "Mild DR", "Moderate DR", "Severe DR", "Proliferative DR"]
DR_COLORS = ["#059669", "#65A30D", "#D97706", "#DC2626", "#7F1D1D"]

# Blindness risk data — sourced from ETDRS, WESDR, DCCT, DRCR.net
BLINDNESS_RISK_DATA = [
    {
        "level": "Negligible", "color": "#059669", "bg": "#F0FDF4", "border": "#BBF7D0",
        "pct5yr": "< 1%", "pct10yr": "1–3%",
        "summary": "No diabetic retinopathy detected. Retinal microvasculature appears intact.",
        "action":  "Annual screening. Maintain HbA1c < 7%, BP < 130/80 mmHg.",
        "source":  "WESDR (Klein et al., 1984); WHO Visual Impairment Report 2023",
    },
    {
        "level": "Low", "color": "#65A30D", "bg": "#F7FEE7", "border": "#BEF264",
        "pct5yr": "1–5%", "pct10yr": "5–15%",
        "summary": "Mild NPDR: microaneurysms present. Risk of progression to vision-threatening stages is elevated.",
        "action":  "6-monthly screening. Optimise glycaemic control. Patient education on symptom recognition.",
        "source":  "ETDRS Report #12 (1991); DCCT Research Group (1993)",
    },
    {
        "level": "Moderate", "color": "#D97706", "bg": "#FFFBEB", "border": "#FCD34D",
        "pct5yr": "3–12%", "pct10yr": "15–30%",
        "summary": "Moderate NPDR: haemorrhages, hard exudates, or cotton-wool spots present. CSME may develop.",
        "action":  "3-monthly review. Consider fluorescein angiography. Anti-VEGF or laser if CSME confirmed.",
        "source":  "ETDRS Report #8 (1991); DRCR.net Protocol I (2010)",
    },
    {
        "level": "High", "color": "#DC2626", "bg": "#FFF1F2", "border": "#FECDD3",
        "pct5yr": "15–25%", "pct10yr": "25–45%",
        "summary": "Severe NPDR (4-2-1 rule met): extensive intraretinal haemorrhages, venous beading, or IRMA.",
        "action":  "Urgent ophthalmology referral within 4 weeks. Pan-retinal photocoagulation (PRP) evaluation.",
        "source":  "ETDRS Report #2 (1991); Aiello et al., Ophthalmology 1998",
    },
    {
        "level": "Critical", "color": "#7F1D1D", "bg": "#FEF2F2", "border": "#FECACA",
        "pct5yr": "25–50%", "pct10yr": "50–70%",
        "summary": "Proliferative DR: active neovascularisation detected. Highest risk of permanent, irreversible blindness.",
        "action":  "Emergency ophthalmology referral within 1 week. Immediate PRP or anti-VEGF injection.",
        "source":  "ETDRS Report #14 (1991); DRS Research Group; DRCR.net Protocol S (2015)",
    },
]


def _blindness_risk_html(dr_level: int) -> str:
    """Returns an HTML block for the Blindness Risk Assessment section."""
    r = BLINDNESS_RISK_DATA[min(dr_level, 4)]
    bar_pcts = [4, 20, 40, 68, 95]
    bar_pct  = bar_pcts[min(dr_level, 4)]
    stages   = ["Negligible", "Low", "Moderate", "High", "Critical"]

    stage_cells = "".join(
        f'<td align="center" style="font-size:9px;font-weight:{"700" if i == dr_level else "400"};'
        f'color:{"" + r["color"] + "" if i == dr_level else "#9CA3AF"};'
        f'text-decoration:{"underline" if i == dr_level else "none"};padding:0 2px;">{s}</td>'
        for i, s in enumerate(stages)
    )

    return f"""
<div style="margin:22px 0;border:1.5px solid {r['border']};border-radius:12px;overflow:hidden;background:{r['bg']};">
  <!-- Risk header -->
  <table width="100%" cellpadding="0" cellspacing="0"
         style="border-collapse:collapse;border-bottom:1px solid {r['border']};">
    <tr>
      <td style="padding:13px 18px;vertical-align:middle;">
        <div style="font-size:10px;font-weight:700;color:{r['color']};text-transform:uppercase;
                    letter-spacing:0.9px;margin-bottom:2px;">Blindness Risk Assessment</div>
        <div style="font-size:18px;font-weight:800;color:{r['color']};line-height:1.2;">{r['level']} Risk</div>
      </td>
      <td style="padding:13px 18px;text-align:right;vertical-align:middle;">
        <div style="font-size:9px;font-weight:600;color:{r['color']};text-transform:uppercase;
                    letter-spacing:0.7px;margin-bottom:3px;">5-yr Blindness Prob.</div>
        <div style="font-size:22px;font-weight:800;color:{r['color']};line-height:1.2;">{r['pct5yr']}</div>
      </td>
    </tr>
  </table>

  <!-- Severity bar -->
  <div style="padding:12px 18px 6px;">
    <div style="height:7px;background:#E5E7EB;border-radius:4px;overflow:hidden;margin-bottom:5px;">
      <div style="height:100%;width:{bar_pct}%;
                  background:linear-gradient(90deg,#059669 0%,#D97706 50%,#DC2626 80%,#7F1D1D 100%);
                  border-radius:4px;"></div>
    </div>
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>{stage_cells}</tr>
    </table>
  </div>

  <!-- Summary -->
  <div style="padding:6px 18px 12px;font-size:12px;color:#374151;line-height:1.65;">
    {r['summary']}
  </div>

  <!-- Probability grid -->
  <table width="100%" cellpadding="0" cellspacing="0"
         style="border-collapse:collapse;border-top:1px solid {r['border']};">
    <tr>
      <td width="50%" style="padding:12px 18px;border-right:1px solid {r['border']};">
        <div style="font-size:9px;font-weight:700;color:#6B7280;text-transform:uppercase;
                    letter-spacing:0.7px;margin-bottom:3px;">5-Year Blindness Probability</div>
        <div style="font-size:20px;font-weight:800;color:{r['color']};line-height:1.2;">{r['pct5yr']}</div>
      </td>
      <td width="50%" style="padding:12px 18px;">
        <div style="font-size:9px;font-weight:700;color:#6B7280;text-transform:uppercase;
                    letter-spacing:0.7px;margin-bottom:3px;">10-Year Blindness Probability</div>
        <div style="font-size:20px;font-weight:800;color:{r['color']};line-height:1.2;">{r['pct10yr']}</div>
      </td>
    </tr>
  </table>

  <!-- Recommended action -->
  <div style="padding:12px 18px;border-top:1px solid {r['border']};background:#fff;">
    <div style="font-size:9px;font-weight:700;color:{r['color']};text-transform:uppercase;
                letter-spacing:0.7px;margin-bottom:5px;">Recommended Clinical Action</div>
    <div style="font-size:12px;color:#374151;line-height:1.65;">{r['action']}</div>
  </div>

  <!-- Evidence source -->
  <div style="padding:8px 18px;border-top:1px solid {r['border']};
              font-size:10px;color:#9CA3AF;font-style:italic;">
    Evidence source: {r['source']}
  </div>
</div>"""


def _make_stamp_png_b64(hospital_name: str, clinician_name: str, date_str: str = "") -> str:
    """
    Render a circular official validation stamp as a PNG and return it base64-encoded.
    Works in all email clients (Gmail, Outlook, Apple Mail) — no SVG needed.
    """
    try:
        from PIL import Image, ImageDraw, ImageFont

        SIZE   = 220
        cx, cy = SIZE // 2, SIZE // 2

        # ── Canvas ──────────────────────────────────────────────────────────
        img  = Image.new("RGBA", (SIZE, SIZE), (255, 255, 255, 0))
        draw = ImageDraw.Draw(img)

        # White fill
        draw.ellipse([3, 3, SIZE-3, SIZE-3], fill=(255, 255, 255, 255))
        # Outer thick ring (dark green)
        draw.ellipse([3, 3, SIZE-3, SIZE-3], outline=(27, 67, 50, 255), width=6)
        # Inner thin ring
        draw.ellipse([17, 17, SIZE-17, SIZE-17], outline=(64, 145, 108, 255), width=1)

        # ── Accent dots at 9-o'clock and 3-o'clock ──────────────────────────
        r_dot = SIZE // 2 - 12
        for deg in (0, 180):
            dx = int(cx + r_dot * math.cos(math.radians(deg)))
            dy = int(cy + r_dot * math.sin(math.radians(deg)))
            draw.ellipse([dx-4, dy-4, dx+4, dy+4], fill=(64, 145, 108, 255))

        # ── Fonts ────────────────────────────────────────────────────────────
        _FONT_PATHS = [
            "/System/Library/Fonts/Helvetica.ttc",       # macOS
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",  # Linux
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        def _load(size):
            for p in _FONT_PATHS:
                try:
                    return ImageFont.truetype(p, size)
                except Exception:
                    pass
            return ImageFont.load_default()

        font_arc  = _load(11)   # arc text
        font_chk  = _load(46)   # ✓
        font_val  = _load(10)   # VALIDATED label
        font_date = _load(9)    # date line

        # ── Arc-text helper ──────────────────────────────────────────────────
        def draw_arc_text(text, radius, a_start, a_end, font, color, face_out=True):
            text = text.upper()[:28]
            n = len(text)
            if not n:
                return
            for i, ch in enumerate(text):
                frac    = (i + 0.5) / n
                angle   = a_start + frac * (a_end - a_start)
                rad     = math.radians(angle)
                cx_c    = cx + radius * math.cos(rad)
                cy_c    = cy + radius * math.sin(rad)

                tile = Image.new("RGBA", (26, 26), (255, 255, 255, 0))
                ImageDraw.Draw(tile).text((13, 13), ch, font=font, fill=color, anchor="mm")

                rot = -(angle + 90) if face_out else -(angle - 90)
                tile = tile.rotate(rot, expand=True, resample=Image.BICUBIC)

                img.paste(tile,
                          (int(cx_c - tile.width / 2), int(cy_c - tile.height / 2)),
                          tile)

        # ── Hospital name — top arc (210° → 330°) ────────────────────────────
        draw_arc_text(hospital_name, radius=85, a_start=210, a_end=330,
                      font=font_arc, color=(27, 67, 50, 255), face_out=True)

        # ── Clinician name — bottom arc (30° → 150°) ─────────────────────────
        draw_arc_text(clinician_name, radius=85, a_start=30, a_end=150,
                      font=font_arc, color=(64, 145, 108, 255), face_out=False)

        # ── Centre content ───────────────────────────────────────────────────
        # Thin horizontal rule above checkmark
        draw.line([(cx-35, cy-18), (cx+35, cy-18)], fill=(64, 145, 108, 255), width=1)

        # ✓ checkmark
        draw.text((cx, cy-2), "✓", font=font_chk, fill=(27, 67, 50, 255), anchor="mm")

        # Thin rule below checkmark
        draw.line([(cx-35, cy+20), (cx+35, cy+20)], fill=(64, 145, 108, 255), width=1)

        # VALIDATED
        draw.text((cx, cy+31), "VALIDATED", font=font_val,
                  fill=(64, 145, 108, 255), anchor="mm")

        # Date
        if date_str:
            draw.text((cx, cy+44), date_str[:10], font=font_date,
                      fill=(107, 114, 128, 255), anchor="mm")

        # ── Export ───────────────────────────────────────────────────────────
        out = Image.new("RGB", (SIZE, SIZE), (255, 255, 255))
        out.paste(img, mask=img.split()[3])
        buf = io.BytesIO()
        out.save(buf, format="PNG", optimize=True)
        buf.seek(0)
        return base64.b64encode(buf.read()).decode("utf-8")

    except Exception as e:
        logger.warning(f"Stamp PNG generation failed: {e}")
        return ""


def _is_configured() -> bool:
    return bool(_get_resend_key())


def _from_address(hospital_name: str) -> str:
    """Build a branded From address: 'City Eye Hospital via RetinaAI <noreply@domain.com>'"""
    display = f"{hospital_name} via RetinaAI" if hospital_name else "RetinaAI Diagnostics"
    return f"{display} <{_get_from_email()}>"


async def send_email(
    to_email: str,
    subject: str,
    html_body: str,
    hospital_name: str = "",
) -> bool:
    """
    Send a single HTML email via Resend.
    Returns True on success, False on failure / not configured.
    The From display name is branded to the hospital.
    """
    if not _is_configured():
        logger.warning("Resend API key not set — email not sent (add RESEND_API_KEY to .env)")
        return False

    # ── Recipient whitelist ────────────────────────────────────────────────
    # During development / testing, emails are restricted to a single
    # authorised address to prevent accidental delivery to real patients.
    # Remove or expand this list before a full production rollout.
    ALLOWED_RECIPIENTS = {"mmrlfyp@gmail.com"}
    if to_email.lower() not in ALLOWED_RECIPIENTS:
        logger.warning(
            f"Email blocked — recipient '{to_email}' is not in the allowed list. "
            f"To permit additional addresses, update ALLOWED_RECIPIENTS in email_service.py."
        )
        return False

    from_addr = _from_address(hospital_name)

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {_get_resend_key()}",
                    "Content-Type": "application/json",
                },
                json={
                    "from":    from_addr,
                    "to":      [to_email],
                    "subject": subject,
                    "html":    html_body,
                },
            )
        if resp.status_code in (200, 201):
            logger.info(f"Email sent via Resend to {to_email}: {subject}")
            return True
        else:
            logger.error(f"Resend API error {resp.status_code}: {resp.text}")
            return False
    except Exception as e:
        logger.error(f"Email send failed to {to_email}: {e}")
        return False


# ── Email templates ────────────────────────────────────────────────────────────

def scan_result_html(
    patient_name: str,
    dr_level: int,
    confidence: float,
    findings: str,
    recommendation: str,
    lesions: list,
    clinician_name: str,
    hospital_name: str,
    extra_message: str = "",
    is_validated: bool = False,
    validated_license: str = "—",
    validated_at: str = "",
) -> str:
    """Professional scan result email sent to the patient."""
    dr_label  = DR_LABELS[min(dr_level, 4)]
    dr_color  = DR_COLORS[min(dr_level, 4)]
    conf_pct  = f"{confidence * 100:.1f}%"
    date_str  = datetime.utcnow().strftime("%d %b %Y")
    risk_block = _blindness_risk_html(dr_level)

    # Pure HTML circular stamp — works in Gmail, Outlook, Apple Mail (no images needed)
    _hosp  = hospital_name.upper()
    _doc   = clinician_name.upper()
    _dt    = (validated_at or date_str)[:10].upper()
    stamp_html = f"""
<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 auto;">
  <tr>
    <td width="180" height="180" align="center" valign="middle"
        style="width:180px;height:180px;border-radius:90px;
               border:6px solid #1B4332;background-color:#F0FDF4;
               font-family:Arial,Helvetica,sans-serif;padding:0;">
      <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:148px;border-radius:74px;border:1.5px solid #40916C;">
        <tr>
          <td align="center" style="padding:6px 4px 2px;font-size:7px;font-weight:900;
              color:#1B4332;letter-spacing:2.5px;text-transform:uppercase;line-height:1.4;">
            {_hosp}
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:0 4px;">
            <div style="height:1px;background:#40916C;margin:0 8px;"></div>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:4px 4px 0;font-size:40px;line-height:1;color:#1B4332;">&#10003;</td>
        </tr>
        <tr>
          <td align="center" style="padding:2px 4px 0;font-size:7px;font-weight:900;
              color:#40916C;letter-spacing:3px;">VALIDATED</td>
        </tr>
        <tr>
          <td align="center" style="padding:0 4px;">
            <div style="height:1px;background:#40916C;margin:2px 8px 3px;"></div>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:0 4px 3px;font-size:7px;font-weight:700;
              color:#374151;letter-spacing:1px;">{_doc}</td>
        </tr>
        <tr>
          <td align="center" style="padding:0 4px 6px;font-size:6.5px;
              color:#6B7280;letter-spacing:.5px;">{_dt}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>"""

    lesion_html = "".join(
        f'<span style="display:inline-block;padding:3px 10px;border-radius:20px;'
        f'background:#FEF3C7;color:#92400E;font-size:12px;margin:2px 4px 2px 0;">{l}</span>'
        for l in lesions
    ) or "<span style='color:#6B7280;font-size:12px;'>No lesions detected</span>"

    extra_block = (
        f'<div style="margin:16px 0;padding:14px 16px;background:#F5F1EA;border-radius:8px;'
        f'font-size:13px;color:#374151;line-height:1.6;">{extra_message}</div>'
        if extra_message else ""
    )

    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="font-family:'Helvetica Neue',Arial,sans-serif;background:#EDE8DC;margin:0;padding:24px 0;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10);">

    <!-- Header -->
    <div style="background:#1B4332;padding:24px 32px;">
      <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        <tr>
          <td style="vertical-align:middle;padding-right:14px;">
            <div style="width:44px;height:44px;background:#D8F3DC;border-radius:10px;text-align:center;line-height:44px;font-size:20px;font-weight:900;color:#1B4332;font-family:Georgia,serif;">
              &#9673;
            </div>
          </td>
          <td style="vertical-align:middle;">
            <div style="color:#ffffff;font-size:19px;font-weight:800;letter-spacing:-.3px;font-family:Arial,Helvetica,sans-serif;">{hospital_name}</div>
            <div style="color:#74C69D;font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;font-family:Arial,Helvetica,sans-serif;margin-top:2px;">Powered by RetinaAI Diagnostics</div>
          </td>
        </tr>
      </table>
    </div>

    <!-- Body -->
    <div style="padding:30px 32px;">
      <h2 style="color:#1C1917;font-size:20px;font-weight:700;margin:0 0 4px;">Your Retinal Scan Report</h2>
      <p style="color:#6B7280;font-size:13px;margin:0 0 24px;">
        Dear <strong style="color:#1C1917;">{patient_name}</strong>, your scan performed on {date_str} has been reviewed.
      </p>

      <!-- Diagnosis card -->
      <div style="border:1px solid {dr_color}40;border-radius:12px;padding:20px 22px;margin-bottom:22px;background:{dr_color}08;">
        <div style="font-size:11px;font-weight:700;color:#6B7280;letter-spacing:0.8px;text-transform:uppercase;margin-bottom:10px;">AI Diagnosis</div>
        <div style="display:inline-block;font-size:11px;font-weight:700;color:#fff;background:{dr_color};padding:5px 16px;border-radius:20px;margin-bottom:14px;">{dr_label.upper()}</div>
        <div style="font-size:30px;font-weight:800;color:{dr_color};margin-bottom:2px;">{conf_pct}</div>
        <div style="font-size:12px;color:#6B7280;">Model confidence score</div>
      </div>

      <!-- Findings -->
      <div style="margin-bottom:18px;">
        <div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px;">Clinical Findings</div>
        <p style="font-size:13px;color:#374151;line-height:1.75;margin:0;">{findings}</p>
      </div>

      <!-- Recommendation -->
      <div style="padding:14px 18px;background:#D8F3DC;border-left:4px solid #1B4332;border-radius:0 10px 10px 0;margin-bottom:20px;">
        <div style="font-size:11px;font-weight:700;color:#1B4332;text-transform:uppercase;letter-spacing:.8px;margin-bottom:5px;">Recommendation</div>
        <p style="font-size:13px;color:#1B4332;margin:0;line-height:1.65;">{recommendation}</p>
      </div>

      <!-- Lesions -->
      <div style="margin-bottom:22px;">
        <div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px;">Detected Lesions</div>
        {lesion_html}
      </div>

      <!-- Blindness Risk Assessment -->
      {risk_block}

      {extra_block}

      <!-- Doctor Stamp -->
      {f'''
      <div style="margin-bottom:20px;padding:20px;background:#F0FDF4;border:2px solid #1B4332;border-radius:12px;">
        <div style="font-size:10px;font-weight:700;color:#40916C;text-transform:uppercase;letter-spacing:1px;margin-bottom:18px;text-align:center;">&#9135;&#9135;&#9135; Official Validation Stamp &#9135;&#9135;&#9135;</div>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
          <tr>
            <td style="width:55%;vertical-align:middle;padding-right:18px;">
              <div style="font-size:10px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px;">Validated &amp; Signed By</div>
              <div style="font-size:17px;font-weight:800;color:#1B4332;margin-bottom:6px;">{clinician_name}</div>
              <div style="font-size:12px;color:#374151;margin-bottom:4px;">&#128196; License No: {validated_license}</div>
              <div style="font-size:12px;color:#374151;margin-bottom:4px;">&#127973; {hospital_name}</div>
              <div style="font-size:11px;color:#6B7280;margin-top:8px;">&#128336; Signed: {validated_at or date_str}</div>
            </td>
            <td style="width:45%;text-align:center;vertical-align:middle;">
              {stamp_html}
            </td>
          </tr>
        </table>
        <div style="margin-top:16px;padding-top:12px;border-top:1px dashed #40916C;font-size:10px;color:#6B7280;text-align:center;">
          This digital stamp certifies that the above clinician has reviewed and validated this AI-assisted report.
        </div>
      </div>
      ''' if is_validated else f'''
      <div style="padding:12px 16px;background:#FFFBEB;border:1px solid #FCD34D;border-radius:8px;margin-bottom:20px;font-size:12px;color:#92400E;">
        &#9888; <strong>Preliminary Report</strong> — This report has not yet been formally validated by the clinician.
        Prepared by {clinician_name} at {hospital_name}.
      </div>
      '''}

      <!-- Clinician footer note -->
      <div style="border-top:1px solid #E0D9CE;padding-top:18px;margin-top:8px;">
        <p style="font-size:12px;color:#9CA3AF;line-height:1.65;margin:0;">
          This report was generated by the RetinaAI diagnostic platform at
          <strong style="color:#6B7280;">{hospital_name}</strong> on {date_str}.
          This is an AI-assisted tool — please follow up with your doctor if you have any questions.
        </p>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#F5F1EA;padding:14px 32px;text-align:center;border-top:1px solid #E0D9CE;">
      <p style="font-size:11px;color:#9CA3AF;margin:0;">
        {hospital_name} · RetinaAI Diabetic Retinopathy Screening Platform
      </p>
    </div>
  </div>
</body>
</html>"""


def referral_html(
    patient_name: str,
    dr_level: int,
    confidence: float,
    findings: str,
    recommendation: str,
    specialist_type: str,
    priority: str,
    notes: str,
    referring_clinician: str,
    hospital_name: str,
) -> str:
    """Specialist referral email sent from the hospital to the specialist."""
    dr_label = DR_LABELS[min(dr_level, 4)]
    dr_color = DR_COLORS[min(dr_level, 4)]
    conf_pct = f"{confidence * 100:.1f}%"
    date_str = datetime.utcnow().strftime("%d %b %Y")
    priority_color = {"Emergency": "#DC2626", "Urgent": "#D97706", "Routine": "#059669"}.get(priority, "#6B7280")
    risk_block = _blindness_risk_html(dr_level)

    notes_block = (
        f'<div style="margin-bottom:18px;padding:14px 16px;background:#F5F1EA;border-radius:8px;">'
        f'<div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px;">Clinician Notes</div>'
        f'<p style="font-size:13px;color:#374151;margin:0;line-height:1.6;">{notes}</p></div>'
    ) if notes else ""

    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="font-family:'Helvetica Neue',Arial,sans-serif;background:#EDE8DC;margin:0;padding:24px 0;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.10);">

    <!-- Header -->
    <div style="background:#1B4332;padding:24px 32px;">
      <div style="color:#74C69D;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:6px;">Specialist Referral Request</div>
      <div style="color:#fff;font-size:20px;font-weight:800;">{hospital_name}</div>
      <div style="color:rgba(255,255,255,.6);font-size:12px;margin-top:2px;">RetinaAI Diagnostic Platform · {date_str}</div>
    </div>

    <div style="padding:28px 32px;">

      <!-- Priority banner -->
      <div style="background:{priority_color}12;border:1px solid {priority_color}40;border-radius:10px;padding:13px 18px;margin-bottom:24px;display:flex;align-items:center;">
        <div style="width:11px;height:11px;border-radius:50%;background:{priority_color};flex-shrink:0;margin-right:12px;"></div>
        <span style="font-size:13px;font-weight:700;color:{priority_color};">{priority.upper()} REFERRAL — Action required</span>
      </div>

      <!-- Patient & referral details -->
      <table style="width:100%;border-collapse:collapse;margin-bottom:22px;font-size:13px;">
        <tr style="border-bottom:1px solid #F0EBE3;">
          <td style="padding:10px 0;color:#6B7280;width:160px;font-size:12px;">Patient</td>
          <td style="padding:10px 0;font-weight:600;color:#1C1917;">{patient_name}</td>
        </tr>
        <tr style="border-bottom:1px solid #F0EBE3;">
          <td style="padding:10px 0;color:#6B7280;font-size:12px;">Referring Clinician</td>
          <td style="padding:10px 0;font-weight:600;color:#1C1917;">{referring_clinician} · {hospital_name}</td>
        </tr>
        <tr style="border-bottom:1px solid #F0EBE3;">
          <td style="padding:10px 0;color:#6B7280;font-size:12px;">Requested Specialist</td>
          <td style="padding:10px 0;font-weight:600;color:#1C1917;">{specialist_type}</td>
        </tr>
        <tr style="border-bottom:1px solid #F0EBE3;">
          <td style="padding:10px 0;color:#6B7280;font-size:12px;">AI Diagnosis</td>
          <td style="padding:10px 0;font-weight:700;color:{dr_color};">{dr_label} ({conf_pct} confidence)</td>
        </tr>
        <tr>
          <td style="padding:10px 0;color:#6B7280;font-size:12px;">Referral Date</td>
          <td style="padding:10px 0;color:#374151;">{date_str}</td>
        </tr>
      </table>

      <!-- Findings -->
      <div style="margin-bottom:18px;">
        <div style="font-size:11px;font-weight:700;color:#6B7280;text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px;">AI Clinical Findings</div>
        <p style="font-size:13px;color:#374151;line-height:1.75;margin:0;">{findings}</p>
      </div>

      <!-- Recommendation -->
      <div style="padding:14px 18px;background:#D8F3DC;border-left:4px solid #1B4332;border-radius:0 10px 10px 0;margin-bottom:20px;">
        <div style="font-size:11px;font-weight:700;color:#1B4332;text-transform:uppercase;letter-spacing:.8px;margin-bottom:5px;">AI Recommendation</div>
        <p style="font-size:13px;color:#1B4332;margin:0;line-height:1.65;">{recommendation}</p>
      </div>

      <!-- Blindness Risk Assessment -->
      {risk_block}

      {notes_block}

      <div style="border-top:1px solid #E0D9CE;padding-top:16px;">
        <p style="font-size:12px;color:#9CA3AF;line-height:1.65;margin:0;">
          This referral was initiated via the RetinaAI Diagnostic Platform by {referring_clinician} at {hospital_name}.
          AI-assisted findings should be confirmed by full clinical examination.
        </p>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#F5F1EA;padding:14px 32px;text-align:center;border-top:1px solid #E0D9CE;">
      <p style="font-size:11px;color:#9CA3AF;margin:0;">
        {hospital_name} · RetinaAI Diabetic Retinopathy Screening Platform
      </p>
    </div>
  </div>
</body>
</html>"""
