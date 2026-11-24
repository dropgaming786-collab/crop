"""
AgriVision AI — Precision Agritech Intelligence Platform
Hugging Face Spaces Entrypoint
"""
import sys
from pathlib import Path

# Ensure project root is in sys.path
PROJECT_ROOT = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from app.streamlit_app import main

if __name__ == "__main__":
    main()
