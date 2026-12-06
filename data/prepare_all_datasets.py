"""
Downloads & prepares all datasets for AgriVision AI (Option 1 + Option 2):
- Tier 1: PlantVillage (38 classes, 54,305 images)
- Tier 2: PlantDoc (28 field classes mapped to PlantVillage, 2,569 images)
- Tier 3: South Asian Crops (BCDD Rice + Wheat + Corn/Potato/Tomato field bridge)
- Tier 4: Cotton Leaf Disease (5 classes, 1,373 images)
Total: 51 classes across 17 crops (~67K images).
"""
import os
os.environ["HF_HUB_DISABLE_XET"] = "1"
import io
import shutil
from pathlib import Path
import pandas as pd
from PIL import Image
from huggingface_hub import hf_hub_download

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
PV_DIR = DATA_DIR / "plantvillage"
PD_DIR = DATA_DIR / "plantdoc"
PAK_DIR = DATA_DIR / "pak_crops"
BCDD_DIR = DATA_DIR / "bcdd_raw" / "Bangladeshi_Crops_Disease_Dataset"
SAMPLE_OUT = PROJECT_ROOT / "frontend" / "public" / "sample_leaves"

PV_LABELS = {
    0: "Apple___Apple_scab",
    1: "Apple___Black_rot",
    2: "Apple___Cedar_apple_rust",
    3: "Apple___healthy",
    4: "Blueberry___healthy",
    5: "Cherry_(including_sour)___Powdery_mildew",
    6: "Cherry_(including_sour)___healthy",
    7: "Corn_(maize)___Cercospora_leaf_spot_Gray_leaf_spot",
    8: "Corn_(maize)___Common_rust_",
    9: "Corn_(maize)___Northern_Leaf_Blight",
    10: "Corn_(maize)___healthy",
    11: "Grape___Black_rot",
    12: "Grape___Esca_(Black_Measles)",
    13: "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    14: "Grape___healthy",
    15: "Orange___Haunglongbing_(Citrus_greening)",
    16: "Peach___Bacterial_spot",
    17: "Peach___healthy",
    18: "Pepper,_bell___Bacterial_spot",
    19: "Pepper,_bell___healthy",
    20: "Potato___Early_blight",
    21: "Potato___Late_blight",
    22: "Potato___healthy",
    23: "Raspberry___healthy",
    24: "Soybean___healthy",
    25: "Squash___Powdery_mildew",
    26: "Strawberry___Leaf_scorch",
    27: "Strawberry___healthy",
    28: "Tomato___Bacterial_spot",
    29: "Tomato___Early_blight",
    30: "Tomato___Late_blight",
    31: "Tomato___Leaf_Mold",
    32: "Tomato___Septoria_leaf_spot",
    33: "Tomato___Spider_mites Two-spotted_spider_mite",
    34: "Tomato___Target_Spot",
    35: "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    36: "Tomato___Tomato_mosaic_virus",
    37: "Tomato___healthy",
}

PD_LABELS = {
    0: "Apple___Apple_scab",
    1: "Apple___healthy",
    2: "Apple___Cedar_apple_rust",
    3: "Pepper,_bell___healthy",
    4: "Pepper,_bell___Bacterial_spot",
    5: "Blueberry___healthy",
    6: "Cherry_(including_sour)___healthy",
    7: "Corn_(maize)___Cercospora_leaf_spot_Gray_leaf_spot",
    8: "Corn_(maize)___Northern_Leaf_Blight",
    9: "Corn_(maize)___Common_rust_",
    10: "Peach___healthy",
    11: "Potato___Early_blight",
    12: "Potato___Late_blight",
    13: "Raspberry___healthy",
    14: "Soybean___healthy",
    15: "Squash___Powdery_mildew",
    16: "Strawberry___healthy",
    17: "Tomato___Early_blight",
    18: "Tomato___Septoria_leaf_spot",
    19: "Tomato___healthy",
    20: "Tomato___Bacterial_spot",
    21: "Tomato___Late_blight",
    22: "Tomato___Tomato_mosaic_virus",
    23: "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    24: "Tomato___Leaf_Mold",
    25: "Tomato___Spider_mites Two-spotted_spider_mite",
    26: "Grape___healthy",
    27: "Grape___Black_rot",
}

