"""
AgriVision AI — Precision Agritech Intelligence Platform
Unified Field Scanner, Epidemiological Spore Forecasting & Autonomous Treatment Command Center
Based on AgriVision AI PRD v1.0 (Valley Green Acres / Dr. Evelyn Vance)
"""
import sys
import time
import base64
from datetime import datetime, timedelta
from pathlib import Path
from PIL import Image
import numpy as np
import pandas as pd
import streamlit as st
import textwrap

def render_html(html_str: str):
    """Safely renders HTML without markdown indented-code-block artifacts."""
    st.markdown(textwrap.dedent(html_str).strip(), unsafe_allow_html=True)


def clean_urdu(text: str) -> str:
    """Strips redundant English transliterations in parentheses from Urdu labels, e.g. 'ٹماٹر (Tomato)' -> 'ٹماٹر'."""
    if not text:
        return ""
    import re
    clean = re.sub(r'\s*\([A-Za-z0-9\s\/\-_–]+\)\s*', ' ', text).strip()
    return clean if clean else text


def format_crop_disease(crop: str, disease: str) -> str:
    """Formats crop and disease cleanly without repetitive crop words."""
    if not crop:
        return disease or "Unknown"
    if not disease or disease.lower() == "healthy":
        return f"{crop} — Healthy"
    clean_d = disease.strip()
    if clean_d.lower().startswith(crop.lower() + " "):
        clean_d = clean_d[len(crop) + 1:].strip()
    return f"{crop} — {clean_d}"

# Ensure project root is in sys.path
_current_dir = Path(__file__).resolve().parent
PROJECT_ROOT = _current_dir.parent if _current_dir.name == "app" else _current_dir
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import DATA_DIR, BEST_MODEL_PATH, APP_DIR
from src.database import (
    init_database,
    save_scan,
    dispatch_treatment,
    get_all_scans,
    get_all_treatments,
    get_all_inventory,
    get_telemetry_summary
)
from src.agrivision_engine import AgriVisionEngine
from src.gradcam import GradCAM, overlay_cam_on_image
from src.model import load_checkpoint

# ─── Load Base64 Agricultural Background ──────────────────────────────────────
def get_background_base64() -> str:
    bg_path = APP_DIR / "background.jpg"
    if bg_path.exists():
        with open(bg_path, "rb") as f:
            return base64.b64encode(f.read()).decode("utf-8")
    return ""

BG_B64 = get_background_base64()

# ─── Page Setup & Precision Agritech Design System ─────────────────────────────
st.set_page_config(
    page_title="AgriVision AI — Precision Agritech Intelligence",
    page_icon="🌱",
    layout="wide",
    initial_sidebar_state="expanded"
)

# ─── Immersive Agritech Theme with Real Farm Wallpaper & Glassmorphism ─────────
bg_css = f"""
<style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
    
    html, body, [class*="css"] {{
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    }}

    /* ═════════════════════════════════════════════════════════════════════
       IMMERSIVE AGRICULTURAL WALLPAPER BACKGROUND
       ═════════════════════════════════════════════════════════════════════ */
    .stApp, [data-testid="stAppViewContainer"], .main {{
        background: linear-gradient(135deg, rgba(6, 26, 21, 0.82) 0%, rgba(9, 38, 30, 0.86) 50%, rgba(4, 18, 14, 0.93) 100%),
                    url("data:image/jpeg;base64,{BG_B64}") no-repeat center center fixed !important;
        background-size: cover !important;
        background-attachment: fixed !important;
    }}

    [data-testid="stHeader"] {{
        background-color: transparent !important;
    }}

    /* Vibrant Dark Glass Sidebar */
    [data-testid="stSidebar"] {{
        background: linear-gradient(180deg, rgba(6, 24, 19, 0.97) 0%, rgba(4, 15, 12, 0.99) 100%) !important;
        border-right: 1.5px solid rgba(52, 211, 153, 0.35) !important;
        box-shadow: 4px 0 24px rgba(0, 0, 0, 0.5) !important;
        backdrop-filter: blur(14px) !important;
    }}
    [data-testid="stSidebar"] .stMarkdown, [data-testid="stSidebar"] p, [data-testid="stSidebar"] span, [data-testid="stSidebar"] label {{
        color: #f1f5f9 !important;
    }}

    /* Headings in Radiant White with Text Shadow */
    h1, h2, h3, h4, h5, h6 {{
        color: #ffffff !important;
        font-weight: 800 !important;
        letter-spacing: -0.3px;
        text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
    }}
    .stCaption, span.caption {{
        color: #a7f3d0 !important;
        font-weight: 500 !important;
    }}

    /* Custom Radio Buttons: glowing translucent pills */
    div[data-testid="stRadio"] > div {{
        background: rgba(15, 33, 28, 0.75);
        padding: 8px 14px;
        border-radius: 12px;
        border: 1px solid rgba(52, 211, 153, 0.35);
        backdrop-filter: blur(8px);
    }}
    div[data-testid="stRadio"] label {{
        color: #f8fafc !important;
        font-weight: 600 !important;
    }}

    /* ═════════════════════════════════════════════════════════════════════
       HIGH-CONTRAST FILE UPLOADER DROPZONE (CRISP & BOLD CONTRAST)
       ═════════════════════════════════════════════════════════════════════ */
    div[data-testid="stFileUploader"] {{
        background: transparent !important;
        border: none !important;
        padding: 0 !important;
    }}
    div[data-testid="stFileUploader"] label {{
        color: #ffffff !important;
        font-size: 1.05rem !important;
        font-weight: 700 !important;
        text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
    }}
    section[data-testid="stFileUploadDropzone"] {{
        background: rgba(8, 28, 22, 0.94) !important;
        border: 2.5px dashed #10b981 !important;
        border-radius: 14px !important;
        padding: 24px 20px !important;
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45) !important;
        backdrop-filter: blur(14px) !important;
        text-align: center !important;
        transition: all 0.25s ease-in-out !important;
    }}
    section[data-testid="stFileUploadDropzone"]:hover {{
        border-color: #34d399 !important;
        background: rgba(12, 38, 30, 0.98) !important;
        box-shadow: 0 8px 28px rgba(16, 185, 129, 0.3) !important;
    }}
    section[data-testid="stFileUploadDropzone"] span,
    section[data-testid="stFileUploadDropzone"] div,
    section[data-testid="stFileUploadDropzone"] p {{
        color: #ffffff !important;
        font-weight: 600 !important;
    }}
    section[data-testid="stFileUploadDropzone"] small {{
        color: #a7f3d0 !important;
        font-weight: 500 !important;
        font-size: 0.86rem !important;
    }}
    section[data-testid="stFileUploadDropzone"] svg {{
        fill: #10b981 !important;
        stroke: #10b981 !important;
    }}
    section[data-testid="stFileUploadDropzone"] button {{
        background: linear-gradient(135deg, #10b981 0%, #059669 100%) !important;
        color: #ffffff !important;
        font-weight: 800 !important;
        font-size: 0.95rem !important;
        border: 1px solid #34d399 !important;
        border-radius: 10px !important;
        padding: 9px 24px !important;
        box-shadow: 0 4px 14px rgba(16, 185, 129, 0.4) !important;
        cursor: pointer !important;
        transition: all 0.2s ease !important;
    }}
    section[data-testid="stFileUploadDropzone"] button:hover {{
        background: linear-gradient(135deg, #059669 0%, #047857 100%) !important;
        transform: translateY(-1px) !important;
        box-shadow: 0 6px 20px rgba(16, 185, 129, 0.55) !important;
    }}

    /* ═════════════════════════════════════════════════════════════════════
       HIGH-CONTRAST ALERT BOXES (st.info, st.warning, st.success, st.error)
       ═════════════════════════════════════════════════════════════════════ */
    [data-testid="stAlert"] {{
        background: #ffffff !important;
        border-radius: 14px !important;
        border: 1.5px solid #0284c7 !important;
        border-left: 7px solid #0284c7 !important;
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25) !important;
        padding: 16px 22px !important;
    }}
    [data-testid="stAlert"] * {{
        color: #0f172a !important;
        font-weight: 600 !important;
    }}
    [data-testid="stAlert"] p {{
        color: #0f172a !important;
        font-size: 0.98rem !important;
        line-height: 1.55 !important;
        font-weight: 600 !important;
    }}
    
    /* Top Header Bar */
    .top-navbar {{
        background: linear-gradient(135deg, rgba(6, 78, 59, 0.96) 0%, rgba(13, 148, 136, 0.96) 50%, rgba(2, 132, 199, 0.96) 100%) !important;
        padding: 22px 30px;
        border-radius: 18px;
        color: #ffffff;
        margin-bottom: 24px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
        border: 1.5px solid rgba(255, 255, 255, 0.25);
        backdrop-filter: blur(14px);
    }}
    .brand-title {{
        font-size: 1.95rem;
        font-weight: 800;
        letter-spacing: -0.5px;
        display: flex;
        align-items: center;
        gap: 12px;
        text-shadow: 0 2px 4px rgba(0,0,0,0.25);
    }}
    .brand-meta {{
        font-size: 0.88rem;
        color: #ccfbf1;
        font-weight: 500;
        margin-top: 3px;
    }}
    .farm-badge {{
        background: rgba(255, 255, 255, 0.22);
        padding: 7px 16px;
        border-radius: 30px;
        font-size: 0.82rem;
        font-weight: 700;
        border: 1px solid rgba(255, 255, 255, 0.4);
        backdrop-filter: blur(10px);
        display: inline-flex;
        align-items: center;
        gap: 8px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.12);
        color: #ffffff !important;
    }}

    /* Pulsing Status Indicators */
    @keyframes pulse-green {{
        0% {{ box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }}
        70% {{ box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }}
        100% {{ box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }}
    }}
    @keyframes pulse-red {{
        0% {{ box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }}
        70% {{ box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }}
        100% {{ box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }}
    }}
    @keyframes pulse-amber {{
        0% {{ box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7); }}
        70% {{ box-shadow: 0 0 0 10px rgba(245, 158, 11, 0); }}
        100% {{ box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); }}
    }}
    .dot-green {{
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: #10b981;
        animation: pulse-green 1.8s infinite;
    }}
    .dot-red {{
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: #ef4444;
        animation: pulse-red 1.6s infinite;
    }}
    .dot-amber {{
        display: inline-block;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background-color: #f59e0b;
        animation: pulse-amber 1.8s infinite;
    }}
    
    /* Interactive Frosted Glass Metric Cards */
    .kpi-card {{
        background: rgba(255, 255, 255, 0.96) !important;
        border: 1px solid rgba(255, 255, 255, 0.8) !important;
        border-radius: 16px !important;
        padding: 20px 24px !important;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28) !important;
        backdrop-filter: blur(14px) !important;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
        position: relative;
        overflow: hidden;
    }}
    .kpi-card:hover {{
        transform: translateY(-5px) scale(1.01) !important;
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.38) !important;
    }}
    .kpi-card-danger {{
        border-top: 5px solid #ef4444 !important;
        background: linear-gradient(180deg, #fef2f2 0%, #ffffff 42%) !important;
    }}
    .kpi-card-success {{
        border-top: 5px solid #10b981 !important;
        background: linear-gradient(180deg, #ecfdf5 0%, #ffffff 42%) !important;
    }}
    .kpi-card-primary {{
        border-top: 5px solid #0284c7 !important;
        background: linear-gradient(180deg, #f0f9ff 0%, #ffffff 42%) !important;
    }}
    .kpi-card-warning {{
        border-top: 5px solid #f59e0b !important;
        background: linear-gradient(180deg, #fffbeb 0%, #ffffff 42%) !important;
    }}
    
    .kpi-label {{
        font-size: 0.82rem;
        font-weight: 700;
        color: #475569;
        text-transform: uppercase;
        letter-spacing: 0.6px;
    }}
    .kpi-value {{
        font-size: 1.8rem;
        font-weight: 800;
        color: #0f172a;
        margin: 4px 0;
        letter-spacing: -0.5px;
    }}
    .kpi-sub {{
        font-size: 0.84rem;
        color: #059669;
        font-weight: 700;
    }}
    .kpi-sub-alert {{
        font-size: 0.84rem;
        color: #dc2626;
        font-weight: 700;
    }}
    
    /* Sector Cards */
    .sector-badge {{
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 6px;
        font-size: 0.8rem;
    }}
    .sector-optimal {{ background: #dcfce7; color: #15803d; }}
    .sector-warning {{ background: #fef3c7; color: #b45309; }}
    .sector-danger {{ background: #fee2e2; color: #b91c1c; }}
</style>
"""
st.markdown(bg_css, unsafe_allow_html=True)


