"""
AgriVision AI — One-Click Hugging Face Static Space Deployer
Builds the React + Tailwind + ONNX Runtime Web app and uploads frontend/dist/ to a FREE Static Space.
"""
import os
import subprocess
import sys
from pathlib import Path
from huggingface_hub import HfApi, get_token


SPACE_README = """---
title: AgriVision AI - Precision Edge Diagnostics
emoji: 🌱
colorFrom: green
colorTo: green
sdk: static
app_file: index.html
pinned: false
license: mit
---

# AgriVision AI — Edge Pathology Diagnostics & Pakistani Agricultural Market Engine

Runs 100% client-side in your browser via **ONNX Runtime Web (WebAssembly)** with real **Grad-CAM lesion localization**, bilingual **English + Urdu** diagnostics, live webcam capture, and Pakistani agricultural market prescriptions.
"""


def deploy():
    print("=" * 65)
    print("  🌱 AgriVision AI — Hugging Face Static Space Deployment (Free)")
    print("=" * 65)

    token = get_token() or os.environ.get("HF_TOKEN")
    if not token:
        print("❌ Error: HF_TOKEN environment variable or saved HF token required.")
        sys.exit(1)

    api = HfApi(token=token)
    user_info = api.whoami()
    username = user_info["name"]
    print(f"\n✅ Authenticated as Hugging Face User: @{username}")

    space_name = os.environ.get("HF_SPACE_NAME", "agrivision-ai")
    repo_id = f"{username}/{space_name}"

    project_root = Path(__file__).resolve().parent
    frontend_dir = project_root / "frontend"
    dist_dir = frontend_dir / "dist"

    if not dist_dir.exists() or not (dist_dir / "index.html").exists():
        print("\n🔨 Building frontend bundle...")
        subprocess.run(["npm", "run", "build"], cwd=str(frontend_dir), check=True, shell=True)

    # Write Space README.md inside dist_dir for Hugging Face Static SDK
    (dist_dir / "README.md").write_text(SPACE_README, encoding="utf-8")

    print(f"\n🚀 Creating / Verifying Hugging Face Static Space: '{repo_id}'...")
    api.create_repo(
        repo_id=repo_id,
        repo_type="space",
        space_sdk="static",
        private=False,
        exist_ok=True,
    )
    print(f"✅ Space ready: https://huggingface.co/spaces/{repo_id}")

    print(f"\n📦 Uploading static build + ONNX WASM model + sample leaves from {dist_dir}...")
    api.upload_folder(
        folder_path=str(dist_dir),
        repo_id=repo_id,
        repo_type="space",
        commit_message="Deploy AgriVision AI (Browser ONNX + Exact Grad-CAM + PK Market)",
    )

    print("\n" + "=" * 65)
    print("  🎉 DEPLOYMENT LIVE!")
    print("=" * 65)
    print(f"\n🌐 Space Page:     https://huggingface.co/spaces/{repo_id}")
    print(f"🔗 Direct App URL: https://{username.lower()}-{space_name.lower()}.static.hf.space\n")


if __name__ == "__main__":
    deploy()