BCDD_MAP = {
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot": ("plantdoc", "Corn_(maize)___Cercospora_leaf_spot_Gray_leaf_spot"),
    "Corn_(maize)___Common_rust_": ("plantdoc", "Corn_(maize)___Common_rust_"),
    "Corn_(maize)___Northern_Leaf_Blight": ("plantdoc", "Corn_(maize)___Northern_Leaf_Blight"),
    "Corn_(maize)___healthy": ("plantdoc", "Corn_(maize)___healthy"),
    "Potato___Early_blight": ("plantdoc", "Potato___Early_blight"),
    "Potato___Late_blight": ("plantdoc", "Potato___Late_blight"),
    "Potato___healthy": ("plantdoc", "Potato___healthy"),
    "Tomato___Bacterial_spot": ("plantdoc", "Tomato___Bacterial_spot"),
    "Tomato___Early_blight": ("plantdoc", "Tomato___Early_blight"),
    "Tomato___Late_blight": ("plantdoc", "Tomato___Late_blight"),
    "Tomato___healthy": ("plantdoc", "Tomato___healthy"),
    "Rice_bacterial_leaf_blight": ("pak_crops", "Rice___Bacterial_leaf_blight"),
    "Rice_brown_spot": ("pak_crops", "Rice___Brown_spot"),
    "Rice_healthy": ("pak_crops", "Rice___healthy"),
    "Rice_leaf_blast": ("pak_crops", "Rice___Leaf_blast"),
    "Wheat Brown rust": ("pak_crops", "Wheat___Brown_rust"),
    "Wheat Healthy": ("pak_crops", "Wheat___healthy"),
    "Wheat Loose Smut": ("pak_crops", "Wheat___Loose_smut"),
    "Wheat Yellow rust": ("pak_crops", "Wheat___Yellow_rust"),
}


def save_parquet_images(repo_id: str, files: list, label_map: dict, out_dir: Path, prefix: str):
    out_dir.mkdir(parents=True, exist_ok=True)
    saved = 0
    for rel_file in files:
        print(f"Downloading {repo_id}/{rel_file}...")
        pq_path = hf_hub_download(repo_id, rel_file, repo_type="dataset")
        df = pd.read_parquet(pq_path)
        tag = Path(rel_file).stem.replace("-", "_")
        for idx, row in df.iterrows():
            cls_name = label_map.get(int(row["label"]))
            if not cls_name:
                continue
            cls_dir = out_dir / cls_name
            cls_dir.mkdir(parents=True, exist_ok=True)
            img_obj = row["image"]
            raw_bytes = img_obj["bytes"] if isinstance(img_obj, dict) else img_obj
            out_file = cls_dir / f"{prefix}_{tag}_{idx:06d}.jpg"
            if not out_file.exists():
                try:
                    # Normalize all images to valid RGB JPEG
                    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
                    img.save(out_file, format="JPEG", quality=92)
                    saved += 1
                except Exception:
                    pass
    print(f"Saved {saved} new images into {out_dir}")


def organize_bcdd():
    if not BCDD_DIR.exists():
        print("BCDD directory missing!")
        return
    copied = 0
    for split in ["train", "val", "test"]:
        sdir = BCDD_DIR / split
        if not sdir.exists():
            continue
        for src_cls_dir in sdir.iterdir():
            if not src_cls_dir.is_dir():
                continue
            mapping = BCDD_MAP.get(src_cls_dir.name)
            if not mapping:
                continue
            target_bucket, target_cls = mapping
            dest_dir = (PD_DIR if target_bucket == "plantdoc" else PAK_DIR) / target_cls
            dest_dir.mkdir(parents=True, exist_ok=True)
            for img_f in src_cls_dir.iterdir():
                if img_f.is_file():
                    dst = dest_dir / f"bcdd_{split}_{img_f.name}"
                    if not dst.exists():
                        shutil.copy2(img_f, dst)
                        copied += 1
    print(f"Organized {copied} BCDD images into plantdoc & pak_crops")


def copy_pak_calibration_samples():
    SAMPLE_OUT.mkdir(parents=True, exist_ok=True)
    picks = [
        ("Wheat___Yellow_rust", "Wheat___Yellow_rust_real.jpg"),
        ("Rice___Leaf_blast", "Rice___Leaf_blast_real.jpg"),
        ("Cotton___Bacterial_blight", "Cotton___Bacterial_blight_real.jpg"),
    ]
    for cls_name, out_name in picks:
        cls_dir = PAK_DIR / cls_name
        if cls_dir.exists():
            imgs = sorted(cls_dir.glob("*.*"))
            if imgs:
                shutil.copy2(imgs[0], SAMPLE_OUT / out_name)
                print(f"Copied sample: {out_name}")


if __name__ == "__main__":
    pv_existing = len(list(PV_DIR.glob("*/*.*"))) if PV_DIR.exists() else 0
    if pv_existing < 40000:
        save_parquet_images(
            "BrandonFors/Plant-Diseases-PlantVillage-Dataset",
            [
                "data/train-00000-of-00002.parquet",
                "data/train-00001-of-00002.parquet",
                "data/test-00000-of-00001.parquet",
            ],
            PV_LABELS,
            PV_DIR,
            "pv",
        )
    else:
        print(f"PlantVillage already populated ({pv_existing} images)")

    pd_existing = len(list(PD_DIR.glob("*/*.*"))) if PD_DIR.exists() else 0
    if pd_existing < 2000:
        save_parquet_images(
            "Project-AgML/plant_doc_classification",
            [
                "data/train-00000-of-00002.parquet",
                "data/train-00001-of-00002.parquet",
            ],
            PD_LABELS,
            PD_DIR,
            "pd",
        )
    else:
        print(f"PlantDoc already populated ({pd_existing} images)")

    organize_bcdd()
    copy_pak_calibration_samples()
    print("ALL DATASETS READY!")
