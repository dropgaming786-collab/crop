# AgriVision AI — Product Requirements Document (PRD)

**Version:** 1.0  
**Target Platform:** Desktop Web Application (Field & Command Center)  
**Design System:** Precision Agritech Intelligence (`#134e4a` Deep Teal, Plus Jakarta Sans, Light Mode)  
**Primary Persona:** Dr. Evelyn Vance (Chief Agronomist) & Field Operations Teams  

---

## 1. Executive Summary & Vision
**AgriVision AI** is a precision agritech intelligence platform that unifies **offline-capable edge AI crop disease diagnostics**, **epidemiological spore forecasting**, and **autonomous treatment/spray operations** into a single command center. Built for commercial farms and agronomy teams, it bridges the gap between in-field leaf inspection (even in zero-connectivity zones) and regulatory-compliant, data-driven intervention.

---

## 2. Core User Workflows & Modules

### 2.1 Overview / Dashboard
- **Purpose:** Macro-level farm health command center for Valley Green Acres (Sector-based monitoring).
- **Key Capabilities:**
  - Real-time NDVI canopy health & outbreak zone mapping.
  - Active IoT telemetry summary (48 nodes online).
  - High-priority pathogen alerts and recent remediation milestones.

### 2.2 Field Scanner & Disease Diagnosis (Edge AI)
- **Purpose:** Instant, zero-internet-required leaf inspection and pathology diagnosis.
- **Key Capabilities:**
  - **Autonomous Edge Diagnostics:** Runs locally via WASM-ONNX / WebGPU (`42ms` inference latency) with local SQLite/IndexedDB caching and opportunistic cloud sync.
  - **Multi-Modal Input:** Upload leaf/multispectral images (JPG, PNG, DNG RAW up to 200MB), use preset calibration samples, or launch the **Live Camera Capture Modal** with real-time leaf alignment reticle and auto-detected optical hardware (e.g., *Sony IMX586 Macro*).
  - **Diagnostic Output:** Pathogen match (e.g., *Alternaria solani* / Early Blight), confidence score (`97.4%`), pathology severity (`Stage 2 / 4`), leaf area compromised (`14.8%`), and secondary co-infection risk.
  - **Actionable IPM Plan:** Immediate foliar spray recommendations (FRAC Class M05, dosage, water volume, REI) and cultural/non-chemical interventions.

### 2.3 Pathogen Analytics & Spore Dispersal Intelligence
- **Purpose:** Predictive epidemiology, historical disease pressure indexing, and genomic strain breakdown.
- **Key Capabilities:**
  - **Epidemiological KPIs:** Overall Infection Pressure (`64.2 / 100`), Dominant Pathogen Strain, Spore Inoculum Velocity (`420 spores/m³`), and 72-Hour Outbreak Forecast (`84%` probability).
  - **Correlation & Forecasting:** Dual-axis chart mapping Canopy Spore Load vs. Leaf Wetness Hours with +7-day ML predictive boundary and historical treatment markers.
  - **Geospatial Drift Vector:** Sector-by-sector heatmap with live atmospheric wind drift vectors (`195° SSW @ 3.2 m/s`).
  - **Taxonomy & Tom-Cast DSV:** Genomic/PCR strain breakdown, FRAC resistance alerts (flagging Group 11 QoI resistance), and Tom-Cast Disease Severity Value (`18 / 20 Critical`).

### 2.4 Treatment & Spray Operations Log
- **Purpose:** Autonomous drone/tractor dispatch, microclimate validation, and EPA/IPM compliance.
- **Key Capabilities:**
  - **Live Mission Telemetry:** Active autonomous drone tracking (liquid payload, flight autonomy), REI quarantine countdowns, and EPA off-target drift compliance (`0.00 µg/m³`).
  - **Microclimate Spray Envelope:** Real-time wind velocity, ambient temperature, canopy humidity, and Delta T index validation.
  - **RTK Swath Tracking:** Centimeter-precision drone flight path visualization linked directly to diagnosed specimen IDs.
  - **Operations Ledger & Depot Inventory:** Filterable audit log (Autonomous Drone, Tractor Boom, Manual Backpack, Scheduled), chemical/biological tank stock levels, and MSDS/SOP quick access.

### 2.5 Future / Supporting Modules (Roadmap)
- **Sensor Telemetry:** Granular inspection of the 48-node IoT soil moisture, leaf wetness, and canopy microclimate mesh.
- **Settings:** Farm/sector boundary management, FRAC rotation rules, offline sync thresholds, and operator permissions.

---

## 3. Non-Functional Requirements
- **Offline-First Resilience:** Field Scanner must operate at 100% diagnostic capacity without broadband/satellite uplink, queuing results locally for automatic sync.
- **Regulatory Traceability:** Every diagnosis (`#AG-XXXXX`) must link directly to treatment logs (`#TRT-YYYY-XXXX`), FRAC codes, REI lockouts, and agronomist sign-off.
- **Visual Clarity:** High-contrast light mode optimized for readability, using semantic color coding (Teal `#134e4a` for healthy/optimal, Amber for latent/warning, Crimson for critical thresholds/quarantine).
