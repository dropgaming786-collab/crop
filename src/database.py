"""
AgriVision AI - Local SQLite Persistence Layer
Stores field scans, pathology records, treatment dispatches, and IoT telemetry.
Configured with WAL mode and robust timeout handling for multi-process safety.
"""
import sqlite3
import json
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import List, Dict, Optional, Tuple

DB_PATH = Path(__file__).resolve().parent.parent / "data" / "agrivision.db"


def get_connection():
    """Returns a SQLite connection with timeout and WAL mode."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=30.0)
    conn.row_factory = sqlite3.Row
    # Enable Write-Ahead Logging (WAL) for high concurrency
    try:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA busy_timeout=30000;")
    except Exception:
        pass
    return conn


def init_database():
    """Initializes tables and seeds initial realistic operational records."""
    conn = get_connection()
    try:
        cur = conn.cursor()

        # 1. Scans Table
        cur.execute("""
        CREATE TABLE IF NOT EXISTS scans (
            id TEXT PRIMARY KEY,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            crop TEXT NOT NULL,
            disease TEXT NOT NULL,
            scientific_name TEXT,
            confidence REAL NOT NULL,
            severity_stage TEXT NOT NULL,
            compromised_area_pct REAL NOT NULL,
            sector TEXT NOT NULL DEFAULT 'Sector B-4 (Valley Greens)',
            frac_code TEXT,
            dosage TEXT,
            rei_hours INTEGER,
            status TEXT DEFAULT 'Diagnosed',
            image_name TEXT
        )
        """)

        # 2. Treatments Table
        cur.execute("""
        CREATE TABLE IF NOT EXISTS treatments (
            id TEXT PRIMARY KEY,
            scan_id TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            sector TEXT NOT NULL DEFAULT 'Sector B-4',
            method TEXT NOT NULL,
            equipment TEXT NOT NULL,
            product TEXT NOT NULL,
            frac_code TEXT,
            dosage TEXT,
            water_volume TEXT,
            rei_hours INTEGER,
            operator TEXT,
            status TEXT DEFAULT 'Completed',
            FOREIGN KEY (scan_id) REFERENCES scans (id)
        )
        """)

        # 3. Telemetry Table
        cur.execute("""
        CREATE TABLE IF NOT EXISTS telemetry (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            sector TEXT NOT NULL,
            ndvi_index REAL,
            soil_moisture_pct REAL,
            leaf_wetness_hours REAL,
            canopy_temp_c REAL,
            humidity_pct REAL,
            spore_velocity REAL,
            infection_risk REAL
        )
        """)

        # 4. Inventory Table
        cur.execute("""
        CREATE TABLE IF NOT EXISTS inventory (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            frac_code TEXT,
            stock_liters REAL NOT NULL,
            target_pathogen TEXT NOT NULL,
            reorder_level REAL NOT NULL
        )
        """)

        conn.commit()

        # Seed initial demo data if empty
        cur.execute("SELECT COUNT(*) as count FROM scans")
        if cur.fetchone()["count"] == 0:
            _seed_demo_data(conn)
    finally:
        conn.close()


def _seed_demo_data(conn):
    cur = conn.cursor()
    now = datetime.now()

    # Seed Inventory
    inventory_items = [
        ("INV-01", "Chlorothalonil 720SC (Daconil)", "Broad-spectrum Fungicide", "M05", 240.0, "Early Blight / Septoria", 50.0),
        ("INV-02", "Azoxystrobin 250SC (Quadris)", "Strobilurin / QoI", "11", 85.0, "Late Blight / Black Rot", 30.0),
        ("INV-03", "Copper Hydroxide 77WP", "Inorganic Protectant", "M01", 310.0, "Bacterial Spot / Scab", 60.0),
        ("INV-04", "Bacillus subtilis (Serenade ASO)", "Bio-Fungicide", "BM02", 150.0, "Powdery Mildew / Botrytis", 40.0),
        ("INV-05", "Mancozeb 75WG", "Dithiocarbamate", "M03", 180.0, "Rust / Blight", 50.0),
    ]
    cur.executemany("INSERT OR IGNORE INTO inventory VALUES (?, ?, ?, ?, ?, ?, ?)", inventory_items)

    # Seed Recent Scans
    scans_data = [
        ("#AG-84920", (now - timedelta(hours=2)).strftime("%Y-%m-%d %H:%M:%S"), "Tomato", "Early Blight", "Alternaria solani", 0.982, "Stage 2 / 4 (Moderate)", 14.8, "Sector B-4 (Valley Greens)", "M05", "2.0 L/ha", 12, "Remediated", "Tomato___Early_blight_real.jpg"),
        ("#AG-84918", (now - timedelta(hours=5)).strftime("%Y-%m-%d %H:%M:%S"), "Potato", "Early Blight", "Alternaria solani", 0.994, "Stage 1 / 4 (Mild)", 6.2, "Sector A-2 (Riverbank Field)", "M05", "1.5 L/ha", 12, "Scheduled", "Potato___Early_blight_real.jpg"),
        ("#AG-84912", (now - timedelta(days=1)).strftime("%Y-%m-%d %H:%M:%S"), "Apple", "Black Rot", "Botryosphaeria obtusa", 0.986, "Stage 3 / 4 (Severe)", 28.5, "Sector C-1 (North Orchard)", "M01", "2.5 kg/ha", 24, "Quarantined", "Apple___Black_rot_real.jpg"),
        ("#AG-84905", (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S"), "Corn", "Common Rust", "Puccinia sorghi", 1.000, "Stage 2 / 4 (Moderate)", 18.0, "Sector D-3 (Highland Corn)", "11", "0.8 L/ha", 4, "Remediated", "Corn___Common_rust_real.jpg"),
        ("#AG-84898", (now - timedelta(days=3)).strftime("%Y-%m-%d %H:%M:%S"), "Tomato", "Healthy Leaf", "Solanum lycopersicum", 0.991, "Stage 0 / 4 (Healthy)", 0.0, "Sector B-1 (Greenhouse 3)", "None", "None", 0, "Healthy", "Tomato___healthy_real.jpg")
    ]
    cur.executemany("INSERT OR IGNORE INTO scans VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", scans_data)

    # Seed Past Treatments
    treatments_data = [
        ("#TRT-2026-0842", "#AG-84920", (now - timedelta(hours=1)).strftime("%Y-%m-%d %H:%M:%S"), "Sector B-4", "Autonomous Drone", "AeroSpray Octocopter-4", "Chlorothalonil 720SC", "M05", "2.0 L/ha", "80 L/ha", 12, "Dr. Evelyn Vance (Chief Agronomist)", "Active REI Quarantine"),
        ("#TRT-2026-0839", "#AG-84905", (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S"), "Sector D-3", "Tractor Boom", "John Deere R4038", "Azoxystrobin 250SC", "11", "0.8 L/ha", "150 L/ha", 4, "M. Jenkins (Field Lead)", "Completed"),
        ("#TRT-2026-0831", "#AG-84880", (now - timedelta(days=4)).strftime("%Y-%m-%d %H:%M:%S"), "Sector C-2", "Autonomous Drone", "AeroSpray Octocopter-4", "Copper Hydroxide 77WP", "M01", "2.2 kg/ha", "100 L/ha", 24, "Dr. Evelyn Vance (Chief Agronomist)", "Completed")
    ]
    cur.executemany("INSERT OR IGNORE INTO treatments VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", treatments_data)

    # Seed Telemetry
    sectors = ["Sector A-1", "Sector A-2", "Sector B-4", "Sector C-1", "Sector D-3"]
    telemetry_rows = []
    for s in sectors:
        telemetry_rows.append((
            s,
            round(random.uniform(0.72, 0.88), 2),
            round(random.uniform(28.0, 42.0), 1),
            round(random.uniform(3.5, 9.2), 1),
            round(random.uniform(21.0, 26.5), 1),
            round(random.uniform(62.0, 88.0), 1),
            round(random.uniform(180, 520), 0),
            round(random.uniform(25.0, 84.0), 1)
        ))
    cur.executemany("""
    INSERT INTO telemetry (sector, ndvi_index, soil_moisture_pct, leaf_wetness_hours, canopy_temp_c, humidity_pct, spore_velocity, infection_risk)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, telemetry_rows)

    conn.commit()