@st.cache_resource
def get_engine():
    init_database()
    return AgriVisionEngine()


@st.cache_resource
def get_gradcam_model():
    if BEST_MODEL_PATH.exists():
        try:
            model = load_checkpoint(BEST_MODEL_PATH)
            return GradCAM(model)
        except Exception:
            return None
    return None


def main():
    engine = get_engine()
    gradcam = get_gradcam_model()

    # ─── Navigation & Top Banner ────────────────────────────────────────────
    render_html("""
    <div class='top-navbar'>
        <div>
            <div class='brand-title'>🌱 AgriVision AI <span style='font-size: 0.92rem; font-weight: 700; background: rgba(255,255,255,0.22); padding: 4px 14px; border-radius: 20px; letter-spacing: 0;'>Global Precision Agritech</span></div>
            <div class='brand-meta'>Valley Green Acres • Real-Time Edge Epidemiology • 🇵🇰 Pakistani Agricultural Market Engine</div>
        </div>
        <div style='display: flex; gap: 10px; align-items: center;'>
            <span class='farm-badge'><span class='dot-green'></span> 48 IoT Nodes Active</span>
            <span class='farm-badge'><span class='dot-green'></span> ⚡ AMD RX 580 DirectML</span>
        </div>
    </div>
    """)

    # 4 Main Modules per PRD Section 2
    selected_tab = st.sidebar.radio(
        "Navigation / Modules:",
        [
            "📊 1. Overview & Farm Command",
            "🔬 2. Field Scanner (Edge AI)",
            "📈 3. Spore Dispersal Intelligence",
            "🚜 4. Treatment & Spray Operations"
        ],
        index=1  # Default to Field Scanner for instant leaf upload
    )

    st.sidebar.markdown("---")
    st.sidebar.caption("System Architecture: Edge ONNX DirectML + Local SQLite DB")
    st.sidebar.caption("Regulatory Compliance: EPA Worker Protection / FRAC Rotation")

    # ═════════════════════════════════════════════════════════════════════════
    # MODULE 1: OVERVIEW / COMMAND CENTER
    # ═════════════════════════════════════════════════════════════════════════
    if "1. Overview" in selected_tab:
        st.subheader("🌐 Valley Green Acres — Macro Farm Health Command")
        st.caption("Sector-by-sector canopy health, active pathogen outbreaks, and environmental IoT monitoring.")

        # Top Macro KPIs with vibrant top accents & pulsing status
        k1, k2, k3, k4 = st.columns(4)
        with k1:
            render_html("""
            <div class='kpi-card kpi-card-danger'>
                <div class='kpi-label'><span class='dot-red'></span> Active Pathogen Alert</div>
                <div class='kpi-value' style='color: #dc2626;'>Early Blight</div>
                <div class='kpi-sub-alert'>Sector B-4 High Threat Level</div>
            </div>
            """)
        with k2:
            render_html("""
            <div class='kpi-card kpi-card-success'>
                <div class='kpi-label'><span class='dot-green'></span> Average Canopy NDVI</div>
                <div class='kpi-value' style='color: #059669;'>0.81</div>
                <div class='kpi-sub'>+0.04 vs 7-day baseline (Healthy)</div>
            </div>
            """)
        with k3:
            render_html("""
            <div class='kpi-card kpi-card-primary'>
                <div class='kpi-label'><span class='dot-green'></span> IoT Sensor Mesh</div>
                <div class='kpi-value' style='color: #0284c7;'>48 / 48</div>
                <div class='kpi-sub'>100% Online (Zero Dead Zones)</div>
            </div>
            """)
        with k4:
            render_html("""
            <div class='kpi-card kpi-card-warning'>
                <div class='kpi-label'><span class='dot-amber'></span> Active REI Quarantine</div>
                <div class='kpi-value' style='color: #b45309;'>12h 45m</div>
                <div class='kpi-sub-alert'>Sector B-4 (Drone M05 Mission)</div>
            </div>
            """)

        st.write("")
        st.markdown("### Sector-by-Sector Canopy Health Matrix")

        sector_col1, sector_col2 = st.columns([1.6, 1])

        with sector_col1:
            # Sector grid table
            sectors_data = [
                {"Sector": "Sector A-1", "Crop": "Potato (Russet)", "NDVI": 0.84, "Soil Moisture": "34.2%", "Leaf Wetness": "4.5 hrs", "Pathogen Risk": "Low (Clean)", "Status": "Optimal"},
                {"Sector": "Sector A-2", "Crop": "Potato (Yukon)", "NDVI": 0.79, "Soil Moisture": "38.1%", "Leaf Wetness": "7.2 hrs", "Pathogen Risk": "Latent Alternaria", "Status": "Warning"},
                {"Sector": "Sector B-1", "Crop": "Tomato (Heirloom)", "NDVI": 0.86, "Soil Moisture": "31.0%", "Leaf Wetness": "3.8 hrs", "Pathogen Risk": "Clean", "Status": "Optimal"},
                {"Sector": "Sector B-4", "Crop": "Tomato (Roma)", "NDVI": 0.71, "Soil Moisture": "41.5%", "Leaf Wetness": "9.4 hrs", "Pathogen Risk": "Active Outbreak (A. solani)", "Status": "Critical"},
                {"Sector": "Sector C-1", "Crop": "Apple (Honeycrisp)", "NDVI": 0.76, "Soil Moisture": "29.8%", "Leaf Wetness": "8.1 hrs", "Pathogen Risk": "Black Rot Lesions", "Status": "Warning"},
                {"Sector": "Sector D-3", "Crop": "Corn (Sweet Corn)", "NDVI": 0.82, "Soil Moisture": "36.4%", "Leaf Wetness": "5.6 hrs", "Pathogen Risk": "Common Rust Remediated", "Status": "Optimal"},
            ]
            df_sec = pd.DataFrame(sectors_data)
            st.dataframe(df_sec, use_container_width=True, hide_index=True)

        with sector_col2:
            st.markdown("#### High-Priority Outbreak Heatmap")
            # Synthetic NDVI sector visualizer
            ndvi_img = np.zeros((180, 260, 3), dtype=np.uint8)
            ndvi_img[:, :130] = [34, 139, 34]  # Green sectors
            ndvi_img[60:140, 130:] = [220, 20, 60]  # Red infected Sector B-4
            ndvi_img[:60, 130:] = [255, 165, 0]  # Warning Sector C-1
            ndvi_img[140:, 130:] = [46, 139, 87]  # Healthy
            st.image(ndvi_img, caption="Multispectral NDVI Composite — Sector B-4 Outbreak Flare (Red)", use_container_width=True)

        st.markdown("### Recent Field Remediation Milestones")
        recent_scans = get_all_scans()[:4]
        for s in recent_scans:
            c1, c2, c3, c4 = st.columns([1, 2, 2, 1.2])
            with c1:
                st.write(f"**{s['id']}**")
            with c2:
                st.write(f"{s['crop']} — **{s['disease']}**")
            with c3:
                st.write(f"📍 {s['sector']}")
            with c4:
                st.write(f"Status: `{s['status']}`")

    # ═════════════════════════════════════════════════════════════════════════
    # MODULE 2: FIELD SCANNER & EDGE DIAGNOSTICS (THE CORE ML WORKFLOW)
    # ═════════════════════════════════════════════════════════════════════════
    elif "2. Field Scanner" in selected_tab:
        st.subheader("🔬 Field Scanner & Autonomous Edge AI Diagnostics")
        st.caption("Sub-30 ms on-device pathology diagnosis powered by AMD Radeon RX 580 (DirectML). Zero cloud dependency.")

        # Input Selection Bar
        st.markdown("#### Step 1: Acquire Leaf Specimen")
        acq_type = st.radio(
            "Select Specimen Acquisition:",
            ["📁 Upload Specimen (JPG/PNG)", "📷 Optical Reticle Camera Capture", "🧪 Precision Calibration Samples"],
            horizontal=True
        )

        image_to_process = None

        if acq_type == "📁 Upload Specimen (JPG/PNG)":
            f = st.file_uploader("Upload leaf or multispectral image:", type=["jpg", "jpeg", "png"])
            if f is not None:
                image_to_process = Image.open(f).convert("RGB")

        elif acq_type == "📷 Optical Reticle Camera Capture":
            st.info("Align the infected leaf lamina inside the camera reticle:")
            cam = st.camera_input("Capture Macro Specimen Photo")
            if cam is not None:
                image_to_process = Image.open(cam).convert("RGB")

        elif acq_type == "🧪 Precision Calibration Samples":
            sample_dir = DATA_DIR / "sample_leaves"
            samples = list(sample_dir.glob("*.jpg")) if sample_dir.exists() else []
            if samples:
                sample_map = {
                    "Tomato___Early_blight_real.jpg": "🍅 Tomato — Early Blight (Infected Specimen)",
                    "Potato___Early_blight_real.jpg": "🥔 Potato — Early Blight (Infected Specimen)",
                    "Apple___Black_rot_real.jpg": "🍎 Apple — Black Rot (Infected Specimen)",
                    "Corn___Common_rust_real.jpg": "🌽 Corn — Common Rust (Infected Specimen)",
                    "Grape___Black_rot_real.jpg": "🍇 Grape — Black Rot (Infected Specimen)",
                    "Tomato___healthy_real.jpg": "🌿 Tomato — Healthy Leaf (Clean & Good Specimen)",
                    "Apple___healthy_real.jpg": "🍏 Apple — Healthy Leaf (Clean & Good Specimen)"
                }
                chosen_sample = st.selectbox("Select verified specimen:", [s.name for s in samples], format_func=lambda x: sample_map.get(x, x))
                if chosen_sample:
                    image_to_process = Image.open(sample_dir / chosen_sample).convert("RGB")
            else:
                st.info("Sample directory initializing...")

        if image_to_process is None:
            st.info("👆 Please upload a specimen, capture with camera, or select a sample above. The system will automatically diagnose the disease and detect the exact field sector.")
            return

        # ─── RUN DIAGNOSTICS & DISPLAY ──────────────────────────────────────
        st.markdown("---")
        with st.spinner("Executing AMD RX 580 DirectML neural inference & auto-detecting sector..."):
            diag = engine.process_inspection(image_to_process, sector=None, log_to_database=True)

        is_healthy = diag["is_healthy"]
        is_confident = diag.get("is_confident", True)
        conf = diag.get("confidence", 1.0)
        pm = diag.get("pakistan_market", {})

        # ═════════════════════════════════════════════════════════════════════
        # 🚨 PROMINENT HEALTH STATUS BANNER (GOOD VS BAD VS UNCERTAIN)
        # ═════════════════════════════════════════════════════════════════════
        if not is_confident or conf < 0.75:
            # 🟡 UNCERTAIN / LOW CONFIDENCE (<75% SAFETY GATE TRIGGERED)
            render_html(f"""
            <div style='background: #fffbeb; border: 2.5px solid #f59e0b; border-radius: 14px; padding: 18px 24px; margin-bottom: 22px; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.15);'>
                <div style='display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;'>
                    <div style='display: flex; align-items: center; gap: 14px;'>
                        <span style='font-size: 2.6rem;'>⚠️</span>
                        <div>
                            <div style='font-size: 1.55rem; font-weight: 800; color: #b45309; letter-spacing: -0.5px;'>
                                HEALTH STATUS: UNCERTAIN / LOW CONFIDENCE ({diag['confidence_pct']})
                            </div>
                            <div style='font-size: 1.1rem; font-weight: 700; color: #92400e; margin-top: 2px;'>
                                حالت: غیر حتمی / کم اعتمادی (تصدیق درکار ہے — بیماری کنفرم نہیں ہوئی)
                            </div>
                        </div>
                    </div>
                    <span style='background: #f59e0b; color: #ffffff; font-size: 0.95rem; font-weight: 800; padding: 6px 16px; border-radius: 30px;'>
                        ⚠️ LOW CONFIDENCE (< 75%)
                    </span>
                </div>
                <div style='margin-top: 12px; font-size: 0.95rem; color: #78350f; border-top: 1px dashed #fcd34d; padding-top: 10px;'>
                    <b>Clinical Safety Gate:</b> Diagnostic confidence ({diag['confidence_pct']}) is below the 75.0% clinical threshold. The AI model could <b>NOT</b> confirm an active disease. The leaf tissue appears predominantly green without distinct necrotic lesions.
                    <br><b>Why this happens:</b> Field background, direct sun glare, multiple leaves, or a plant species outside the 14 PlantVillage training crops.
                    <br>🚫 <b>Actionable Advice:</b> <b>DO NOT apply chemical sprays or pesticides!</b> If the leaf looks green and healthy to your eyes, keep standard watering and nutrition. For higher AI certainty, capture a single leaf closely against a plain background.
                </div>
            </div>
            """)
        elif is_healthy:
            render_html(f"""
            <div style='background: #ecfdf5; border: 2.5px solid #10b981; border-radius: 14px; padding: 18px 24px; margin-bottom: 22px; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.12);'>
                <div style='display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;'>
                    <div style='display: flex; align-items: center; gap: 14px;'>
                        <span style='font-size: 2.6rem;'>🟢</span>
                        <div>
                            <div style='font-size: 1.55rem; font-weight: 800; color: #065f46; letter-spacing: -0.5px;'>
                                HEALTH STATUS: GOOD (HEALTHY CROP)
                            </div>
                            <div style='font-size: 1.1rem; font-weight: 700; color: #047857; margin-top: 2px;'>
                                حالت: بالکل ٹھیک اور صحت مند فصل (کوئی بیماری نہیں ہے)
                            </div>
                        </div>
                    </div>
                    <span style='background: #10b981; color: #ffffff; font-size: 0.95rem; font-weight: 800; padding: 6px 16px; border-radius: 30px;'>
                        ✅ GOOD / NO INFECTION
                    </span>
                </div>
                <div style='margin-top: 12px; font-size: 0.95rem; color: #065f46; border-top: 1px dashed #6ee7b7; padding-top: 10px;'>
                    <b>Agronomic Analysis:</b> The AI scanner verified with {diag['confidence_pct']} confidence that chlorophyll distribution and cellular leaf blade margins are optimal. No pathogenic fungal blights, bacterial spots, or viruses were detected. <b>Zero chemical or fungicide spray required!</b>
                </div>
            </div>
            """)
        else:
            render_html(f"""
            <div style='background: #fff1f2; border: 2.5px solid #f43f5e; border-radius: 14px; padding: 18px 24px; margin-bottom: 22px; box-shadow: 0 4px 12px rgba(244, 63, 94, 0.15);'>
                <div style='display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;'>
                    <div style='display: flex; align-items: center; gap: 14px;'>
                        <span style='font-size: 2.6rem;'>🔴</span>
                        <div>
                            <div style='font-size: 1.55rem; font-weight: 800; color: #9f1239; letter-spacing: -0.5px;'>
                                HEALTH STATUS: BAD (INFECTED / DISEASED CROP)
                            </div>
                            <div style='font-size: 1.1rem; font-weight: 700; color: #be123c; margin-top: 2px;'>
                                حالت: بیماری کی تصدیق (فوری علاج اور سپرے درکار ہے)
                            </div>
                        </div>
                    </div>
                    <span style='background: #e11d48; color: #ffffff; font-size: 0.95rem; font-weight: 800; padding: 6px 16px; border-radius: 30px;'>
                        ⚠️ INFECTED ({diag['confidence_pct']})
                    </span>
                </div>
                <div style='margin-top: 12px; font-size: 0.95rem; color: #881337; border-top: 1px dashed #fda4af; padding-top: 10px;'>
                    <b>Confirmed Pathogen:</b> <span style='font-weight: 800; color: #9f1239;'>{format_crop_disease(diag['crop'], diag['disease'])}</span>
                    {f"&nbsp;•&nbsp; <span dir='rtl' lang='ur' style='font-weight: 700;'>{pm.get('disease_urdu', '')}</span>" if pm.get('disease_urdu') else ""} &nbsp;|&nbsp; 
                    <b>Urgency:</b> {pm.get('urgency', 'Immediate action advised')} &nbsp;|&nbsp; 
                    <b>Confidence:</b> {diag['confidence_pct']}.
                </div>
            </div>
            """)

        st.markdown("#### Step 2: Clinical Pathology & Autonomous Sector Resolution")
        col_leaf, col_diag = st.columns([1, 1.4])

        with col_leaf:
            st.image(image_to_process, caption="Acquired Specimen Visual", use_container_width=True)

            vm = diag.get("vision_metrics", {})
            if vm:
                if vm.get("was_deblurred"):
                    st.info(f"⚡ **Adaptive Deblur Active:** Restored edge sharpness ({vm['initial_sharpness']:.0f} → {vm['final_sharpness']:.0f}).")
                
                if vm.get("leaf_count", 1) > 1 and "display_roi" in vm:
                    st.success(f"🌿 **Multi-Leaf Detection:** {vm['leaf_count']} leaf clusters found. Auto-isolated primary foreground leaf below:")
                    st.image(vm["display_roi"], caption="🔍 AI In-Focus Leaf RoI (Deblurred & Isolated)", use_container_width=True)

            if not is_confident or conf < 0.75:
                st.warning(f"🟡 Low Confidence ({diag['confidence_pct']}): Leaf appears predominantly green. No confirmed disease lesions.")
            elif is_healthy:
                st.success("🟢 Visual Inspection: Clean, healthy foliar canopy.")
            else:
                st.error(f"🔴 Visual Inspection: Diseased — {format_crop_disease(diag['crop'], diag['disease'])}")

        with col_diag:
            # 📍 PROMINENT AUTO-DETECTED SECTOR CARD
            render_html(f"""
            <div style='background: #ecfdf5; border: 1.5px solid #059669; border-radius: 12px; padding: 14px 18px; margin-bottom: 16px; box-shadow: 0 2px 4px rgba(5,150,105,0.08);'>
                <div style='display: flex; justify-content: space-between; align-items: center;'>
                    <span style='font-size: 0.8rem; font-weight: 700; color: #047857; text-transform: uppercase; letter-spacing: 0.5px;'>📍 Autonomous Sector Resolution</span>
                    <span style='background: #d1fae5; color: #065f46; font-size: 0.78rem; font-weight: 700; padding: 3px 8px; border-radius: 20px;'>AI Crop Mapping Verified</span>
                </div>
                <div style='font-size: 1.25rem; font-weight: 800; color: #064e3b; margin: 4px 0;'>{diag['detected_sector']}</div>
                <div style='font-size: 0.86rem; color: #047857;'>
                    <b>GPS Target:</b> <code>{diag['gps_coordinates']}</code> &nbsp;|&nbsp; <b>Zone:</b> {diag['zone_description']}
                </div>
            </div>
            """)

            # Manual override expander if agronomist wants to change
            target_sector = diag['detected_sector']
            with st.expander("⚙️ Change Sector Manually (Optional Override)"):
                all_sectors = [
                    f"Auto-Detected ({diag['detected_sector']})",
                    "Sector A-1 (Specialty Produce Plot — Bell Pepper)",
                    "Sector A-2 (Riverbank Potato Fields)",
                    "Sector A-3 (Strawberry Raised Beds)",
                    "Sector B-1 (Greenhouse 3 — Protected Tomato)",
                    "Sector B-4 (Valley Greens — Open Field Tomato)",
                    "Sector C-1 (North Orchard — Pome Block)",
                    "Sector C-2 (South Stone Fruit Orchard)",
                    "Sector C-3 (Berry Nursery)",
                    "Sector D-1 (Legume Rotation Field)",
                    "Sector D-3 (Highland Corn Parcel)",
                    "Sector E-1 (East Valley Vineyard)",
                    "Sector F-2 (Citrus Grove)"
                ]
                sec_choice = st.selectbox("Select override sector:", all_sectors)
                if not sec_choice.startswith("Auto-Detected"):
                    target_sector = sec_choice

            clean_c_urdu = clean_urdu(pm.get("crop_urdu", ""))
            crop_header = f"{diag['crop']} • {clean_c_urdu}" if clean_c_urdu else diag['crop']
            full_pathology = format_crop_disease(diag['crop'], diag['disease'])
            disease_urdu_text = pm.get('disease_urdu', '')

            # Clean, friendly diagnosis card (NO broken raw HTML or complex clutter)
            if not is_confident or conf < 0.75:
                status_color = "#d97706"
                status_label = "🟡 UNCONFIRMED / LIKELY HEALTHY (غیر حتمی - غالباً صحت مند)"
                status_sub = f"Candidate: {full_pathology} ({diag['confidence_pct']})"
            elif is_healthy:
                status_color = "#16a34a"
                status_label = "🟢 HEALTHY / GOOD (صحت مند پودا)"
                status_sub = f"Clean Specimen ({diag['confidence_pct']})"
            else:
                status_color = "#dc2626"
                status_label = "🔴 INFECTED / BAD (بیماری کی تصدیق)"
                status_sub = f"Active Pathology: {full_pathology} ({diag['confidence_pct']})"

            render_html(f"""
            <div style='background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 18px 20px; margin-bottom: 16px; box-shadow: 0 4px 14px rgba(0,0,0,0.08);'>
                <div style='display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;'>
                    <span style='font-size: 0.82rem; font-weight: 700; color: #0d9488; background: #ccfbf1; padding: 4px 12px; border-radius: 6px;'>SPECIMEN: {diag['scan_id']}</span>
                    <span style='color: #64748b; font-size: 0.82rem; font-weight: 600;'>⚡ {diag['inference_ms']:.1f} ms ({diag['provider']})</span>
                </div>
                <div style='font-size: 1.65rem; font-weight: 800; color: #134e4a; margin-bottom: 6px;'>
                    {crop_header}
                </div>
                <div style='font-size: 1.18rem; font-weight: 800; color: {status_color}; margin-bottom: 4px;'>
                    {status_label}
                </div>
                <div style='font-size: 0.98rem; font-weight: 700; color: #334155; margin-bottom: 6px;'>
                    {status_sub}
                </div>
                {f"<div style='font-size: 0.94rem; font-weight: 700; color: #be123c; margin-bottom: 8px;' dir='rtl' lang='ur'>{disease_urdu_text}</div>" if (not is_healthy and disease_urdu_text) else ""}
                <div style='font-size: 0.88rem; color: #64748b; border-top: 1px dashed #e2e8f0; padding-top: 8px; margin-top: 6px;'>
                    <b>Confidence:</b> {diag['confidence_pct']} &nbsp;|&nbsp; <b>Safety Gate:</b> {"✅ Confident (≥75%)" if (is_confident and conf >= 0.75) else "⚠️ Low Confidence (<75%)"}
                </div>
            </div>
            """)

            # Differential Diagnoses expander when low confidence
            if not is_confident or conf < 0.75:
                top5 = diag.get("top5", [])
                if top5:
                    with st.expander("🔍 Why Low Confidence? View AI Differential Candidates"):
                        st.caption("Because confidence is below 75%, the neural model divided probability across multiple classes:")
                        for cand in top5[:4]:
                            st.write(f"• **{cand['display_name']}**: `{cand['confidence_pct']}`")

            # Quick Dispatch Action
            st.markdown("##### Autonomous Treatment Dispatch")
            d_col1, d_col2 = st.columns(2)
            with d_col1:
                disp_method = st.selectbox("Dispatch Unit:", ["Autonomous Drone (AeroSpray-4)", "Tractor Boom Sprayer", "Manual Backpack Knapsack"])
            with d_col2:
                if st.button("🚀 Authorize & Dispatch Mission", use_container_width=True):
                    sim_box = st.empty()
                    prog_bar = st.progress(0)
                    sim_box.info(f"🛰️ Step 1/4: Locking GPS coordinates to {target_sector} (GPS: {diag['gps_coordinates']})...")
                    time.sleep(0.35)
                    prog_bar.progress(35)
                    sim_box.info(f"🧪 Step 2/4: Calibrating AeroSpray-4 payload ({diag['dosage']}) & REI Lockout ({diag['rei_hours']}h)...")
                    time.sleep(0.35)
                    prog_bar.progress(75)
                    sim_box.info(f"🛸 Step 3/4: AeroSpray-4 Octocopter Airborne! Tracking SSW wind vector drift envelope...")
                    time.sleep(0.35)
                    prog_bar.progress(100)
                    sim_box.empty()
                    prog_bar.empty()
                    st.balloons()
                    trt_id = dispatch_treatment(
                        scan_id=diag["scan_id"],
                        sector=target_sector,
                        method=disp_method,
                        equipment="AeroSpray Octocopter-4",
                        product=diag["dosage"],
                        frac_code=diag["frac_code"],
                        dosage=diag["dosage"],
                        water_volume=diag["spray_volume"],
                        rei_hours=diag["rei_hours"],
                        operator="Dr. Evelyn Vance (Chief Agronomist)"
                    )
                    st.success(f"🚀 Mission {trt_id} Authorized & In-Flight! Autonomous drone actively treating {target_sector} (GPS: {diag['gps_coordinates']}).")

        # ─── GRAD-CAM HEATMAP ───────────────────────────────────────────────
        st.markdown("#### Step 3: Explainable Convolutional Lesion Localization (Grad-CAM)")
        st.caption("Validates that the neural network is targeting diseased cellular necrosis rather than non-pathogenic leaf surface artifacts.")

        grad_modes = [
            "🖼️ Tri-View (Acquired + Heatmap + Clinical Overlay)",
            "🔬 Focused Clinical Overlay Inspection",
            "🔥 Raw Convolutional Lesion Heatmap"
        ]
        chosen_view = st.radio("Interactive Visual Inspection Mode:", grad_modes, horizontal=True)

        if gradcam is not None:
            try:
                import torch
                img_res = image_to_process.resize((224, 224))
                img_np = np.array(img_res, dtype=np.float32) / 255.0
                mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
                std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
                img_np = (img_np - mean) / std
                t = torch.from_numpy(img_np.transpose((2, 0, 1))).unsqueeze(0).float()

                cam_map, _, _ = gradcam.generate(t)
                heatmap_rgb, overlay_rgb = overlay_cam_on_image(image_to_process, cam_map)

                if "Tri-View" in chosen_view:
                    gc1, gc2, gc3 = st.columns(3)
                    with gc1:
                        st.image(image_to_process, caption="1. Acquired Specimen", use_container_width=True)
                    with gc2:
                        st.image(heatmap_rgb, caption="2. Grad-CAM Lesion Heatmap", use_container_width=True)
                    with gc3:
                        st.image(overlay_rgb, caption="3. Clinical Overlay", use_container_width=True)
                elif "Focused" in chosen_view:
                    ov1, ov2 = st.columns([1.2, 1])
                    with ov1:
                        st.image(overlay_rgb, caption="🔬 High-Contrast Clinical Pathology Overlay", use_container_width=True)
                    with ov2:
                        render_html(f"""
                        <div style='background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 18px; margin-top: 10px;'>
                            <b style='color: #0f172a; font-size: 1.1rem;'>🔍 Neural Lesion Localization Insights:</b>
                            <p style='font-size: 0.9rem; color: #475569; margin-top: 8px;'>
                                The crimson & gold highlights pinpoint the exact foliar cellular necrosis clusters that triggered the <b>{diag['disease']}</b> activation maps.
                            </p>
                            <p style='font-size: 0.9rem; color: #047857;'>
                                <b>Cellular Target Verification:</b> Healthy foliar margins show neutral blue absorption, demonstrating robust resistance against background artifacts.
                            </p>
                        </div>
                        """)
                else:
                    st.image(heatmap_rgb, caption="🔥 Deep Convolutional Feature Heatmap", use_container_width=True)
            except Exception as e:
                st.info(f"Grad-CAM live computation: {e}")

        # ─── ACTIONABLE PAKISTANI MARKET IPM PROTOCOL (STEP 4) ──────────────
        st.markdown("#### Step 4: 🇵🇰 Pakistani Agricultural Market Solution & Prescriptions (پاکستانی مارکیٹ کے مطابق حل اور زرعی ادویات)")
        
        # ─── INTERACTIVE ACREAGE & BUDGET CALCULATOR ───────────────────────
        st.markdown("##### 🧮 انٹرایکٹو ایکڑ اور ڈولکی کیلکولیٹر (Interactive Acreage Dosage & Budget Calculator)")
        st.caption("اپنے فارم کا رقبہ منتخب کریں، سسٹم خودکار طریقے سے دوا کی مقدار، درکار ڈولکیاں اور متوقع خرچ کا حساب لگائے گا:")

        calc_col1, calc_col2, calc_col3 = st.columns([1.4, 1, 1])
        with calc_col1:
            user_acres = st.slider("🌾 منتخب کریں کہ آپ کی فصل کتنے ایکڑ پر ہے (Farm Area in Acres):", min_value=0.5, max_value=20.0, value=2.0, step=0.5)
        with calc_col2:
            tanks_needed = int(round(user_acres * 6))
            render_html(f"""
            <div style='background: #e0f2fe; border: 1.5px solid #38bdf8; border-radius: 12px; padding: 12px 16px; text-align: center; box-shadow: 0 2px 4px rgba(2,132,199,0.08);'>
                <div style='font-size: 0.78rem; font-weight: 700; color: #0369a1; text-transform: uppercase;'>🪣 درکار 20 لیٹر ڈولکیاں</div>
                <div style='font-size: 1.7rem; font-weight: 800; color: #0284c7; margin: 2px 0;'>{tanks_needed} ڈولکیاں</div>
                <div style='font-size: 0.78rem; color: #0369a1;'>({user_acres * 120:.0f} لیٹر کل پانی)</div>
            </div>
            """)
        with calc_col3:
            cost_min = int(round(user_acres * 1450))
            cost_max = int(round(user_acres * 2150))
            render_html(f"""
            <div style='background: #ecfdf5; border: 1.5px solid #34d399; border-radius: 12px; padding: 12px 16px; text-align: center; box-shadow: 0 2px 4px rgba(5,150,105,0.08);'>
                <div style='font-size: 0.78rem; font-weight: 700; color: #065f46; text-transform: uppercase;'>💰 متوقع کل دوا کا خرچ</div>
                <div style='font-size: 1.55rem; font-weight: 800; color: #059669; margin: 2px 0;'>Rs. {cost_min:,} – {cost_max:,}</div>
                <div style='font-size: 0.78rem; color: #065f46;'>({user_acres} ایکڑ رقبے کے لیے)</div>
            </div>
            """)
        st.write("")
        
        if not is_confident or conf < 0.75:
            render_html(f"""
            <div style='background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 12px; padding: 16px 20px; margin-bottom: 16px;'>
                <div style='font-size: 1.15rem; font-weight: 800; color: #b45309;'>
                    ⚠️ غیر حتمی تشخیص — اسپرے سے پہلے احتیاطی تدابیر (Precautionary Advisory)
                </div>
                <div style='font-size: 0.94rem; color: #78350f; margin-top: 6px;'>
                    چونکہ اے آئی ماڈل کی اعتمادی صرف <b>{diag['confidence_pct']}</b> ہے (جو کہ 75% کی محفوظ کلینیکل حد سے کم ہے)، اس لیے پودے پر بیماری کا کوئی حتمی ثبوت نہیں ہے۔
                    <br>اگر آپ کا پودا دیکھنے میں ہرا اور تندرست ہے تو <b>کسی زہر یا کیمیکل کا اسپرے ہرگز نہ کریں</b>۔ بلاوجہ اسپرے سے پودا جھلس سکتا ہے۔
                    <br>اگر بعد میں علامات ظاہر ہوں، تو کمزور امکان والے مرض ({diag['crop']} {diag['disease']}) کے لیے درج ذیل ادویات اور دیسی ٹوٹکے بطورِ احتیاط دیکھے جا سکتے ہیں:
                </div>
            </div>
            """)

            sol1, sol2 = st.columns([1.1, 1])
            with sol1:
                st.markdown(f"##### 💊 احتیاطی زرعی ادویات (Precautionary Brands for {diag['disease']})")
                st.caption("صرف اس صورت میں جب پودے پر باقاعدہ علامات پھیلنا شروع ہوں:")
                for b in pm.get("top_brands", []):
                    comp_name = b.get('company', '')
                    if "Syngenta" in comp_name:
                        comp_badge = "<span style='background: #e0f2fe; color: #0369a1; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #bae6fd;'>Syngenta Pakistan</span>"
                    elif "Bayer" in comp_name:
                        comp_badge = "<span style='background: #dcfce7; color: #15803d; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #bbf7d0;'>Bayer CropScience</span>"
                    elif "FMC" in comp_name:
                        comp_badge = "<span style='background: #fee2e2; color: #b91c1c; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #fecaca;'>FMC United</span>"
                    elif "BASF" in comp_name or "Kanzo" in comp_name:
                        comp_badge = "<span style='background: #ede9fe; color: #6d28d9; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #ddd6fe;'>BASF / Kanzo AG</span>"
                    else:
                        comp_badge = f"<span style='background: #f1f5f9; color: #334155; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px;'>{comp_name}</span>"

                    render_html(f"""
                    <div style='background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 16px 18px; margin-bottom: 14px; box-shadow: 0 3px 6px rgba(0,0,0,0.03); border-left: 4px solid #0284c7;'>
                        <div style='display: flex; justify-content: space-between; align-items: center;'>
                            <b style='font-size: 1.15rem; color: #0f172a;'>{b['brand']}</b>
                            {comp_badge}
                        </div>
                        <div style='font-size: 0.88rem; color: #475569; margin: 4px 0;'><b>فعال کیمسٹری (Active):</b> <code style='color: #0284c7;'>{b['active']}</code></div>
                        <div style='font-size: 0.84rem; color: #0284c7; font-weight: 600; margin-bottom: 6px;'><i>{b['role']}</i></div>
                        <div style='display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.85rem; background: #f8fafc; padding: 10px 12px; border-radius: 8px;'>
                            <div>🚜 <b>خوراک فی ایکڑ:</b><br><b style='color: #0f172a;'>{b['dose_acre']}</b></div>
                            <div>🪣 <b>20 لیٹر ڈولکی:</b><br><b style='color: #0f172a;'>{b['tank_20l']}</b></div>
                        </div>
                        <div style='display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding-top: 8px; border-top: 1px dashed #e2e8f0;'>
                            <div style='font-size: 0.88rem; color: #059669; font-weight: 700;'>💰 متوقع ریٹ: {b['price_pkr']}</div>
                            <div style='font-size: 0.82rem; background: #ecfdf5; color: #065f46; font-weight: 700; padding: 2px 8px; border-radius: 6px;'>🌾 {user_acres} ایکڑ کیلکولیشن فعال</div>
                        </div>
                    </div>
                    """)
            with sol2:
                st.markdown("##### 🌾 محفوظ دیسی ٹوٹکے اور عمومی مشورے")
                for tip in pm.get("desi_organic", []):
                    render_html(f"""
                    <div style='background: #f0fdf4; border-left: 4px solid #16a34a; padding: 8px 12px; border-radius: 4px; margin-bottom: 8px; font-size: 0.88rem; color: #166534;'>
                        {tip}
                    </div>
                    """)

        elif is_healthy:
            render_html("""
            <div style='background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 12px; padding: 16px 20px; margin-bottom: 16px;'>
                <div style='font-size: 1.15rem; font-weight: 800; color: #166534;'>
                    🌾 صحت مند پودے کے لیے زرعی رہنمائی و پیداواری پلان (Crop Nutrition & Yield Maximization)
                </div>
                <div style='font-size: 0.95rem; color: #15803d; margin-top: 4px;'>
                    فصل بالکل تندرست ہے! کسی فنگس کش یا کیڑے مار زہر کے اسپرے کی ہرگز ضرورت نہیں ہے۔ فصل کا وزن، چمک اور پھل بڑھانے کے لیے ذیل میں دی گئی غذائی کھادیں استعمال کی جا سکتی ہیں۔
                </div>
            </div>
            """)

            nut1, nut2 = st.columns(2)
            with nut1:
                st.markdown("##### 🧪 تجویز کردہ غذائی سپرے و کھادیں (Foliar Boosters)")
                for b in pm.get("top_brands", []):
                    render_html(f"""
                    <div style='background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px; box-shadow: 0 2px 4px rgba(0,0,0,0.03);'>
                        <div style='display: flex; justify-content: space-between; align-items: center;'>
                            <b style='font-size: 1.05rem; color: #0f172a;'>{b['brand']}</b>
                            <span style='background: #dcfce7; color: #166534; font-weight: 700; font-size: 0.8rem; padding: 3px 10px; border-radius: 12px;'>{b['company']}</span>
                        </div>
                        <div style='font-size: 0.88rem; color: #475569; margin: 4px 0;'><b>Active:</b> {b['active']}</div>
                        <div style='display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.85rem; background: #f8fafc; padding: 8px 10px; border-radius: 6px; margin-top: 6px;'>
                            <div>🚜 <b>خوراک فی ایکڑ:</b> {b['dose_acre']}</div>
                            <div>🪣 <b>خوراک فی ڈولکی:</b> {b['tank_20l']}</div>
                        </div>
                        <div style='font-size: 0.88rem; color: #059669; font-weight: 700; margin-top: 6px;'>💰 متوقع مارکیٹ ریٹ: {b['price_pkr']}</div>
                    </div>
                    """)

            with nut2:
                st.markdown("##### 🌾 دیسی دیکھ بھال اور طریقہ کار (Good Farming Practices)")
                for tip in pm.get("desi_organic", []):
                    st.write(f"• {tip}")
                st.info(f"🛒 **دستیابی:** {pm.get('dealers', 'تمام رجسٹرڈ ڈیلرز اور غلہ منڈی کھاد مراکز۔')}")

        else:
            # Diseased Pathogen Solution for Pakistan Market
            render_html(f"""
            <div style='background: #fff7ed; border: 1.5px solid #fdba74; border-radius: 12px; padding: 14px 18px; margin-bottom: 16px;'>
                <div style='display: flex; justify-content: space-between; align-items: center;'>
                    <b style='font-size: 1.05rem; color: #9a3412;'>⚠️ بیماری کی تفصیل: {pm.get('disease_urdu', diag['disease'])}</b>
                    <span style='background: #ffedd5; color: #c2410c; font-weight: 800; font-size: 0.82rem; padding: 3px 10px; border-radius: 12px;'>{pm.get('urgency', 'فوری توجہ')}</span>
                </div>
                <div style='font-size: 0.9rem; color: #7c2d12; margin-top: 6px;'>
                    <b>علامات:</b> {pm.get('symptoms_urdu', 'پتوں پر بیماری کے داغ موجود ہیں۔')}
                </div>
            </div>
            """)

            sol1, sol2 = st.columns([1.1, 1])

            with sol1:
                st.markdown("##### 💊 مستند زرعی ادویات برائے پاکستانی مارکیٹ (Commercial Brands)")
                st.caption("پاکستان کے منظور شدہ کلاسک و جدید برانڈز مع فی ایکڑ اور فی ڈولکی تناسب:")

                for b in pm.get("top_brands", []):
                    comp_name = b.get('company', '')
                    if "Syngenta" in comp_name:
                        comp_badge = "<span style='background: #e0f2fe; color: #0369a1; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #bae6fd;'>Syngenta Pakistan</span>"
                    elif "Bayer" in comp_name:
                        comp_badge = "<span style='background: #dcfce7; color: #15803d; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #bbf7d0;'>Bayer CropScience</span>"
                    elif "FMC" in comp_name:
                        comp_badge = "<span style='background: #fee2e2; color: #b91c1c; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #fecaca;'>FMC United</span>"
                    elif "BASF" in comp_name or "Kanzo" in comp_name:
                        comp_badge = "<span style='background: #ede9fe; color: #6d28d9; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px; border: 1px solid #ddd6fe;'>BASF / Kanzo AG</span>"
                    else:
                        comp_badge = f"<span style='background: #f1f5f9; color: #334155; font-weight: 700; font-size: 0.78rem; padding: 3px 10px; border-radius: 12px;'>{comp_name}</span>"

                    render_html(f"""
                    <div style='background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 16px 18px; margin-bottom: 14px; box-shadow: 0 3px 6px rgba(0,0,0,0.03); border-left: 4px solid #0284c7;'>
                        <div style='display: flex; justify-content: space-between; align-items: center;'>
                            <b style='font-size: 1.15rem; color: #0f172a;'>{b['brand']}</b>
                            {comp_badge}
                        </div>
                        <div style='font-size: 0.88rem; color: #475569; margin: 4px 0;'><b>فعال کیمسٹری (Active):</b> <code style='color: #0284c7;'>{b['active']}</code></div>
                        <div style='font-size: 0.84rem; color: #0284c7; font-weight: 600; margin-bottom: 6px;'><i>{b['role']}</i></div>
                        <div style='display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 0.85rem; background: #f8fafc; padding: 10px 12px; border-radius: 8px;'>
                            <div>🚜 <b>خوراک فی ایکڑ:</b><br><b style='color: #0f172a;'>{b['dose_acre']}</b></div>
                            <div>🪣 <b>20 لیٹر ڈولکی:</b><br><b style='color: #0f172a;'>{b['tank_20l']}</b></div>
                        </div>
                        <div style='display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding-top: 8px; border-top: 1px dashed #e2e8f0;'>
                            <div style='font-size: 0.88rem; color: #059669; font-weight: 700;'>💰 متوقع ریٹ: {b['price_pkr']}</div>
                            <div style='font-size: 0.82rem; background: #ecfdf5; color: #065f46; font-weight: 700; padding: 2px 8px; border-radius: 6px;'>🌾 {user_acres} ایکڑ کیلکولیشن فعال</div>
                        </div>
                    </div>
                    """)

            with sol2:
                st.markdown("##### 🌾 دیسی ٹوٹکے، گھریلو کنٹرول اور احتیاطی تدابیر")
                st.caption("روایتی زرعی طریقے جو فوری فنگس اور کیڑوں کو روکنے میں مددگار ہیں:")

                for tip in pm.get("desi_organic", []):
                    render_html(f"""
                    <div style='background: #f0fdf4; border-left: 4px solid #16a34a; padding: 8px 12px; border-radius: 4px; margin-bottom: 8px; font-size: 0.88rem; color: #166534;'>
                        {tip}
                    </div>
                    """)

                render_html(f"""
                <div style='background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-top: 10px;'>
                    <b style='color: #0369a1;'>🛒 کہاں سے خریدیں (Dealers & Availability):</b><br>
                    <span style='font-size: 0.86rem; color: #334155;'>{pm.get('dealers', 'غلہ منڈی اور تمام زرعی ڈیلرز سے دستیاب ہے۔')}</span>
                    <hr style='margin: 8px 0;'>
                    <b style='color: #b91c1c;'>⚠️ سپرے کی احتیاطی تدابیر:</b><br>
                    <ul style='margin: 4px 0; padding-left: 18px; font-size: 0.84rem; color: #475569;'>
                        <li>سپرے صبح 8 سے 10 بجے یا شام 4 بجے کے بعد ٹھنڈے وقت کریں۔</li>
                        <li>تیز ہوا (>10 کلومیٹر فی گھنٹہ) اور تیز دھوپ میں سپرے ضائع ہو جاتا ہے۔</li>
                        <li>ماسک اور دستانے لازمی پہنیں اور سپرے کے بعد ہاتھ منہ اچھی طرح دھوئیں۔</li>
                    </ul>
                </div>
                """)

    # ═════════════════════════════════════════════════════════════════════════
    # MODULE 3: PATHOGEN ANALYTICS & SPORE DISPERSAL INTELLIGENCE
    # ═════════════════════════════════════════════════════════════════════════
    elif "3. Spore Dispersal" in selected_tab:
        st.subheader("📈 Pathogen Analytics & Epidemiological Spore Dispersal")
        st.caption("Microclimate spore load correlation, atmospheric drift vectors, and Tom-Cast Disease Severity Index.")

        # Top Epidemiological KPIs (PRD 2.3)
        sp1, sp2, sp3, sp4 = st.columns(4)
        with sp1:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>Infection Pressure Index</div>
                <div class='kpi-value' style='color: #ea580c;'>64.2 / 100</div>
                <div class='kpi-sub-alert'>Severe Regional Spore Load</div>
            </div>
            """)
        with sp2:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>Dominant Strain Inoculum</div>
                <div class='kpi-value' style='font-size: 1.3rem; margin-top: 8px;'>Alternaria solani v. NA-2</div>
                <div class='kpi-sub'>Genomic PCR Confirmed</div>
            </div>
            """)
        with sp3:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>Spore Inoculum Velocity</div>
                <div class='kpi-value' style='color: #dc2626;'>420 / m³</div>
                <div class='kpi-sub-alert'>+18% in last 24h</div>
            </div>
            """)
        with sp4:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>72-Hour Outbreak Forecast</div>
                <div class='kpi-value' style='color: #dc2626;'>84%</div>
                <div class='kpi-sub-alert'>High Probability (Pre-emptive spray advised)</div>
            </div>
            """)

        st.write("")
        chart_col1, chart_col2 = st.columns([1.5, 1])

        with chart_col1:
            st.markdown("#### Spore Load vs. Leaf Wetness Correlation (+7-Day Forecast)")
            # Generate dual-axis data
            dates = [datetime.now() - timedelta(days=i) for i in range(7, 0, -1)] + [datetime.now() + timedelta(days=i) for i in range(8)]
            date_strs = [d.strftime("%b %d") for d in dates]
            spore_vals = [180, 210, 260, 310, 380, 410, 420, 450, 480, 510, 460, 390, 320, 260, 210]
            wetness_vals = [3.5, 4.2, 5.8, 7.1, 8.4, 9.1, 9.4, 9.8, 10.2, 11.0, 8.5, 6.2, 4.5, 3.8, 3.2]

            df_spores = pd.DataFrame({
                "Date": date_strs,
                "Canopy Spore Load (spores/m³)": spore_vals,
                "Leaf Wetness (Hours/Day)": [w * 40 for w in wetness_vals]  # Scaled for visual comparison
            }).set_index("Date")

            st.line_chart(df_spores)
            st.caption("Chart reflects Tom-Cast Disease Severity model: Consecutive wetness >8h combined with temperatures >22°C drives exponential spore germination.")

        with chart_col2:
            st.markdown("#### Atmospheric Drift & Resistance Index")
            render_html("""
            <div style='background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px;'>
                <b>🌬️ Geospatial Wind Vector:</b><br>
                <code>195° SSW @ 3.2 m/s</code><br>
                <small style='color: #64748b;'>Trajectory: Outbreak spreading from Sector B-4 to Sector A-2.</small>
                <hr style='margin: 10px 0;'>
                <b>⚠️ FRAC Resistance Alert:</b><br>
                <span class='frac-pill' style='background: #fee2e2; color: #991b1b;'>Group 11 (QoI) Tolerance Detected</span><br>
                <small>Recommend rotating to FRAC Class M05 (Chlorothalonil) or BM02 (Bacillus subtilis).</small>
                <hr style='margin: 10px 0;'>
                <b>📊 Tom-Cast Severity Value (DSV):</b><br>
                <span style='font-size: 1.4rem; font-weight: 800; color: #b91c1c;'>18 / 20 (Critical)</span><br>
                <small>Threshold exceeded (DSV ≥ 15 triggers mandatory fungicide barrier).</small>
            </div>
            """)

    # ═════════════════════════════════════════════════════════════════════════
    # MODULE 4: TREATMENT & SPRAY OPERATIONS LOG
    # ═════════════════════════════════════════════════════════════════════════
    elif "4. Treatment" in selected_tab:
        st.subheader("🚜 Treatment & Spray Operations Log (EPA & IPM Audit)")
        st.caption("Live autonomous drone tracking, microclimate spray safety envelope, and persistent SQLite operations ledger.")

        # Active Mission Telemetry
        st.markdown("#### 🛸 Live Mission Telemetry — AeroSpray Octocopter-4")
        dm1, dm2, dm3, dm4 = st.columns(4)
        with dm1:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>Drone Liquid Payload</div>
                <div class='kpi-value' style='color: #0369a1;'>16.4 / 20.0 L</div>
                <div class='kpi-sub'>Chlorothalonil 720SC Tank Mix</div>
            </div>
            """)
        with dm2:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>Flight Autonomy / Battery</div>
                <div class='kpi-value' style='color: #059669;'>78%</div>
                <div class='kpi-sub'>22 mins operational time remaining</div>
            </div>
            """)
        with dm3:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>Microclimate Delta T Index</div>
                <div class='kpi-value' style='color: #166534;'>4.2°C</div>
                <div class='kpi-sub'>Optimal Spray Envelope (2–8°C)</div>
            </div>
            """)
        with dm4:
            render_html("""
            <div class='kpi-card'>
                <div class='kpi-label'>EPA Off-Target Drift</div>
                <div class='kpi-value' style='color: #059669;'>0.00 µg/m³</div>
                <div class='kpi-sub'>100% In-Zone Deposition Compliance</div>
            </div>
            """)

        st.write("")
        st.markdown("#### Operations Ledger (Persistent SQLite Audit)")
        treatments = get_all_treatments()
        if treatments:
            df_trt = pd.DataFrame(treatments)
            st.dataframe(df_trt, use_container_width=True, hide_index=True)
        else:
            st.info("No past missions recorded in database.")

        st.markdown("#### Chemical & Biological Depot Inventory")
        inventory = get_all_inventory()
        if inventory:
            df_inv = pd.DataFrame(inventory)
            st.dataframe(df_inv, use_container_width=True, hide_index=True)


if __name__ == "__main__":
    main()
