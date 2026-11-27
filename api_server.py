"""
AgriVision AI — Edge Diagnostics REST API (Starlette + Uvicorn)
Exposes real ONNX DirectML/CPU leaf disease inference, Grad-CAM lesion localization,
vision deblurring/RoI extraction, Pakistani market prescriptions, and SQLite persistence.
"""
import base64
import io
import os
import sys
from pathlib import Path
from typing import Optional

import numpy as np
import torch
from PIL import Image
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
from starlette.routing import Mount, Route
from starlette.staticfiles import StaticFiles

PROJECT_ROOT = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.agrivision_engine import AgriVisionEngine
from src.config import BEST_MODEL_PATH, CONFIDENCE_THRESHOLD, DATA_DIR
from src.database import get_all_scans, init_database
from src.gradcam import GradCAM, overlay_cam_on_image
from src.model import load_checkpoint

# ─── Initialize AI Engine & Grad-CAM once at startup ──────────────────────────
init_database()
engine = AgriVisionEngine()

gradcam_model: Optional[GradCAM] = None
if BEST_MODEL_PATH.exists():
    try:
        _torch_model = load_checkpoint(BEST_MODEL_PATH)
        gradcam_model = GradCAM(_torch_model)
        print(f"[API] Grad-CAM loaded from {BEST_MODEL_PATH.name}")
    except Exception as exc:
        print(f"[API] Grad-CAM warning: {exc}")

SAMPLE_LABELS = {
    "Tomato___Early_blight_real.jpg": {
        "title": "Tomato — Early Blight",
        "subtitle": "Infected Specimen",
        "crop": "Tomato",
        "status": "infected",
    },
    "Potato___Early_blight_real.jpg": {
        "title": "Potato — Early Blight",
        "subtitle": "Infected Specimen",
        "crop": "Potato",
        "status": "infected",
    },
    "Apple___Black_rot_real.jpg": {
        "title": "Apple — Black Rot",
        "subtitle": "Infected Specimen",
        "crop": "Apple",
        "status": "infected",
    },
    "Corn___Common_rust_real.jpg": {
        "title": "Corn — Common Rust",
        "subtitle": "Infected Specimen",
        "crop": "Corn",
        "status": "infected",
    },
    "Grape___Black_rot_real.jpg": {
        "title": "Grape — Black Rot",
        "subtitle": "Infected Specimen",
        "crop": "Grape",
        "status": "infected",
    },
    "Tomato___healthy_real.jpg": {
        "title": "Tomato — Healthy Leaf",
        "subtitle": "Clean & Good Specimen",
        "crop": "Tomato",
        "status": "healthy",
    },
    "Apple___healthy_real.jpg": {
        "title": "Apple — Healthy Leaf",
        "subtitle": "Clean & Good Specimen",
        "crop": "Apple",
        "status": "healthy",
    },
}


def pil_to_data_url(img: Image.Image, fmt: str = "JPEG", quality: int = 90) -> str:
    buf = io.BytesIO()
    if fmt.upper() == "JPEG" and img.mode != "RGB":
        img = img.convert("RGB")
    save_kwargs = {"quality": quality} if fmt.upper() == "JPEG" else {}
    img.save(buf, format=fmt, **save_kwargs)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    mime = "image/jpeg" if fmt.upper() == "JPEG" else "image/png"
    return f"data:{mime};base64,{b64}"


def np_rgb_to_data_url(arr: np.ndarray) -> str:
    pil_img = Image.fromarray(arr.astype(np.uint8))
    return pil_to_data_url(pil_img, fmt="JPEG", quality=90)


async def health(request):
    return JSONResponse({
        "status": "ok",
        "provider": engine.scanner.provider,
        "model_path": engine.scanner.model_path.name,
        "gradcam_ready": gradcam_model is not None,
        "confidence_threshold": CONFIDENCE_THRESHOLD,
    })


async def list_samples(request):
    sample_dir = DATA_DIR / "sample_leaves"
    items = []
    if sample_dir.exists():
        for filename, meta in SAMPLE_LABELS.items():
            if (sample_dir / filename).exists():
                items.append({
                    "filename": filename,
                    "url": f"/sample_leaves/{filename}",
                    **meta,
                })
    return JSONResponse({"samples": items})


async def list_scans(request):
    scans = get_all_scans()
    return JSONResponse({"scans": scans})