def save_scan(
    crop: str,
    disease: str,
    scientific_name: str,
    confidence: float,
    severity_stage: str,
    compromised_area_pct: float,
    sector: Optional[str] = None,
    frac_code: str = "None",
    dosage: str = "None",
    rei_hours: int = 0,
    image_name: str = ""
) -> str:
    """Inserts a new scan record into SQLite and returns the generated scan ID."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        scan_id = f"#AG-{random.randint(84925, 99999)}"
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

        # Guaranteed non-null sector string to satisfy SQLite NOT NULL constraint
        if sector is None or str(sector).strip() in ("", "None", "null", "Auto-Detect"):
            safe_sector = "Sector B-4 (Valley Greens — Open Field Tomato)"
        else:
            safe_sector = str(sector).strip()

        cur.execute("""
        INSERT INTO scans (id, timestamp, crop, disease, scientific_name, confidence, severity_stage, compromised_area_pct, sector, frac_code, dosage, rei_hours, status, image_name)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (scan_id, now, crop, disease, scientific_name, confidence, severity_stage, compromised_area_pct, safe_sector, frac_code, dosage, rei_hours, "Diagnosed", image_name))

        conn.commit()
        return scan_id
    finally:
        conn.close()


def dispatch_treatment(
    scan_id: str,
    sector: Optional[str],
    method: str,
    equipment: str,
    product: str,
    frac_code: str,
    dosage: str,
    water_volume: str,
    rei_hours: int,
    operator: str
) -> str:
    """Dispatches a treatment mission, logs to database, and marks scan as Remediated."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        trt_id = f"#TRT-2026-{random.randint(1000, 9999)}"
        now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        if sector is None or str(sector).strip() in ("", "None", "null", "Auto-Detect"):
            safe_sector = "Sector B-4 (Valley Greens — Open Field Tomato)"
        else:
            safe_sector = str(sector).strip()

        cur.execute("""
        INSERT INTO treatments (id, scan_id, timestamp, sector, method, equipment, product, frac_code, dosage, water_volume, rei_hours, operator, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (trt_id, scan_id, now, safe_sector, method, equipment, product, frac_code, dosage, water_volume, rei_hours, operator, "Active Mission"))

        cur.execute("UPDATE scans SET status = 'Remediated' WHERE id = ?", (scan_id,))
        conn.commit()
        return trt_id
    finally:
        conn.close()


def get_all_scans() -> List[Dict]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM scans ORDER BY timestamp DESC")
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()


def get_all_treatments() -> List[Dict]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM treatments ORDER BY timestamp DESC")
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()


def get_all_inventory() -> List[Dict]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM inventory ORDER BY name ASC")
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()


def get_telemetry_summary() -> List[Dict]:
    conn = get_connection()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM telemetry ORDER BY id DESC")
        return [dict(r) for r in cur.fetchall()]
    finally:
        conn.close()
