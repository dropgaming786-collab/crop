"""
AgroLens Edge - Configuration
All hyperparameters, paths, and class definitions in one place.
"""
import os
from pathlib import Path

# ─── Project Paths ──────────────────────────────────────────────
PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
MODELS_DIR = PROJECT_ROOT / "models"
RESULTS_DIR = PROJECT_ROOT / "results"
GRADCAM_DIR = RESULTS_DIR / "gradcam_samples"
APP_DIR = PROJECT_ROOT / "app"

# Dataset paths
PLANTVILLAGE_DIR = DATA_DIR / "plantvillage"
PLANTDOC_DIR = DATA_DIR / "plantdoc"
PAK_CROPS_DIR = DATA_DIR / "pak_crops"
FIELDPLANT_DIR = DATA_DIR / "fieldplant"

# Model artifacts
BEST_MODEL_PATH = MODELS_DIR / "mobilenetv3_best.pth"
ONNX_FP32_PATH = MODELS_DIR / "mobilenetv3_fp32.onnx"
ONNX_INT8_PATH = MODELS_DIR / "mobilenetv3_int8.onnx"
CLASS_NAMES_PATH = MODELS_DIR / "class_names.json"
METRICS_PATH = RESULTS_DIR / "metrics_report.json"

# ─── Model & Training Hyperparameters ───────────────────────────
NUM_CLASSES = 51
IMAGE_SIZE = 224
BATCH_SIZE = 64          # Fits in RX 580 4GB VRAM for MobileNetV3-Small
NUM_WORKERS = 4          # Balanced for Windows DirectML DataLoader
PIN_MEMORY = True

# Training
EPOCHS = 20
BACKBONE_LR = 3e-5       # Lower LR for pretrained backbone
CLASSIFIER_LR = 3e-4     # Higher LR for new classifier head
WEIGHT_DECAY = 1e-4
FREEZE_EPOCHS = 3        # Freeze backbone for first N epochs
EARLY_STOP_PATIENCE = 5

# Confidence gate
CONFIDENCE_THRESHOLD = 0.75   # Below this → "Uncertain — Verify"

# ─── ImageNet Normalization ─────────────────────────────────────
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]

# ─── 38 Class Names (PlantVillage) ─────────────────────────────
CLASS_NAMES = [
    "Apple___Apple_scab",
    "Apple___Black_rot",
    "Apple___Cedar_apple_rust",
    "Apple___healthy",
    "Blueberry___healthy",
    "Cherry_(including_sour)___Powdery_mildew",
    "Cherry_(including_sour)___healthy",
    "Corn_(maize)___Cercospora_leaf_spot_Gray_leaf_spot",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___Esca_(Black_Measles)",
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    "Grape___healthy",
    "Orange___Haunglongbing_(Citrus_greening)",
    "Peach___Bacterial_spot",
    "Peach___healthy",
    "Pepper,_bell___Bacterial_spot",
    "Pepper,_bell___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Raspberry___healthy",
    "Soybean___healthy",
    "Squash___Powdery_mildew",
    "Strawberry___Leaf_scorch",
    "Strawberry___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy",
    # Pakistani Major Staple & Cash Crops (Cotton, Rice, Wheat)
    "Cotton___Alternaria_leaf_spot",
    "Cotton___Bacterial_blight",
    "Cotton___Fusarium_wilt",
    "Cotton___Verticillium_wilt",
    "Cotton___healthy",
    "Rice___Bacterial_leaf_blight",
    "Rice___Brown_spot",
    "Rice___Leaf_blast",
    "Rice___healthy",
    "Wheat___Brown_rust",
    "Wheat___Loose_smut",
    "Wheat___Yellow_rust",
    "Wheat___healthy",
]

# Human-readable display names
DISPLAY_NAMES = {name: name.replace("___", " — ").replace("_", " ") for name in CLASS_NAMES}

# Crop groupings
CROPS = sorted(set(name.split("___")[0] for name in CLASS_NAMES))

# ─── Device Selection ──────────────────────────────────────────
def get_device():
    """Get the best available device: DirectML GPU > CPU."""
    import torch
    try:
        import torch_directml
        device = torch_directml.device()
        print(f"✅ Using AMD GPU via DirectML: {device}")
        return device
    except ImportError:
        print("⚠️  torch-directml not found, falling back to CPU")
        return torch.device("cpu")
