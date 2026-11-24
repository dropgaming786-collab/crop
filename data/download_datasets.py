"""
AgroLens Edge - Dataset Downloader & Preparation Pipeline
Automates public fetching of Tier 1 (PlantVillage) and Tier 2 (PlantDoc),
and validates Tier 3 (FieldPlant) cross-domain validation benchmark.
"""
import sys
import os
import shutil
import zipfile
import urllib.request
import subprocess
from pathlib import Path

# Add project root to sys.path
PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.config import (
    DATA_DIR,
    PLANTVILLAGE_DIR,
    PLANTDOC_DIR,
    FIELDPLANT_DIR,
    CLASS_NAMES
)

PV_GITHUB_REPO = "https://github.com/spMohanty/PlantVillage-Dataset.git"
PV_ZIP_URL = "https://github.com/spMohanty/PlantVillage-Dataset/archive/refs/heads/master.zip"

PD_GITHUB_REPO = "https://github.com/pratikkayal/PlantDoc-Dataset.git"
PD_ZIP_URL = "https://github.com/pratikkayal/PlantDoc-Dataset/archive/refs/heads/master.zip"


def download_plantvillage(target_dir: Path = PLANTVILLAGE_DIR) -> bool:
    """
    Downloads Tier 1 PlantVillage dataset (~54K images, 38 classes).
    Extracts only the color images.
    """
    target_dir.mkdir(parents=True, exist_ok=True)
    existing_images = list(target_dir.glob("*/*.*"))
    if len(existing_images) > 1000:
        print(f"✅ PlantVillage already populated ({len(existing_images)} images found in {target_dir})")
        return True

    print("\n" + "=" * 60)
    print(" 🌿 Downloading Tier 1: PlantVillage Dataset")
    print("=" * 60)

    temp_clone = DATA_DIR / "_pv_temp"
    success = False

    # Try Git clone shallow
    try:
        print("📥 Attempting shallow git clone (depth 1)...")
        subprocess.run(["git", "clone", "--depth", "1", PV_GITHUB_REPO, str(temp_clone)], check=True)
        color_dir = temp_clone / "raw" / "color"
        if color_dir.exists():
            print(f"📦 Moving color folders to {target_dir}...")
            for folder in color_dir.iterdir():
                if folder.is_dir():
                    dest = target_dir / folder.name
                    if dest.exists():
                        shutil.rmtree(dest)
                    shutil.move(str(folder), str(dest))
            success = True
    except Exception as e:
        print(f"⚠️ Git clone encountered an issue: {e}")

    # Fallback to direct zip download
    if not success:
        zip_path = DATA_DIR / "plantvillage.zip"
        try:
            print(f"📥 Downloading zip archive from {PV_ZIP_URL}...")
            urllib.request.urlretrieve(PV_ZIP_URL, str(zip_path))
            print("📦 Extracting color images...")
            with zipfile.ZipFile(zip_path, "r") as zf:
                for member in zf.namelist():
                    if "/raw/color/" in member and not member.endswith("/"):
                        # Extract relative to color/
                        parts = member.split("/raw/color/")[1].split("/")
                        if len(parts) == 2:
                            c_name, f_name = parts
                            dest_folder = target_dir / c_name
                            dest_folder.mkdir(parents=True, exist_ok=True)
                            with zf.open(member) as src_file, open(dest_folder / f_name, "wb") as dst_file:
                                shutil.copyfileobj(src_file, dst_file)
            success = True
        except Exception as e2:
            print(f"❌ Zip download error: {e2}")
        finally:
            if zip_path.exists():
                zip_path.unlink()

    # Clean up temp clone
    if temp_clone.exists():
        shutil.rmtree(temp_clone, ignore_errors=True)

    count = len(list(target_dir.glob("*/*.*")))
    print(f"🎉 PlantVillage setup finished! Extracted {count} images across {len(list(target_dir.iterdir()))} classes.")
    return success


