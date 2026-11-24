---
title: AgriVision AI - Precision Edge Agritech
emoji: 🌱
colorFrom: green
colorTo: emerald
sdk: streamlit
sdk_version: 1.40.1
app_file: app.py
pinned: false
license: mit
---

# 🌿 AgriVision AI (AgroLens Edge)

> **Offline-First Mobile & Edge-Vision AI Crop Disease Scanner for Global Growers**  
> *Course Project Specification & Implementation — B.S. Computer Engineering*

AgroLens Edge is a 100% offline-capable, edge-AI crop disease diagnostic platform powered by a quantized convolutional neural network (**MobileNetV3-Small** via **ONNX Runtime DirectML**). It diagnoses 38 foliar disease and health classes across 14 major crops directly on local machine power with zero API keys and zero cellular or Wi-Fi dependency.

---

## ⚡ Hardware Acceleration & Specifications

- **Target Architecture**: MobileNetV3-Small (Transfer Learning from ImageNet-1K)
- **Local GPU Accelerator**: **AMD Radeon RX 580 2048SP** via **Microsoft DirectML (DirectX 12)**
- **Quantization**: INT8 Post-Training Dynamic Quantization (`onnxruntime-directml`)
- **Quantized Model Footprint**: **1.65 MB** (Target: `< 5 MB` ✅ **PASS**)
- **Median Inference Latency**: **~13–14 ms** on AMD RX 580 (Target: `< 100 ms` ✅ **PASS**)
- **Explainability**: Integrated **Grad-CAM** foliar lesion localization overlays
- **Offline Treatment Engine**: Bundled 38-class agronomic prescription database

---

## 📁 Repository Structure

```
product developent/
├── AgroLens_Edge_PRD_University_Submission.docx  # Full Engineering & PRD Specification
├── README.md                                      # Documentation & usage manual
├── requirements.txt                               # Conda / Python dependencies
│
├── data/
│   ├── download_datasets.py                       # Automated downloader for PlantVillage & PlantDoc
│   ├── sample_leaves/                             # Quick-test reference sample leaves
│   ├── plantvillage/                              # Tier 1 Base Dataset (~54K images, 38 classes)
│   ├── plantdoc/                                  # Tier 2 Real-world Domain Bridge
│   └── fieldplant/                                # Tier 3 Held-out Cross-Domain Test
│
├── src/
│   ├── config.py                                  # Hyperparameters, classes, and paths
│   ├── augmentations.py                           # Field-simulation transforms (sun glare, shadow, blur)
│   ├── dataset.py                                 # Leaf-group aware splitting (leak-free) & class weights
│   ├── model.py                                   # MobileNetV3-Small with differential parameter groups
│   ├── train.py                                   # Two-phase GPU training pipeline with early stopping
│   ├── evaluate.py                                # Metrics engine: Macro F1, ECE, Confusion Matrix
│   ├── gradcam.py                                 # Grad-CAM explainability heatmaps
│   ├── quantize.py                                # ONNX FP32 export & INT8 quantization engine
│   └── inference.py                               # Single-image & batch CLI scanner
│
├── models/
│   ├── mobilenetv3_best.pth                       # Best PyTorch model checkpoint
│   ├── mobilenetv3_fp32.onnx                      # ONNX FP32 model (5.95 MB)
│   ├── mobilenetv3_int8.onnx                      # Quantized INT8 model (1.65 MB)
│   └── class_names.json                           # 38-class label mapping
│
├── app/
│   ├── streamlit_app.py                           # Interactive local web dashboard
│   ├── treatment_db.json                          # Bundled agronomic prescription engine
│   └── assets/                                    # UI assets and logos
│
└── results/
    ├── training_curves.png                        # Loss, Accuracy, and Macro F1 curves
    ├── confusion_matrix.png                       # 38-class normalized confusion matrix
    ├── calibration_curve.png                      # Reliability diagram
    ├── metrics_report.json                        # KPI acceptance scorecard
    └── gradcam_samples/                           # Visual explanation overlays
```

---

## 🚀 How to Run

### Step 1: Activate Environment
```bash
conda activate agrolens
```

### Step 2: Test Single Leaf Image via CLI
```bash
python src/inference.py --image data/sample_leaves/tomato_early_blight_sample.jpg --benchmark 50
```

### Step 3: Launch Local Interactive Web Dashboard
```bash
streamlit run app/streamlit_app.py
```
Open **`http://localhost:8501`** in your browser. You can:
1. Drag & drop any leaf photo (JPG/PNG) or snap one with your webcam.
2. View real-time diagnosis, confidence percentage, and inference latency.
3. Inspect the **Grad-CAM Lesion Heatmap** explaining why the AI predicted the disease.
4. Read the **Agronomic Prescription** (symptoms, cultural controls, organic options, and chemical dosages).
5. Explore the **Top-5 Differential Diagnoses**.

---

## 🏋️ Model Training & Dataset Pipeline

### 1. Download Datasets
```bash
python data/download_datasets.py
```
This fetches:
- **Tier 1 (PlantVillage)**: ~54,306 images across 38 classes
- **Tier 2 (PlantDoc)**: Natural lighting, field-cluttered leaf images for domain adaptation

### 2. Run GPU Training (AMD RX 580 via DirectML)
```bash
python src/train.py --epochs 20 --batch-size 64
```
- **Phase 1 (Epochs 1–3)**: Backbone frozen, trains classifier head.
- **Phase 2 (Epochs 4–20)**: Full model unfrozen with differential learning rates (`3e-5` backbone, `3e-4` classifier).
- **Class Imbalance Mitigation**: Inverse-frequency weighted CrossEntropyLoss.
- **Data Leakage Prevention**: Leaf-group grouped splitting ensures variants of the same physical leaf never span train and test sets.

### 3. Quantize to INT8 (< 5 MB)
```bash
python src/quantize.py
```

### 4. Evaluate & Verify Acceptance KPIs
```bash
python src/evaluate.py
```

---

## 🌐 Making It Available to Everyone (Free Deployment)

### Option 1: Hugging Face Spaces (Recommended for Demo & Evaluation)
1. Create a free account on [huggingface.co](https://huggingface.co).
2. Create a new Space with SDK: `Streamlit`.
3. Upload:
   - `app/streamlit_app.py` (rename to `app.py`)
   - `models/mobilenetv3_int8.onnx` (1.65 MB)
   - `app/treatment_db.json`
   - `src/` folder
   - `requirements.txt`
4. Anyone can visit your link (e.g. `https://huggingface.co/spaces/YOUR_USERNAME/agrolens-edge`) from any phone or computer without installing anything!

### Option 2: Streamlit Community Cloud
1. Push this folder to a GitHub repository.
2. Visit [share.streamlit.io](https://share.streamlit.io) and connect your repository.
3. Point to `app/streamlit_app.py` and hit **Deploy**.

---

## 📜 Academic References & PRD Alignment

- **Hughes & Salathé (2015)**: *PlantVillage Repository*
- **Singh et al. (2020)**: *PlantDoc: A Dataset for Visual Plant Disease Detection*
- **Howard et al. (2019)**: *Searching for MobileNetV3*
- **Selvaraju et al. (2017)**: *Grad-CAM: Visual Explanations from Deep Networks*