async def diagnose(request):
    image_pil: Optional[Image.Image] = None
    sector: Optional[str] = None
    sample_name: Optional[str] = None
    filename: str = "uploaded_specimen.jpg"

    content_type = request.headers.get("content-type", "")

    if "application/json" in content_type:
        payload = await request.json()
        sector = payload.get("sector")
        sample_name = payload.get("sample_name")
        img_b64 = payload.get("image_base64")
        filename = payload.get("filename") or filename
        if img_b64:
            if "," in img_b64:
                img_b64 = img_b64.split(",", 1)[1]
            raw_bytes = base64.b64decode(img_b64)
            image_pil = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    else:
        form = await request.form()
        sector = form.get("sector")
        sample_name = form.get("sample_name")
        upload = form.get("file")
        if upload is not None and hasattr(upload, "read"):
            filename = getattr(upload, "filename", filename) or filename
            raw_bytes = await upload.read()
            image_pil = Image.open(io.BytesIO(raw_bytes)).convert("RGB")

    if image_pil is None and sample_name:
        safe_name = os.path.basename(str(sample_name))
        sample_path = DATA_DIR / "sample_leaves" / safe_name
        if not sample_path.exists():
            return JSONResponse({"error": f"Sample not found: {safe_name}"}, status_code=404)
        filename = safe_name
        image_pil = Image.open(sample_path).convert("RGB")

    if image_pil is None:
        return JSONResponse({"error": "No image file, base64 image, or sample_name provided."}, status_code=400)

    # Run real ONNX diagnostic + sector resolution + Pakistani market lookup + DB save
    diag = engine.process_inspection(image_pil, sector=sector, log_to_database=True)

    # Generate real Grad-CAM heatmap & clinical overlay
    heatmap_b64 = None
    overlay_b64 = None
    if gradcam_model is not None:
        try:
            img_res = image_pil.resize((224, 224))
            img_np = np.array(img_res, dtype=np.float32) / 255.0
            mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
            std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
            img_np = (img_np - mean) / std
            tensor = torch.from_numpy(img_np.transpose((2, 0, 1))).unsqueeze(0).float()

            cam_map, _, _ = gradcam_model.generate(tensor)
            heatmap_rgb, overlay_rgb = overlay_cam_on_image(image_pil, cam_map)
            heatmap_b64 = np_rgb_to_data_url(heatmap_rgb)
            overlay_b64 = np_rgb_to_data_url(overlay_rgb)
        except Exception as exc:
            print(f"[API] Grad-CAM runtime notice: {exc}")

    # Clean vision_metrics for JSON & extract RoI preview if multi-leaf
    raw_vm = diag.get("vision_metrics") or {}
    roi_b64 = None
    if raw_vm.get("leaf_count", 1) > 1 and raw_vm.get("display_roi") is not None:
        roi_obj = raw_vm["display_roi"]
        if isinstance(roi_obj, Image.Image):
            roi_b64 = pil_to_data_url(roi_obj, fmt="JPEG", quality=90)
        elif isinstance(roi_obj, np.ndarray):
            roi_b64 = np_rgb_to_data_url(roi_obj)

    clean_vm = {
        "initial_sharpness": round(float(raw_vm.get("initial_sharpness", 0.0)), 1),
        "final_sharpness": round(float(raw_vm.get("final_sharpness", 0.0)), 1),
        "was_deblurred": bool(raw_vm.get("was_deblurred", False)),
        "leaf_count": int(raw_vm.get("leaf_count", 1)),
        "roi_image": roi_b64,
    }

    response_data = {
        "scan_id": diag["scan_id"],
        "filename": filename,
        "crop": diag["crop"],
        "disease": diag["disease"],
        "display_name": diag["display_name"],
        "scientific_name": diag["scientific_name"],
        "confidence": float(diag["confidence"]),
        "confidence_pct": diag["confidence_pct"],
        "inference_ms": round(float(diag["inference_ms"]), 1),
        "provider": diag["provider"],
        "severity_stage": diag["severity_stage"],
        "compromised_pct": float(diag["compromised_pct"]),
        "co_infection_risk": diag["co_infection_risk"],
        "frac_code": diag["frac_code"],
        "dosage": diag["dosage"],
        "spray_volume": diag["spray_volume"],
        "rei_hours": int(diag["rei_hours"]),
        "is_healthy": bool(diag["is_healthy"]),
        "is_confident": bool(diag["is_confident"]),
        "status_message": diag["status_message"],
        "top5": diag["top5"],
        "sector": diag["sector"],
        "detected_sector": diag["detected_sector"],
        "gps_coordinates": diag["gps_coordinates"],
        "zone_description": diag["zone_description"],
        "vision_metrics": clean_vm,
        "pakistan_market": diag["pakistan_market"],
        "acquired_image": pil_to_data_url(image_pil, fmt="JPEG", quality=90),
        "gradcam_heatmap": heatmap_b64,
        "gradcam_overlay": overlay_b64,
    }

    return JSONResponse(response_data)


routes = [
    Route("/api/health", health, methods=["GET"]),
    Route("/api/samples", list_samples, methods=["GET"]),
    Route("/api/scans", list_scans, methods=["GET"]),
    Route("/api/diagnose", diagnose, methods=["POST"]),
]

FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"
if FRONTEND_DIST_DIR.exists():
    routes.append(Mount("/", app=StaticFiles(directory=str(FRONTEND_DIST_DIR), html=True), name="frontend"))

middleware = [
    Middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
    )
]

app = Starlette(debug=False, routes=routes, middleware=middleware)

if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", 8000))
    host = os.environ.get("HOST", "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1")
    uvicorn.run(app, host=host, port=port, log_level="info")