def download_plantdoc(target_dir: Path = PLANTDOC_DIR) -> bool:
    """
    Downloads Tier 2 PlantDoc real-world domain bridge dataset (~2,500 images).
    """
    target_dir.mkdir(parents=True, exist_ok=True)
    existing_images = list(target_dir.glob("*/*.*"))
    if len(existing_images) > 100:
        print(f"✅ PlantDoc already populated ({len(existing_images)} images found in {target_dir})")
        return True

    print("\n" + "=" * 60)
    print(" 🌾 Downloading Tier 2: PlantDoc Field Bridge Dataset")
    print("=" * 60)

    temp_clone = DATA_DIR / "_pd_temp"
    success = False

    try:
        print("📥 Attempting shallow git clone (depth 1)...")
        subprocess.run(["git", "clone", "--depth", "1", PD_GITHUB_REPO, str(temp_clone)], check=True)
        # PlantDoc has train/ and test/ folders with class subdirectories
        for split_name in ["train", "test"]:
            split_dir = temp_clone / split_name
            if split_dir.exists():
                for c_folder in split_dir.iterdir():
                    if c_folder.is_dir():
                        dest_c = target_dir / c_folder.name
                        dest_c.mkdir(parents=True, exist_ok=True)
                        for img_f in c_folder.iterdir():
                            if img_f.is_file():
                                shutil.copy(str(img_f), str(dest_c / f"{split_name}_{img_f.name}"))
        success = True
    except Exception as e:
        print(f"⚠️ Git clone for PlantDoc encountered an issue: {e}")

    # Fallback zip
    if not success:
        zip_path = DATA_DIR / "plantdoc.zip"
        try:
            print(f"📥 Downloading zip archive from {PD_ZIP_URL}...")
            urllib.request.urlretrieve(PD_ZIP_URL, str(zip_path))
            print("📦 Extracting PlantDoc images...")
            with zipfile.ZipFile(zip_path, "r") as zf:
                for member in zf.namelist():
                    if any(x in member for x in ["/train/", "/test/"]) and not member.endswith("/"):
                        parts = member.split("/")
                        if len(parts) >= 3:
                            c_name = parts[-2]
                            f_name = parts[-1]
                            dest_folder = target_dir / c_name
                            dest_folder.mkdir(parents=True, exist_ok=True)
                            with zf.open(member) as src_file, open(dest_folder / f_name, "wb") as dst_file:
                                shutil.copyfileobj(src_file, dst_file)
            success = True
        except Exception as e2:
            print(f"❌ PlantDoc zip download error: {e2}")
        finally:
            if zip_path.exists():
                zip_path.unlink()

    if temp_clone.exists():
        shutil.rmtree(temp_clone, ignore_errors=True)

    count = len(list(target_dir.glob("*/*.*")))
    print(f"🎉 PlantDoc setup finished! Extracted {count} images.")
    return success


def verify_datasets() -> dict:
    """
    Verifies presence and image counts for all three datasets.
    """
    print("\n" + "=" * 60)
    print(" 📋 DATASET VERIFICATION & STATUS")
    print("=" * 60)

    datasets = [
        ("Tier 1: PlantVillage (Base)", PLANTVILLAGE_DIR, 38),
        ("Tier 2: PlantDoc (Domain Bridge)", PLANTDOC_DIR, 27),
        ("Tier 3: FieldPlant (Held-out Test)", FIELDPLANT_DIR, 15)
    ]

    status = {}
    for name, directory, expected_classes in datasets:
        if directory.exists():
            classes = [d for d in directory.iterdir() if d.is_dir()]
            images = list(directory.glob("*/*.*"))
            print(f"{name:<35}: {len(images):>6} images across {len(classes):>2} classes")
            status[name] = {"classes": len(classes), "images": len(images), "ready": len(images) > 0}
        else:
            print(f"{name:<35}: NOT FOUND (Directory missing)")
            status[name] = {"classes": 0, "images": 0, "ready": False}

    print("=" * 60)
    return status


def create_sample_leaf_images(target_dir: Path = DATA_DIR / "sample_leaves"):
    """
    Generates a few sample reference leaf images so the user can immediately test
    inference and Grad-CAM even before full training finishes.
    """
    target_dir.mkdir(parents=True, exist_ok=True)
    from PIL import Image, ImageDraw

    samples = [
        ("tomato_early_blight_sample.jpg", (50, 160, 50), [(80, 80, 40), (140, 110, 30)]),
        ("potato_late_blight_sample.jpg", (40, 140, 40), [(100, 100, 50), (60, 150, 35)]),
        ("apple_healthy_sample.jpg", (60, 180, 60), []),
    ]

    for fname, leaf_color, spots in samples:
        fpath = target_dir / fname
        if not fpath.exists():
            img = Image.new("RGB", (224, 224), (230, 230, 230))
            draw = ImageDraw.Draw(img)
            # Draw leaf oval
            draw.ellipse([30, 20, 194, 204], fill=leaf_color, outline=(20, 100, 20), width=3)
            # Draw stem
            draw.line([112, 20, 112, 204], fill=(20, 100, 20), width=2)
            # Draw diseased lesion spots
            for x, y, r in spots:
                draw.ellipse([x - r, y - r, x + r, y + r], fill=(90, 50, 20), outline=(60, 30, 10))
            img.save(fpath, "JPEG")
    print(f"🍃 Created demo sample leaves in: {target_dir}")


def main():
    import argparse
    parser = argparse.ArgumentParser(description="AgroLens Edge Dataset Downloader")
    parser.add_argument("--plantvillage-only", action="store_true", help="Download only PlantVillage")
    parser.add_argument("--verify", action="store_true", help="Only verify current dataset status")
    args = parser.parse_args()

    if args.verify:
        verify_datasets()
        return

    create_sample_leaf_images()
    download_plantvillage()
    if not args.plantvillage_only:
        download_plantdoc()

    verify_datasets()


if __name__ == "__main__":
    main()
