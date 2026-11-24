"""
AgriVision AI — One-Click Hugging Face Spaces Deployer
Deploy the entire precision agritech platform to Hugging Face Free Tier (2 vCPU, 16GB RAM) in under 60 seconds.
"""
import os
import sys
from pathlib import Path
from huggingface_hub import HfApi, login, get_token, whoami

def deploy():
    print("=" * 65)
    print("  🌱 AgriVision AI — Hugging Face Spaces Free Tier Deployment")
    print("=" * 65)

    # 1. Check or request Hugging Face Token
    token = get_token() or os.environ.get("HF_TOKEN")
    if not token:
        print("\n🔑 Please enter your Hugging Face Access Token:")
        print("   (Get it for free at: https://huggingface.co/settings/tokens with 'Write' permission)\n")
        token = input("Enter HF Token (hf_...): ").strip()
        if not token:
            print("❌ Error: Hugging Face token is required to deploy.")
            sys.exit(1)
        login(token=token, add_to_git_credential=True)

    api = HfApi(token=token)
    try:
        user_info = api.whoami()
        username = user_info["name"]
        print(f"\n✅ Authenticated as Hugging Face User: @{username}")
    except Exception as e:
        print(f"❌ Authentication failed: {e}")
        sys.exit(1)

    # 2. Configure Space Name
    default_space = "agrivision-ai"
    space_name = input(f"\nEnter Space Name (press Enter for default '{default_space}'): ").strip() or default_space
    repo_id = f"{username}/{space_name}"

    print(f"\n🚀 Creating / Verifying Hugging Face Space: '{repo_id}' (Streamlit SDK)...")
    try:
        api.create_repo(
            repo_id=repo_id,
            repo_type="space",
            space_sdk="streamlit",
            private=False,
            exist_ok=True
        )
        print(f"✅ Space repository is ready: https://huggingface.co/spaces/{repo_id}")
    except Exception as e:
        print(f"⚠️ Notice creating repo: {e}")

    # 3. Upload Project Files
    project_root = Path(__file__).resolve().parent
    print(f"\n📦 Uploading application files from {project_root} to Hugging Face Space...")
    print("   (Uploading ONNX neural models, SQLite database, UI assets, and app logic...)")

    ignore_patterns = [
        "__pycache__/*",
        "*.pyc",
        "*.docx",
        ".git/*",
        ".env*",
        "test_comp.jpg",
        "deploy_to_hf.py"
    ]

    try:
        api.upload_folder(
            folder_path=str(project_root),
            repo_id=repo_id,
            repo_type="space",
            ignore_patterns=ignore_patterns
        )
        print("\n" + "=" * 65)
        print("  🎉 DEPLOYMENT SUCCESSFUL!")
        print("=" * 65)
        print(f"\n🌐 Your app is now building and going live at:")
        print(f"   👉 https://huggingface.co/spaces/{repo_id}")
        print("\n⏳ Hugging Face will take ~1-2 minutes to install packages and start the container.")
        print("   You can share this link with anyone worldwide!\n")
    except Exception as e:
        print(f"❌ Error during file upload: {e}")
        sys.exit(1)

if __name__ == "__main__":
    deploy()
