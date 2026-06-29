import io
import csv
import re
import math
import os
import json
import uuid
from datetime import datetime
from typing import List, Optional, Dict
from fastapi import FastAPI, UploadFile, File, Form, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from backend.pdf_parser import parse_epd_pdf

# Firebase Admin SDK imports
import firebase_admin
from firebase_admin import credentials, firestore

app = FastAPI(
    title="NetZero LCA Agent API",
    description="Backend services for Gulf construction market life cycle assessment, multi-model carbon ledgers, and construction optimization.",
    version="2.0.0"
)

# Enable CORS for React frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# =====================================================================
# DATABASE & FIREBASE CONFIGURATION
# =====================================================================

LOCAL_DB_PATH = "backend/local_projects.json"
LOCAL_EPDS_PATH = "backend/local_epds.json"
LOCAL_PROJECTS_DATA_PATH = "backend/local_projects_data.json"
FIREBASE_CONFIG_PATH = "backend/firebase_config.json"

def read_local_projects_data() -> dict:
    if os.path.exists(LOCAL_PROJECTS_DATA_PATH):
        try:
            with open(LOCAL_PROJECTS_DATA_PATH, "r") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

def write_local_projects_data(data: dict):
    try:
        os.makedirs(os.path.dirname(LOCAL_PROJECTS_DATA_PATH), exist_ok=True)
        with open(LOCAL_PROJECTS_DATA_PATH, "w") as f:
            json.dump(data, f, indent=2)
    except Exception as e:
        print(f"Error writing local project data file: {e}")

db = None
firebase_active = False
firebase_project_id = ""

def init_firebase():
    global db, firebase_active, firebase_project_id
    if os.path.exists(FIREBASE_CONFIG_PATH):
        try:
            if not firebase_admin._apps:
                cred = credentials.Certificate(FIREBASE_CONFIG_PATH)
                firebase_admin.initialize_app(cred)
            db = firestore.client()
            firebase_active = True
            
            with open(FIREBASE_CONFIG_PATH, "r") as f:
                config_data = json.load(f)
                firebase_project_id = config_data.get("project_id", "Unknown Firestore Project")
            print(f"Firebase Firestore initialized successfully. Project ID: {firebase_project_id}")
        except Exception as e:
            print(f"Error initializing Firebase: {e}")
            firebase_active = False
            db = None
            firebase_project_id = ""
    else:
        firebase_active = False
        db = None
        firebase_project_id = ""

init_firebase()

def read_local_projects() -> List[dict]:
    if os.path.exists(LOCAL_DB_PATH):
        try:
            with open(LOCAL_DB_PATH, "r") as f:
                return json.load(f)
        except Exception:
            return []
    return []

def write_local_projects(projects: List[dict]):
    try:
        os.makedirs(os.path.dirname(LOCAL_DB_PATH), exist_ok=True)
        with open(LOCAL_DB_PATH, "w") as f:
            json.dump(projects, f, indent=2)
    except Exception as e:
        print(f"Error writing local projects file: {e}")

def read_local_epds() -> List[dict]:
    if os.path.exists(LOCAL_EPDS_PATH):
        try:
            with open(LOCAL_EPDS_PATH, "r") as f:
                return json.load(f)
        except Exception:
            return []
    return []

def write_local_epds(epds: List[dict]):
    try:
        os.makedirs(os.path.dirname(LOCAL_EPDS_PATH), exist_ok=True)
        with open(LOCAL_EPDS_PATH, "w") as f:
            json.dump(epds, f, indent=2)
    except Exception as e:
        print(f"Error writing local EPDs file: {e}")

# =====================================================================
# DATA MODELS
# =====================================================================

class EpdItem(BaseModel):
    id: str
    material_key: str
    name: str
    manufacturer: str
    registration_code: str
    location: str
    unit: str
    gwp_ipcc: float
    gwp_greet: float
    gwp_defra: float
    credit_alignment: str
    standards: str
    pdf_link: str

class EpdCreateInput(BaseModel):
    material_key: str
    name: str
    manufacturer: str
    registration_code: str
    location: str
    unit: str
    gwp_ipcc: float
    gwp_greet: float
    gwp_defra: float
    credit_alignment: str
    standards: str
    pdf_link: str

class SubstitutionItem(BaseModel):
    id: str
    code: str
    description: str
    material: str
    quantity: float
    unit: str
    baseline_rate: float
    optimized_rate: float
    baseline_amount: float
    optimized_amount: float
    baseline_carbon: float
    optimized_carbon: float
    baseline_carbon_ipcc: float
    optimized_carbon_ipcc: float
    baseline_carbon_greet: float
    optimized_carbon_greet: float
    baseline_carbon_defra: float
    optimized_carbon_defra: float
    substituted: bool
    risk_level: str
    risk_explanation: str
    code_valid: bool

class AnalyzeBOQResponse(BaseModel):
    standard_active: str
    project_type: str
    items: List[SubstitutionItem]
    total_baseline_cost: float
    total_optimized_cost: float
    total_baseline_carbon_ipcc: float
    total_optimized_carbon_ipcc: float
    total_baseline_carbon_greet: float
    total_optimized_carbon_greet: float
    total_baseline_carbon_defra: float
    total_optimized_carbon_defra: float
    summary: str

class ExecutionInput(BaseModel):
    project_type: str
    mix_category: str
    ambient_temp: float
    humidity: float
    pour_volume: Optional[float] = 0.0
    placement_time: Optional[str] = "Day"
    cement_blend: Optional[str] = "OPC"
    recycled_aggregate_ratio: Optional[float] = 0.0
    carbon_curing: Optional[bool] = False
    plant_type_concrete: Optional[str] = "dry"
    lay_temp: Optional[float] = 150.0
    wind_speed: Optional[float] = 15.0
    asphalt_type: Optional[str] = "HMA"
    rap_ratio: Optional[float] = 0.0
    plant_type_asphalt: Optional[str] = "batch"
    wma_tech: Optional[str] = "foaming"
    stabilization_depth: Optional[float] = 0.3
    stabilization_area: Optional[float] = 1000.0
    stabilization_type: Optional[str] = "lime"
    dewatering_power_kw: Optional[float] = 15.0
    dewatering_duration_days: Optional[float] = 14.0
    dewatering_energy_source: Optional[str] = "diesel"
    # Custom Mix Proportions (kg/m3)
    cement_kg: Optional[float] = 380.0
    ggbs_kg: Optional[float] = 0.0
    fly_ash_kg: Optional[float] = 0.0
    silica_fume_kg: Optional[float] = 0.0
    water_kg: Optional[float] = 165.0
    coarse_aggregate_kg: Optional[float] = 1100.0
    fine_aggregate_kg: Optional[float] = 700.0
    admixture_kg: Optional[float] = 4.0
    co2_mineralized_kg: Optional[float] = 0.0
    use_custom_mix: Optional[bool] = False

class HourProfile(BaseModel):
    hour: str
    temp: float
    humidity: float
    evaporation_rate: float
    suitability: str

class ConcreteResults(BaseModel):
    thermal_cracking_risk: str
    plastic_shrinkage_risk: str
    fresh_concrete_temp_uncooled: float
    fresh_concrete_temp_cooled: float
    peak_core_temp: float
    temp_differential: float
    evaporation_rate: float
    ice_required_kg_per_m3: float
    admixture_type: str
    admixture_dosage_percent: float
    hourly_profile: List[HourProfile]
    recommendations: List[str]

class AsphaltCoolingStep(BaseModel):
    minute: int
    temperature: float

class AsphaltResults(BaseModel):
    compaction_window_minutes: int
    critical_compaction_limit_temp: float
    cooling_profile: List[AsphaltCoolingStep]
    baseline_energy_intensity: str
    optimized_energy_intensity: str
    recommendations: List[str]

class GeotechResults(BaseModel):
    soil_mass_tonnes: float
    binder_required_tonnes: float
    geogrid_sheets_required: float
    dewatering_consumption: float
    dewatering_energy_unit: str
    recommendations: List[str]

class ExecutionResponse(BaseModel):
    mix_category: str
    concrete_results: Optional[ConcreteResults] = None
    asphalt_results: Optional[AsphaltResults] = None
    geotech_results: Optional[GeotechResults] = None
    carbon_comparison: Dict[str, Dict[str, float]]

class ComplianceItemInput(BaseModel):
    material: str
    quantity: float
    unit: str
    baseline_rate: float
    optimized_rate: float
    baseline_carbon_ipcc: float
    optimized_carbon_ipcc: float
    baseline_carbon_greet: float
    optimized_carbon_greet: float
    baseline_carbon_defra: float
    optimized_carbon_defra: float
    substituted: bool

class ComplianceInput(BaseModel):
    project_id: str
    project_type: str
    location: str
    items: List[ComplianceItemInput]
    concrete_volume: Optional[float] = 0.0
    concrete_blend: Optional[str] = "OPC"
    concrete_optimized: Optional[bool] = False
    gfrp_selected: Optional[bool] = False
    # Custom Mix inputs
    use_custom_mix: Optional[bool] = False
    cement_kg: Optional[float] = 380.0
    ggbs_kg: Optional[float] = 0.0
    fly_ash_kg: Optional[float] = 0.0
    silica_fume_kg: Optional[float] = 0.0
    water_kg: Optional[float] = 165.0
    coarse_aggregate_kg: Optional[float] = 1100.0
    fine_aggregate_kg: Optional[float] = 700.0
    admixture_kg: Optional[float] = 4.0
    co2_mineralized_kg: Optional[float] = 0.0

class YearCost(BaseModel):
    year: int
    baseline_cumulative: float
    optimized_cumulative: float
    baseline_annual_opex: float
    optimized_annual_opex: float
    baseline_annual_maint: float
    optimized_annual_maint: float

class ComplianceResponse(BaseModel):
    carbon_ipcc: Dict[str, float]
    carbon_greet: Dict[str, float]
    carbon_defra: Dict[str, float]
    total_baseline_capex: float
    total_optimized_capex: float
    capex_saving_delta: float
    carbon_credit_value_aed: float
    payback_year: int
    uae_net_zero_grade: str
    estidama_pearls_potential: int
    al_safat_rating: str
    lcc_projection: List[YearCost]
    mrv_summary: dict
    lifecycle_stages: Dict[str, Dict[str, Dict[str, float]]]

class ProjectDataStoreInput(BaseModel):
    items: List[SubstitutionItem]
    execution: ExecutionInput

class ProjectActivityInput(BaseModel):
    id: str
    name: str
    start_date: str
    end_date: str
    associated_item_ids: List[str]

class ProjectTimelineInput(BaseModel):
    activities: List[ProjectActivityInput]

class FidicClaimInput(BaseModel):
    project_id: str
    item_id: str
    fidic_edition: str
    clause_reference: str
    contractor_notes: Optional[str] = ""

class ProjectCreateInput(BaseModel):
    name: str
    location: str
    project_type: str
    standard: str
    status: str
    baseline_cost: float
    optimized_cost: float
    baseline_carbon: float
    optimized_carbon: float
    carbon_saved: float

class ProjectItem(BaseModel):
    id: str
    name: str
    location: str
    project_type: str
    standard: str
    status: str
    baseline_cost: float
    optimized_cost: float
    baseline_carbon: float
    optimized_carbon: float
    carbon_saved: float
    created_at: str

class NewsItem(BaseModel):
    id: str
    title: str
    source: str
    date: str
    summary: str
    category: str

class DbConfigResponse(BaseModel):
    firebase_active: bool
    project_id: str
    local_fallback: bool

# =====================================================================
# DEFAULT EPD REFERENCE REGISTRY DATABASE
# =====================================================================

DEFAULT_EPDS = [
    EpdItem(
        id="epd_concrete_opc",
        material_key="concrete",
        name="OPC Ready-Mix Concrete C40/50",
        manufacturer="Readymix Abu Dhabi",
        registration_code="EPD-OPC-350",
        location="Abu Dhabi, UAE",
        unit="m3",
        gwp_ipcc=350.0,
        gwp_greet=413.0,
        gwp_defra=402.5,
        credit_alignment="Estidama SM-14, LEED MR Credit EPD Option 1",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-ready-mix-opc"
    ),
    EpdItem(
        id="epd_concrete_ggbs",
        material_key="concrete",
        name="70% GGBS Low-Carbon Cement Mix",
        manufacturer="Al Falah Ready Mix",
        registration_code="EPD-GGBS-112",
        location="Dubai, UAE",
        unit="m3",
        gwp_ipcc=112.0,
        gwp_greet=132.0,
        gwp_defra=128.8,
        credit_alignment="Estidama SM-12/14, Al Sa'fat 702.01/02",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-ready-mix-ggbs"
    ),
    EpdItem(
        id="epd_rebar_bfbof",
        material_key="rebar_steel",
        name="Imported Carbon Steel Rebars (BF-BOF Route)",
        manufacturer="Global Import Corp",
        registration_code="EPD-STEEL-BF-BOF",
        location="International Import",
        unit="kg",
        gwp_ipcc=2.20,
        gwp_greet=2.68,
        gwp_defra=2.46,
        credit_alignment="LEED MR Sourcing Baseline",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-rebar-bf"
    ),
    EpdItem(
        id="epd_rebar_eaf",
        material_key="rebar_steel",
        name="EAF Recycled-Scrap Structural Steel Rebars",
        manufacturer="Emirates Steel Arkan",
        registration_code="EPD-ESA-EAF-07",
        location="Abu Dhabi, UAE",
        unit="kg",
        gwp_ipcc=0.70,
        gwp_greet=0.85,
        gwp_defra=0.78,
        credit_alignment="Estidama SM-12/13/14, Al Sa'fat 702.01/02, LEED EPD Opt 2",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-emirates-steel-rebar"
    ),
    EpdItem(
        id="epd_gfrp_mateen",
        material_key="gfrp_rebar",
        name="GFRP Mateenbar (Corrosion-Free Composite Rebar)",
        manufacturer="Pultron Composites / Mateenbar UAE",
        registration_code="EPD-MATEENBAR-GFRP",
        location="Dubai, UAE",
        unit="kg",
        gwp_ipcc=1.20,
        gwp_greet=1.38,
        gwp_defra=1.32,
        credit_alignment="Estidama SM-12/14, Al Sa'fat 702.02, LEED Whole-Building LCA",
        standards="ISO 14025, ASTM D7957",
        pdf_link="https://www.mateenbar.com/epd-pdf"
    ),
    EpdItem(
        id="epd_steel_structural_imp",
        material_key="structural_steel",
        name="Imported Structural Steel H-Sections",
        manufacturer="EuroSteel Alloys",
        registration_code="EPD-STEEL-STRUCT-IMP",
        location="International Import",
        unit="kg",
        gwp_ipcc=2.20,
        gwp_greet=2.68,
        gwp_defra=2.46,
        credit_alignment="LEED Baseline",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-steel-struct-imp"
    ),
    EpdItem(
        id="epd_steel_structural_eaf",
        material_key="structural_steel",
        name="Regional EAF High-Scrap Structural Steel Sections",
        manufacturer="Emirates Steel Arkan",
        registration_code="EPD-ESA-STRUCT-EAF",
        location="Abu Dhabi, UAE",
        unit="kg",
        gwp_ipcc=0.90,
        gwp_greet=1.10,
        gwp_defra=1.01,
        credit_alignment="Estidama SM-12/13/14, Al Sa'fat 702.01, LEED EPD Opt 2",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-emirates-steel-structural"
    ),
    EpdItem(
        id="epd_glass_std",
        material_key="glass",
        name="Standard Clear Float Glass",
        manufacturer="Gulf Glass Industries",
        registration_code="EPD-GLASS-STD",
        location="Sharjah, UAE",
        unit="kg",
        gwp_ipcc=1.40,
        gwp_greet=1.61,
        gwp_defra=1.54,
        credit_alignment="Estidama SM-12",
        standards="ISO 14025",
        pdf_link="https://www.environdec.com/epd-float-glass"
    ),
    EpdItem(
        id="epd_glass_lowe",
        material_key="glass",
        name="High-Performance Low-E Double Glazed Units",
        manufacturer="Saint-Gobain UAE",
        registration_code="EPD-SG-LOW-E",
        location="Ajman, UAE",
        unit="kg",
        gwp_ipcc=1.20,
        gwp_greet=1.38,
        gwp_defra=1.32,
        credit_alignment="Estidama SM-12/14, LEED Energy Performance",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.saint-gobain-glass.ae/epd"
    ),
    EpdItem(
        id="epd_insulation_pu",
        material_key="insulation",
        name="Rigid Polyurethane Foam Insulation Panels",
        manufacturer="Gulf Polyurethane Factory",
        registration_code="EPD-INS-PU",
        location="Dammam, Saudi Arabia",
        unit="kg",
        gwp_ipcc=4.50,
        gwp_greet=5.18,
        gwp_defra=4.95,
        credit_alignment="Regional Baseline",
        standards="ISO 14025",
        pdf_link="https://www.environdec.com/epd-polyurethane"
    ),
    EpdItem(
        id="epd_insulation_cellulose",
        material_key="insulation",
        name="Bio-Based Recycled Cellulose Insulation",
        manufacturer="Ecolite Middle East",
        registration_code="EPD-CELLULOSE-BIO",
        location="Dubai, UAE",
        unit="kg",
        gwp_ipcc=1.20,
        gwp_greet=1.38,
        gwp_defra=1.32,
        credit_alignment="Estidama SM-12/13/14, Al Sa'fat 702.01, LEED Raw Sourcing",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-cellulose"
    ),
    EpdItem(
        id="epd_block_std",
        material_key="blockwork",
        name="Hollow Concrete Masonry Blocks",
        manufacturer="Ducon Concrete Products",
        registration_code="EPD-CONCBLOCK-STD",
        location="Dubai, UAE",
        unit="m3",
        gwp_ipcc=220.0,
        gwp_greet=253.0,
        gwp_defra=242.0,
        credit_alignment="Al Sa'fat Local Materials",
        standards="ISO 14025",
        pdf_link="https://www.environdec.com/epd-block-std"
    ),
    EpdItem(
        id="epd_block_carboncure",
        material_key="blockwork",
        name="Carbon-Cured Concrete Blockwork",
        manufacturer="Transgulf Cement Products",
        registration_code="EPD-BLOCK-CARBONCURE",
        location="Jebel Ali, UAE",
        unit="m3",
        gwp_ipcc=140.0,
        gwp_greet=161.0,
        gwp_defra=154.0,
        credit_alignment="Estidama SM-13/14, Al Sa'fat 702.01, LEED EPD Opt 2",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-carbon-block"
    ),
    EpdItem(
        id="epd_asphalt_hma",
        material_key="asphalt_hma",
        name="Hot Mix Asphalt (HMA) Base Course",
        manufacturer="Bin Ghalib Paving",
        registration_code="EPD-ASPHALT-HMA",
        location="Sharjah, UAE",
        unit="tonne",
        gwp_ipcc=75.0,
        gwp_greet=93.75,
        gwp_defra=88.50,
        credit_alignment="Road Base Baseline",
        standards="ISO 14025",
        pdf_link="https://www.environdec.com/epd-hma"
    ),
    EpdItem(
        id="epd_asphalt_wma",
        material_key="asphalt_wma",
        name="Warm Mix Asphalt (WMA) with 40% RAP",
        manufacturer="National Road Contracting",
        registration_code="EPD-ASPHALT-WMA-RAP",
        location="Jebel Ali, UAE",
        unit="tonne",
        gwp_ipcc=42.0,
        gwp_greet=52.50,
        gwp_defra=49.56,
        credit_alignment="Al Sa'fat 702.01/02, LEED EPD Opt 2",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-wma-rap"
    ),
    EpdItem(
        id="epd_asphalt_cma",
        material_key="asphalt_cma",
        name="Cold Mix Asphalt (CMA) Bitumen Emulsion",
        manufacturer="Emirates Road Materials",
        registration_code="EPD-ASPHALT-CMA-RAP",
        location="Fujairah, UAE",
        unit="tonne",
        gwp_ipcc=20.0,
        gwp_greet=25.00,
        gwp_defra=23.60,
        credit_alignment="Estidama SM-12/13, LEED Whole-Building LCA",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-cma-rap"
    ),
    EpdItem(
        id="epd_soil_lime",
        material_key="soil_stabilizer",
        name="Hydrated Lime Binder (Soil Prep)",
        manufacturer="Astra Lime Company",
        registration_code="EPD-LIME-BINDER",
        location="Riyadh, Saudi Arabia",
        unit="kg",
        gwp_ipcc=1.10,
        gwp_greet=1.32,
        gwp_defra=1.23,
        credit_alignment="Chemical Binders Baseline",
        standards="ISO 14025",
        pdf_link="https://www.environdec.com/epd-lime"
    ),
    EpdItem(
        id="epd_soil_ggbs",
        material_key="soil_stabilizer",
        name="GGBS-Based Clay & Sand Soil Binder",
        manufacturer="Al Falah Ready Mix",
        registration_code="EPD-SOIL-GGBS",
        location="Dubai, UAE",
        unit="kg",
        gwp_ipcc=0.44,
        gwp_greet=0.53,
        gwp_defra=0.49,
        credit_alignment="Estidama SM-12/14, Al Sa'fat 702.01",
        standards="ISO 14025, EN 15804",
        pdf_link="https://www.environdec.com/epd-soil-ggbs"
    ),
    EpdItem(
        id="epd_soil_geogrid",
        material_key="soil_geogrid",
        name="TriAx Polypropylene Sand Stabilization Geogrid",
        manufacturer="Tensar Gulf",
        registration_code="EPD-TENSAR-PP-GEOGRID",
        location="Dubai, UAE",
        unit="m2",
        gwp_ipcc=3.00,
        gwp_greet=3.45,
        gwp_defra=3.30,
        credit_alignment="Estidama SM-12/14, LEED LCA Optimization",
        standards="ISO 14025, ISO 9001",
        pdf_link="https://www.tensar.ae/epd"
    )
]

CONVERSIONS = {
    "concrete": {"m3": 1.0, "m3.": 1.0},
    "rebar_steel": {"kg": 1.0, "t": 1000.0, "ton": 1000.0, "tonne": 1000.0, "tonnes": 1000.0},
    "gfrp_rebar": {"kg": 1.0, "t": 1000.0, "ton": 1000.0, "tonne": 1000.0, "tonnes": 1000.0},
    "structural_steel": {"kg": 1.0, "t": 1000.0, "ton": 1000.0, "tonne": 1000.0, "tonnes": 1000.0},
    "glass": {"kg": 1.0, "m2": 25.0, "sqm": 25.0},
    "insulation": {"kg": 1.0, "m2": 5.0, "sqm": 5.0},
    "blockwork": {"m3": 1.0, "m2": 0.20, "sqm": 0.20},
    "asphalt_hma": {"kg": 0.001, "t": 1.0, "ton": 1.0, "tonne": 1.0, "tonnes": 1.0, "m2": 0.12},
    "asphalt_wma": {"kg": 0.001, "t": 1.0, "ton": 1.0, "tonne": 1.0, "tonnes": 1.0, "m2": 0.12},
    "asphalt_cma": {"kg": 0.001, "t": 1.0, "ton": 1.0, "tonne": 1.0, "tonnes": 1.0, "m2": 0.12},
    "soil_stabilizer": {"kg": 1.0, "t": 1000.0, "ton": 1000.0, "tonne": 1000.0, "tonnes": 1000.0},
    "soil_geogrid": {"m2": 1.0, "sqm": 1.0}
}

# =====================================================================
# EPD REGISTRY ROUTER
# =====================================================================

@app.get("/api/epds", response_model=List[EpdItem])
def get_epds():
    local_epds = read_local_epds()
    registered = [EpdItem(**e) for e in local_epds]
    return DEFAULT_EPDS + registered

@app.post("/api/epds", response_model=EpdItem)
def register_epd(epd: EpdCreateInput):
    epd_id = f"epd_user_{uuid.uuid4().hex[:8]}"
    
    epd_data = epd.model_dump()
    epd_data["id"] = epd_id
    
    local_epds = read_local_epds()
    local_epds.append(epd_data)
    write_local_epds(local_epds)
    return EpdItem(**epd_data)

@app.post("/api/epds/upload-pdf")
async def upload_epd_pdf(project_id: Optional[str] = Query("sandbox"), file: UploadFile = File(...)):
    contents = await file.read()
    try:
        parsed_data = parse_epd_pdf(contents)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"PDF parsing and schema validation failed: {str(e)}")

    compliance_risk = False
    risk_message = "EPD carbon intensity is within project carbon limits."
    baseline_threshold = 0.0

    items_list = []
    if firebase_active and db is not None:
        try:
            doc = db.collection("projects").document(project_id).collection("data").document("items").get()
            if doc.exists:
                items_list = doc.to_dict().get("items", [])
        except Exception:
            pass

    if not items_list:
        local_data = read_local_projects_data()
        items_list = local_data.get(project_id, {}).get("items", [])

    matched_item = None
    for item in items_list:
        if item.get("material") == parsed_data["material_key"]:
            matched_item = item
            break

    if matched_item and matched_item.get("quantity", 0.0) > 0:
        baseline_threshold = matched_item.get("baseline_carbon_ipcc", 0.0) / matched_item.get("quantity", 1.0)
        if parsed_data["gwp_ipcc"] > baseline_threshold:
            compliance_risk = True
            risk_message = f"EPD GWP ({parsed_data['gwp_ipcc']:.1f} kg CO2e) exceeds active project baseline threshold of ({baseline_threshold:.1f} kg CO2e/{parsed_data['unit']})!"

    epd_id = f"epd_user_{uuid.uuid4().hex[:8]}"
    parsed_data["id"] = epd_id
    
    local_epds = read_local_epds()
    local_epds.append(parsed_data)
    write_local_epds(local_epds)

    return {
        "status": "success",
        "epd": parsed_data,
        "compliance_risk": compliance_risk,
        "risk_message": risk_message,
        "baseline_threshold": round(baseline_threshold, 2)
    }

@app.get("/api/epds/search", response_model=List[EpdItem])
def search_epds(q: str = Query("", description="Query keyword (manufacturer, code, or name)")):
    all_epds = get_epds()
    if not q:
        return all_epds
    
    q_low = q.lower().strip()
    matches = []
    for e in all_epds:
        if q_low in e.name.lower() or q_low in e.manufacturer.lower() or q_low in e.registration_code.lower():
            matches.append(e)
            
    if not matches:
        mock_item = EpdItem(
            id=f"epd_mock_{uuid.uuid4().hex[:6]}",
            material_key="concrete",
            name=f"EC3 Certified - {q} Green Product",
            manufacturer=f"{q} International",
            registration_code=f"EC3-REG-{uuid.uuid4().hex[:4].upper()}",
            location="Global Registry",
            unit="m3",
            gwp_ipcc=250.0,
            gwp_greet=290.0,
            gwp_defra=285.0,
            credit_alignment="LEED EPD Option 1, Estidama SM-14",
            standards="ISO 14025, EN 15804",
            pdf_link="https://buildingtransparency.org/ec3"
        )
        matches.append(mock_item)
    return matches

# =====================================================================
# PROCUREMENT ROUTER (BOQ Analysis)
# =====================================================================

def clean_code(code: str) -> str:
    return re.sub(r'[\s\-\.]', '', str(code)).upper().strip()

def validate_csi(code: str) -> bool:
    cleaned = clean_code(code)
    return bool(re.match(r'^\d{6}$', cleaned))

def validate_cesmm4(code: str) -> bool:
    cleaned = clean_code(code)
    return bool(re.match(r'^[A-Z]\d{1,3}$', cleaned))

def map_csi_to_material(code: str, desc: str) -> Optional[str]:
    cleaned = clean_code(code)
    desc_low = desc.lower()
    
    if not cleaned:
        return None
    
    if cleaned.startswith("31"):
        if "geotextile" in desc_low or "geogrid" in desc_low or "stabilization fabric" in desc_low:
            return "soil_geogrid"
        elif "lime" in desc_low or "binder" in desc_low or "chemical stabilize" in desc_low:
            return "soil_stabilizer"
        elif "dewatering" in desc_low or "pump" in desc_low:
            if "electric" in desc_low:
                return "dewatering_electric"
            else:
                return "dewatering_fuel"
    
    if cleaned.startswith("32"):
        if "cold mix" in desc_low or "cma" in desc_low or "emulsion" in desc_low:
            return "asphalt_cma"
        elif "warm mix" in desc_low or "wma" in desc_low or "foaming" in desc_low or "sasobit" in desc_low:
            return "asphalt_wma"
        elif "asphalt" in desc_low or "hma" in desc_low or "paving" in desc_low or "bitumen" in desc_low:
            return "asphalt_hma"
            
    if cleaned.startswith("03"):
        if "gfrp" in desc_low or "glass fiber" in desc_low or "composite rebar" in desc_low:
            return "gfrp_rebar"
        elif cleaned.startswith("032") or "rebar" in desc_low or "reinforce" in desc_low or "steel mesh" in desc_low:
            return "rebar_steel"
        else:
            return "concrete"
            
    if cleaned.startswith("04") or "block" in desc_low or "masonry" in desc_low:
        return "blockwork"
        
    if cleaned.startswith("05") or "structural steel" in desc_low or "steel beam" in desc_low or "framing" in desc_low:
        return "structural_steel"
        
    if cleaned.startswith("072") or "insulation" in desc_low or "thermal" in desc_low or "polyurethane" in desc_low:
        return "insulation"
        
    if cleaned.startswith("088") or "glazing" in desc_low or "glass" in desc_low or "window" in desc_low:
        return "glass"
        
    return None

def map_cesmm4_to_material(code: str, desc: str) -> Optional[str]:
    cleaned = clean_code(code)
    desc_low = desc.lower()
    
    if not cleaned:
        return None
    
    if cleaned.startswith("A") and ("dewatering" in desc_low or "pumping" in desc_low):
        if "electric" in desc_low:
            return "dewatering_electric"
        else:
            return "dewatering_fuel"
            
    if cleaned.startswith("B") or "asphalt" in desc_low:
        if "cold mix" in desc_low or "cma" in desc_low or "emulsion" in desc_low:
            return "asphalt_cma"
        elif "warm mix" in desc_low or "wma" in desc_low or "foaming" in desc_low or "sasobit" in desc_low:
            return "asphalt_wma"
        else:
            return "asphalt_hma"
            
    if cleaned.startswith("C"):
        if "geotextile" in desc_low or "geogrid" in desc_low or "stabilization fabric" in desc_low:
            return "soil_geogrid"
        elif "lime" in desc_low or "binder" in desc_low or "stabilize" in desc_low:
            return "soil_stabilizer"
    
    if cleaned.startswith("F") or "concrete" in desc_low:
        return "concrete"
        
    if cleaned.startswith("G") or "reinforcement" in desc_low:
        if "gfrp" in desc_low or "glass fiber" in desc_low or "composite rebar" in desc_low:
            return "gfrp_rebar"
        else:
            return "rebar_steel"
        
    if cleaned.startswith("H") or "steelwork" in desc_low:
        return "structural_steel"
        
    if cleaned.startswith("U") or "block" in desc_low or "masonry" in desc_low:
        return "blockwork"
        
    if cleaned.startswith("V") and ("insulation" in desc_low or "thermal" in desc_low):
        return "insulation"
        
    if cleaned.startswith("W") or "glass" in desc_low or "glazing" in desc_low:
        return "glass"
        
    return None

@app.post("/api/procurement/analyze", response_model=AnalyzeBOQResponse)
async def analyze_boq(
    file: UploadFile = File(...),
    standard: str = Query("CSI", description="BOQ code classification standard. Choose 'CSI' or 'CESMM4'."),
    project_type: str = Query("building", description="Project type: 'building', 'pavement', 'bridge', or 'miscellaneous'")
):
    if standard not in ["CSI", "CESMM4"]:
        raise HTTPException(status_code=400, detail="Invalid standard. Must be 'CSI' or 'CESMM4'.")
    if project_type not in ["building", "pavement", "bridge", "miscellaneous"]:
        raise HTTPException(status_code=400, detail="Invalid project type.")
        
    contents = await file.read()
    try:
        decoded = contents.decode("utf-8")
    except UnicodeDecodeError:
        try:
            decoded = contents.decode("latin-1")
        except Exception:
            raise HTTPException(status_code=400, detail="Unable to decode CSV file.")

    reader = csv.reader(io.StringIO(decoded))
    rows = list(reader)
    
    if not rows:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        
    header_idx = -1
    for i, r in enumerate(rows[:5]):
        text_row = [str(cell).lower().strip() for cell in r]
        if any(h in text_row for h in ["code", "item", "description", "qty", "quantity", "rate", "price", "amount"]):
            header_idx = i
            break
            
    if header_idx == -1:
        header_idx = 0
        
    headers = [str(h).lower().strip() for h in rows[header_idx]]
    data_rows = rows[header_idx + 1:]
    
    col_mapping = {}
    for i, h in enumerate(headers):
        if "code" in h or "item" in h or h == "no" or h == "item no" or h == "id":
            if "code" not in col_mapping: col_mapping["code"] = i
        elif "desc" in h:
            col_mapping["desc"] = i
        elif "unit" in h:
            col_mapping["unit"] = i
        elif "qty" in h or "quantity" in h:
            col_mapping["qty"] = i
        elif "rate" in h or "price" in h:
            col_mapping["rate"] = i
        elif "amount" in h or "total" in h:
            col_mapping["amount"] = i
            
    code_col = col_mapping.get("code", 0)
    desc_col = col_mapping.get("desc", 1 if len(headers) > 1 else 0)
    unit_col = col_mapping.get("unit", 2 if len(headers) > 2 else 0)
    qty_col = col_mapping.get("qty", 3 if len(headers) > 3 else 0)
    rate_col = col_mapping.get("rate", 4 if len(headers) > 4 else 0)
    amount_col = col_mapping.get("amount", 5 if len(headers) > 5 else 0)

    analyzed_items = []
    
    total_baseline_cost = 0.0
    total_optimized_cost = 0.0
    
    total_baseline_carbon_ipcc = 0.0
    total_optimized_carbon_ipcc = 0.0
    total_baseline_carbon_greet = 0.0
    total_optimized_carbon_greet = 0.0
    total_baseline_carbon_defra = 0.0
    total_optimized_carbon_defra = 0.0
    
    valid_row_count = 0
    
    for row_idx, r in enumerate(data_rows):
        if not r or len(r) <= max(code_col, desc_col):
            continue
            
        raw_code = r[code_col].strip()
        raw_desc = r[desc_col].strip()
        
        if not raw_code or not raw_desc:
            continue
            
        try:
            qty_str = r[qty_col].replace(",", "").strip() if qty_col < len(r) else "0"
            qty = float(qty_str) if qty_str else 0.0
        except ValueError:
            qty = 0.0
            
        try:
            rate_str = r[rate_col].replace(",", "").strip() if rate_col < len(r) else "0"
            rate = float(rate_str) if rate_str else 0.0
        except ValueError:
            rate = 0.0
            
        amount = qty * rate
        
        is_valid = False
        if standard == "CSI":
            is_valid = validate_csi(raw_code)
            material_type = map_csi_to_material(raw_code, raw_desc)
        else:
            is_valid = validate_cesmm4(raw_code)
            material_type = map_cesmm4_to_material(raw_code, raw_desc)
            
        if not material_type:
            desc_lower = raw_desc.lower()
            if "gfrp" in desc_lower or "glass fiber" in desc_lower:
                material_type = "gfrp_rebar"
            elif "concrete" in desc_lower and "block" not in desc_lower:
                material_type = "concrete"
            elif "rebar" in desc_lower or "reinforc" in desc_lower:
                material_type = "rebar_steel"
            elif "steel" in desc_lower and ("beam" in desc_lower or "column" in desc_lower or "structural" in desc_lower):
                material_type = "structural_steel"
            elif "glass" in desc_lower or "glazing" in desc_lower:
                material_type = "glass"
            elif "insulation" in desc_lower or "thermal" in desc_lower:
                material_type = "insulation"
            elif "block" in desc_lower or "masonry" in desc_lower:
                material_type = "blockwork"
            elif "cold mix" in desc_lower or "cma" in desc_lower:
                material_type = "asphalt_cma"
            elif "warm mix" in desc_lower or "wma" in desc_lower:
                material_type = "asphalt_wma"
            elif "asphalt" in desc_lower or "hma" in desc_lower or "paving" in desc_lower or "bitumen" in desc_lower:
                material_type = "asphalt_hma"
            elif "geotextile" in desc_lower or "geogrid" in desc_lower:
                material_type = "soil_geogrid"
            elif "lime" in desc_lower or "cement stabilize" in desc_lower:
                material_type = "soil_stabilizer"
            elif "dewatering" in desc_lower or "pumping" in desc_lower:
                material_type = "dewatering_electric" if "electric" in desc_lower else "dewatering_fuel"

        if not material_type:
            continue
            
        if project_type == "building" and material_type in ["asphalt_hma", "asphalt_wma", "asphalt_cma"]:
            continue
        if project_type in ["pavement", "bridge"] and material_type in ["glass", "insulation", "blockwork"]:
            continue

        valid_row_count += 1
        raw_unit = r[unit_col].strip().lower() if unit_col < len(r) else "unit"
        
        conv_factor = 1.0
        unit_map = CONVERSIONS.get(material_type, {})
        for u_key, u_val in unit_map.items():
            if u_key in raw_unit:
                conv_factor = u_val
                break
                
        base_quantity = qty * conv_factor
        
        f_ipcc_b, f_ipcc_o = 0.0, 0.0
        f_greet_b, f_greet_o = 0.0, 0.0
        f_defra_b, f_defra_o = 0.0, 0.0
        cost_mult = 1.0
        
        if material_type == "concrete":
            f_ipcc_b, f_ipcc_o = 350.0, 112.0
            f_greet_b, f_greet_o = 413.0, 132.0
            f_defra_b, f_defra_o = 402.5, 128.8
            cost_mult = 0.98
        elif material_type == "rebar_steel":
            f_ipcc_b, f_ipcc_o = 2.20, 0.70
            f_greet_b, f_greet_o = 2.68, 0.85
            f_defra_b, f_defra_o = 2.46, 0.78
            cost_mult = 1.05
        elif material_type == "gfrp_rebar":
            f_ipcc_b, f_ipcc_o = 2.20, 0.30
            f_greet_b, f_greet_o = 2.68, 0.35
            f_defra_b, f_defra_o = 2.46, 0.33
            cost_mult = 1.45
        elif material_type == "structural_steel":
            f_ipcc_b, f_ipcc_o = 2.20, 0.90
            f_greet_b, f_greet_o = 2.68, 1.10
            f_defra_b, f_defra_o = 2.46, 1.01
            cost_mult = 1.08
        elif material_type == "glass":
            f_ipcc_b, f_ipcc_o = 1.40, 1.20
            f_greet_b, f_greet_o = 1.61, 1.38
            f_defra_b, f_defra_o = 1.54, 1.32
            cost_mult = 1.12
        elif material_type == "insulation":
            f_ipcc_b, f_ipcc_o = 4.50, 1.20
            f_greet_b, f_greet_o = 5.18, 1.38
            f_defra_b, f_defra_o = 4.95, 1.32
            cost_mult = 0.95
        elif material_type == "blockwork":
            f_ipcc_b, f_ipcc_o = 220.0, 140.0
            f_greet_b, f_greet_o = 253.0, 161.0
            f_defra_b, f_defra_o = 242.0, 154.0
            cost_mult = 1.04
        elif material_type == "asphalt_hma":
            f_ipcc_b, f_ipcc_o = 75.0, 52.0
            f_greet_b, f_greet_o = 93.75, 65.0
            f_defra_b, f_defra_o = 88.50, 61.36
            cost_mult = 0.95
        elif material_type == "asphalt_wma":
            f_ipcc_b, f_ipcc_o = 75.0, 42.0
            f_greet_b, f_greet_o = 93.75, 52.50
            f_defra_b, f_defra_o = 88.50, 49.56
            cost_mult = 0.98
        elif material_type == "asphalt_cma":
            f_ipcc_b, f_ipcc_o = 75.0, 20.0
            f_greet_b, f_greet_o = 93.75, 25.00
            f_defra_b, f_defra_o = 88.50, 23.60
            cost_mult = 0.92
        elif material_type == "soil_stabilizer":
            f_ipcc_b, f_ipcc_o = 1.10, 0.44
            f_greet_b, f_greet_o = 1.32, 0.53
            f_defra_b, f_defra_o = 1.23, 0.49
            cost_mult = 0.90
        elif material_type == "soil_geogrid":
            f_ipcc_b, f_ipcc_o = 22.0, 3.00
            f_greet_b, f_greet_o = 26.4, 3.45
            f_defra_b, f_defra_o = 24.6, 3.30
            cost_mult = 0.75
        elif material_type == "dewatering_fuel":
            f_ipcc_b, f_ipcc_o = 2.68, 2.68
            f_greet_b, f_greet_o = 3.27, 3.27
            f_defra_b, f_defra_o = 3.29, 3.29
            cost_mult = 1.0
        elif material_type == "dewatering_electric":
            f_ipcc_b, f_ipcc_o = 0.41, 0.41
            f_greet_b, f_greet_o = 0.48, 0.48
            f_defra_b, f_defra_o = 0.48, 0.48
            cost_mult = 1.0
            
        item_b_ipcc = base_quantity * f_ipcc_b
        item_o_ipcc = base_quantity * f_ipcc_o
        item_b_greet = base_quantity * f_greet_b
        item_o_greet = base_quantity * f_greet_o
        item_b_defra = base_quantity * f_defra_b
        item_o_defra = base_quantity * f_defra_o
        
        item_baseline_rate = rate
        item_optimized_rate = rate * cost_mult
        
        item_baseline_amount = amount
        item_optimized_amount = qty * item_optimized_rate
        
        risk_level = "Low"
        risk_explanation = ""
        
        if material_type in ["concrete", "soil_stabilizer"]:
            risk_level = "Medium"
            risk_explanation = "High cementitious content triggers carbon taxation and local supply chain limitations. Substitutions with local GGBS/fly ash are recommended to prevent regulatory delays."
        elif material_type in ["rebar_steel", "structural_steel"]:
            risk_level = "High"
            risk_explanation = "Blast Furnace imported steel sections are subject to coking-coal price shocks, shipping lanes congestion, and carbon tariffs. Switching to GCC recycled EAF steel secures local supplies."
        elif material_type == "gfrp_rebar":
            risk_level = "Medium"
            risk_explanation = "GFRP rebars require specific structural engineering validation. Local production (Mateenbar UAE) offers steady lead times, bypassing international supply chain blockages."
        elif material_type in ["asphalt_hma", "asphalt_wma", "asphalt_cma"]:
            risk_level = "High"
            risk_explanation = "Hot asphalt placements are heavily constrained by municipal summer laying prohibitions. RAP content additions and cold mix emulsions secure compliance and stabilize materials pricing."
        elif material_type == "soil_geogrid":
            risk_level = "Low"
            risk_explanation = "Tensar geogrid systems are manufactured regionally. Stable lead times and significant structural aggregate savings mitigate site layout schedule risks."
        elif material_type in ["dewatering_fuel", "dewatering_electric"]:
            risk_level = "High" if material_type == "dewatering_fuel" else "Medium"
            risk_explanation = "Diesel generator fuel pricing is volatile. Direct fuel storage on-site carries environmental leak risks. Connecting to the electrical grid lowers operational volatility and complies with Estidama and Al Sa'fat scopes."
            
        analyzed_items.append(
            SubstitutionItem(
                id=f"item_{row_idx}",
                code=raw_code,
                description=raw_desc,
                material=material_type,
                quantity=qty,
                unit=raw_unit,
                baseline_rate=item_baseline_rate,
                optimized_rate=item_optimized_rate,
                baseline_amount=item_baseline_amount,
                optimized_amount=item_optimized_amount,
                baseline_carbon=item_b_ipcc,
                optimized_carbon=item_o_ipcc,
                baseline_carbon_ipcc=item_b_ipcc,
                optimized_carbon_ipcc=item_o_ipcc,
                baseline_carbon_greet=item_b_greet,
                optimized_carbon_greet=item_o_greet,
                baseline_carbon_defra=item_b_defra,
                optimized_carbon_defra=item_o_defra,
                substituted=True,
                risk_level=risk_level,
                risk_explanation=risk_explanation,
                code_valid=is_valid
            )
        )
        
        total_baseline_cost += item_baseline_amount
        total_optimized_cost += item_optimized_amount
        
        total_baseline_carbon_ipcc += item_b_ipcc
        total_optimized_carbon_ipcc += item_o_ipcc
        total_baseline_carbon_greet += item_b_greet
        total_optimized_carbon_greet += item_o_greet
        total_baseline_carbon_defra += item_b_defra
        total_optimized_carbon_defra += item_o_defra

    saved_carbon_t = (total_baseline_carbon_ipcc - total_optimized_carbon_ipcc) / 1000.0
    saved_cost = total_baseline_cost - total_optimized_cost
    
    summary = (
        f"{project_type.capitalize()} BOQ containing {valid_row_count} relevant items successfully analyzed. "
        f"IPCC Baseline Carbon is {total_baseline_carbon_ipcc/1000.0:.2f} tCO2e. Substitutions offer potential savings of "
        f"{saved_carbon_t:.2f} tCO2e ({((total_baseline_carbon_ipcc-total_optimized_carbon_ipcc)/total_baseline_carbon_ipcc*100.0 if total_baseline_carbon_ipcc > 0 else 0):.1f}% reduction) "
        f"with a Net CapEx saving of AED {saved_cost:,.2f}."
    )

    return AnalyzeBOQResponse(
        standard_active=standard,
        project_type=project_type,
        items=analyzed_items,
        total_baseline_cost=total_baseline_cost,
        total_optimized_cost=total_optimized_cost,
        total_baseline_carbon_ipcc=total_baseline_carbon_ipcc,
        total_optimized_carbon_ipcc=total_optimized_carbon_ipcc,
        total_baseline_carbon_greet=total_baseline_carbon_greet,
        total_optimized_carbon_greet=total_optimized_carbon_greet,
        total_baseline_carbon_defra=total_baseline_carbon_defra,
        total_optimized_carbon_defra=total_optimized_carbon_defra,
        summary=summary
    )

# =====================================================================
# EXECUTION ROUTER (Concrete, Asphalt, and Geotechnical Planners)
# =====================================================================

@app.post("/api/execution/optimize", response_model=ExecutionResponse)
def optimize_execution(inputs: ExecutionInput):
    carbon_comparison = {
        "ipcc": {"baseline": 0.0, "optimized": 0.0},
        "greet": {"baseline": 0.0, "optimized": 0.0},
        "defra": {"baseline": 0.0, "optimized": 0.0}
    }
    
    concrete_results = None
    asphalt_results = None
    geotech_results = None
    
    # -----------------------------------------------------------------
    # CEMENT CONCRETE CALCULATION PANEL
    # -----------------------------------------------------------------
    if inputs.mix_category == "concrete":
        fresh_temp_uncooled = inputs.ambient_temp + (3.0 if inputs.placement_time == "Day" else -2.0)
        fresh_temp_uncooled = max(25.0, fresh_temp_uncooled)
        
        ice_required = 0.0
        fresh_temp_cooled = fresh_temp_uncooled
        
        if fresh_temp_uncooled > 30.0:
            needed_cooling = fresh_temp_uncooled - 28.0
            ice_required = min(60.0, max(0.0, needed_cooling / 0.08))
            fresh_temp_cooled = fresh_temp_uncooled - (ice_required * 0.08)
            
        base_heat_rise = 48.0
        if inputs.use_custom_mix:
            total_cem = (inputs.cement_kg or 0.0) + (inputs.ggbs_kg or 0.0) + (inputs.fly_ash_kg or 0.0) + (inputs.silica_fume_kg or 0.0)
            replacement_ratio = ((inputs.ggbs_kg or 0.0) + (inputs.fly_ash_kg or 0.0) + (inputs.silica_fume_kg or 0.0)) / (total_cem + 1e-6)
            base_heat_rise = 48.0 * (1.0 - replacement_ratio * 0.45)
        else:
            if inputs.cement_blend == "30_GGBS":
                base_heat_rise = 40.8
            elif inputs.cement_blend == "70_GGBS":
                base_heat_rise = 26.4
            
        thermal_mass_factor = min(1.0, 0.45 + 0.55 * (inputs.pour_volume / 250.0)) if inputs.pour_volume > 0 else 0.5
        actual_heat_rise = base_heat_rise * thermal_mass_factor
        
        peak_core_temp = fresh_temp_cooled + actual_heat_rise
        temp_differential = peak_core_temp - inputs.ambient_temp
        
        if peak_core_temp > 70.0 or (temp_differential > 20.0 and inputs.pour_volume > 30):
            thermal_risk = "High"
        elif peak_core_temp > 65.0 or (temp_differential > 15.0 and inputs.pour_volume > 30):
            thermal_risk = "Medium"
        else:
            thermal_risk = "Low"
            
        tc = fresh_temp_cooled
        ta = inputs.ambient_temp
        r = inputs.humidity / 100.0
        wind_speed_assumed = 15.0
        
        term_concrete = (tc + 18.0) ** 2.5
        term_air = (ta + 18.0) ** 2.5
        evap_rate = 5.0 * (term_concrete - (r * term_air)) * (1.0 + 0.224 * wind_speed_assumed) * 1e-6
        evap_rate = max(0.0, evap_rate)
        
        shrinkage_risk = "High" if evap_rate > 0.5 else ("Medium" if evap_rate > 0.2 else "Low")
        
        admix_type = "None"
        admix_dosage = 0.0
        if inputs.ambient_temp > 35.0:
            admix_type = "ASTM C494 Type G (Retarding & Superplasticizing)"
            admix_dosage = 1.5
        elif inputs.ambient_temp > 28.0:
            admix_type = "ASTM C494 Type D (Water-reducing & Retarding)"
            admix_dosage = 1.0
            
        recs = []
        if inputs.ambient_temp > 32.0:
            recs.append("FRESH CONCRETE LIMIT EXCEEDED: Placement temperature > 32°C. Pre-cooling is mandatory.")
        if ice_required > 0:
            recs.append(f"ICE COOLING: Add {ice_required:.1f} kg/m³ of flaked ice to drop fresh temperature to 28°C.")
        if inputs.cement_blend == "OPC" and inputs.pour_volume > 45:
            recs.append("HIGH CORE TEMPERATURE WARNING: Pure OPC mix generates excessive hydration heat. Substitute with 70% GGBS.")
        if shrinkage_risk == "High":
            recs.append("PLASTIC SHRINKAGE WARNING: Evaporation rate > 0.5 kg/m²/h. Apply fog curing immediately after finishing.")
            
        hourly_profile = []
        for h in range(24):
            angle = (h - 4) * (2.0 * math.pi / 24.0)
            h_temp = max(15.0, inputs.ambient_temp - 6.0 * math.cos(angle))
            h_hum = min(95.0, max(5.0, inputs.humidity + 20.0 * math.cos(angle)))
            h_evap = 5.0 * (term_concrete - ((h_hum / 100.0) * (h_temp + 18.0) ** 2.5)) * (1.0 + 0.224 * wind_speed_assumed) * 1e-6
            h_evap = max(0.0, h_evap)
            hourly_profile.append(
                HourProfile(
                    hour=f"{h:02d}:00",
                    temp=round(h_temp, 1),
                    humidity=round(h_hum, 0),
                    evaporation_rate=round(h_evap, 2),
                    suitability="Critical" if h_temp > 40.0 or h_evap > 1.0 else ("Caution" if h_temp > 32.0 or h_evap > 0.5 else "Optimal")
                )
            )
            
        concrete_results = ConcreteResults(
            thermal_cracking_risk=thermal_risk,
            plastic_shrinkage_risk=shrinkage_risk,
            fresh_concrete_temp_uncooled=round(fresh_temp_uncooled, 1),
            fresh_concrete_temp_cooled=round(fresh_temp_cooled, 1),
            peak_core_temp=round(peak_core_temp, 1),
            temp_differential=round(temp_differential, 1),
            evaporation_rate=round(evap_rate, 2),
            ice_required_kg_per_m3=round(ice_required, 1),
            admixture_type=admix_type,
            admixture_dosage_percent=admix_dosage,
            hourly_profile=hourly_profile,
            recommendations=recs
        )
        
        vol = inputs.pour_volume if inputs.pour_volume > 0 else 1.0
        
        if inputs.use_custom_mix:
            # Baseline custom mix proportions (100% Portland OPC, 380kg/m3)
            # IPCC: 380*0.85 + 165*0.0003 + 1100*0.008 + 700*0.005 + 4*1.5 = 341.35 kg/m3
            # GREET: 380*0.95 + 165*0.0004 + 1100*0.010 + 700*0.006 + 4*1.8 = 383.47 kg/m3
            # DEFRA: 380*0.92 + 165*0.0004 + 1100*0.009 + 700*0.006 + 4*1.7 = 370.57 kg/m3
            carbon_comparison["ipcc"]["baseline"] = vol * 341.35
            carbon_comparison["greet"]["baseline"] = vol * 383.47
            carbon_comparison["defra"]["baseline"] = vol * 370.57
            
            # Optimized custom mix proportions
            cem = inputs.cement_kg if inputs.cement_kg is not None else 380.0
            ggbs = inputs.ggbs_kg if inputs.ggbs_kg is not None else 0.0
            fly_ash = inputs.fly_ash_kg if inputs.fly_ash_kg is not None else 0.0
            silica_fume = inputs.silica_fume_kg if inputs.silica_fume_kg is not None else 0.0
            water = inputs.water_kg if inputs.water_kg is not None else 165.0
            coarse = inputs.coarse_aggregate_kg if inputs.coarse_aggregate_kg is not None else 1100.0
            fine = inputs.fine_aggregate_kg if inputs.fine_aggregate_kg is not None else 700.0
            admix = inputs.admixture_kg if inputs.admixture_kg is not None else 4.0
            co2_min = inputs.co2_mineralized_kg if inputs.co2_mineralized_kg is not None else 0.0
            rca_ratio = inputs.recycled_aggregate_ratio if inputs.recycled_aggregate_ratio is not None else 0.0
            
            opt_ipcc = (cem*0.85 + ggbs*0.08 + fly_ash*0.015 + silica_fume*0.02 + water*0.0003 + 
                        coarse*(1.0 - rca_ratio)*0.008 + fine*0.005 + admix*1.5 - co2_min*1.0)
            
            opt_greet = (cem*0.95 + ggbs*0.10 + fly_ash*0.02 + silica_fume*0.025 + water*0.0004 + 
                         coarse*(1.0 - rca_ratio)*0.010 + fine*0.006 + admix*1.8 - co2_min*1.18)
                         
            opt_defra = (cem*0.92 + ggbs*0.09 + fly_ash*0.018 + silica_fume*0.022 + water*0.0004 + 
                         coarse*(1.0 - rca_ratio)*0.009 + fine*0.006 + admix*1.7 - co2_min*1.15)
                         
            # Plant efficiency
            plant_mult = 0.95 if inputs.plant_type_concrete == "wet" else 1.0
            opt_ipcc *= plant_mult
            opt_greet *= plant_mult
            opt_defra *= plant_mult
            
            carbon_comparison["ipcc"]["optimized"] = vol * max(30.0, opt_ipcc)
            carbon_comparison["greet"]["optimized"] = vol * max(35.0, opt_greet)
            carbon_comparison["defra"]["optimized"] = vol * max(34.0, opt_defra)
        else:
            carbon_comparison["ipcc"]["baseline"] = vol * 350.0
            carbon_comparison["greet"]["baseline"] = vol * 413.0
            carbon_comparison["defra"]["baseline"] = vol * 402.5
            
            b_mult = 1.0
            if inputs.cement_blend == "30_GGBS":
                b_mult = 0.85
            elif inputs.cement_blend == "70_GGBS":
                b_mult = 0.40
                
            rca_mult = 1.0 - (inputs.recycled_aggregate_ratio * 0.20)
            plant_mult = 0.95 if inputs.plant_type_concrete == "wet" else 1.0
            co2_mineralization = 15.0 if inputs.carbon_curing else 0.0
            
            opt_ipcc = max(30.0, (350.0 * b_mult * rca_mult * plant_mult) - co2_mineralization)
            opt_greet = max(35.0, (413.0 * b_mult * rca_mult * plant_mult) - (co2_mineralization * 1.18))
            opt_defra = max(34.0, (402.5 * b_mult * rca_mult * plant_mult) - (co2_mineralization * 1.15))
            
            carbon_comparison["ipcc"]["optimized"] = vol * opt_ipcc
            carbon_comparison["greet"]["optimized"] = vol * opt_greet
            carbon_comparison["defra"]["optimized"] = vol * opt_defra

    # -----------------------------------------------------------------
    # ASPHALT PAVEMENT CALCULATION PANEL
    # -----------------------------------------------------------------
    elif inputs.mix_category == "asphalt":
        rolling_limit = 85.0
        if inputs.asphalt_type == "WMA":
            rolling_limit = 72.0
        elif inputs.asphalt_type == "CMA":
            rolling_limit = 25.0
            
        lay_temp = inputs.lay_temp
        if inputs.asphalt_type == "WMA":
            lay_temp = min(130.0, lay_temp)
        elif inputs.asphalt_type == "CMA":
            lay_temp = inputs.ambient_temp
            
        cooling_profile = []
        minutes = 0
        current_temp = lay_temp
        cooling_profile.append(AsphaltCoolingStep(minute=0, temperature=round(current_temp, 1)))
        
        wind_mps = inputs.wind_speed / 3.6
        hc = 5.0 + 3.4 * wind_mps
        emissivity = 0.90
        stef_boltz = 5.67e-8
        mass_m2 = 120.0
        cp = 920.0
        
        limit_reached_min = 999
        while minutes < 60:
            minutes += 1
            if inputs.asphalt_type == "CMA":
                current_temp = inputs.ambient_temp
            else:
                temp_kelvin = current_temp + 273.15
                amb_kelvin = inputs.ambient_temp + 273.15
                q_conv = hc * (current_temp - inputs.ambient_temp)
                q_rad = emissivity * stef_boltz * (temp_kelvin**4 - amb_kelvin**4)
                total_loss_j = (q_conv + q_rad) * 60.0
                temp_drop = total_loss_j / (mass_m2 * cp)
                current_temp -= temp_drop
                current_temp = max(inputs.ambient_temp, current_temp)
                
            cooling_profile.append(AsphaltCoolingStep(minute=minutes, temperature=round(current_temp, 1)))
            
            if current_temp <= rolling_limit and limit_reached_min == 999:
                limit_reached_min = minutes
                
        if limit_reached_min == 999:
            limit_reached_min = 60
            
        recs = []
        if inputs.asphalt_type == "HMA" and inputs.ambient_temp > 40.0:
            recs.append("HIGH TEMPERATURE HEATING PENALTY: Heating HMA to 160°C in summer has high emissions. Switch to WMA or CMA.")
        if inputs.asphalt_type == "CMA":
            recs.append("COLD MIX CURING SCHEDULE: Cold Mix uses bitumen emulsion. No temperature window limit, but cure for 24h.")
        else:
            recs.append(f"COMPACTION WINDOW: Rolling must complete in {limit_reached_min} minutes before dropping below {rolling_limit}°C.")
            
        if inputs.wind_speed > 25.0 and inputs.asphalt_type == "HMA":
            recs.append("WIND CHILL ALERT: High winds speed up cooling. Suggest WMA foaming to expand compaction window.")
            
        asphalt_results = AsphaltResults(
            compaction_window_minutes=limit_reached_min,
            critical_compaction_limit_temp=rolling_limit,
            cooling_profile=cooling_profile[:31],
            baseline_energy_intensity="75 Liters diesel / tonne HMA batching",
            optimized_energy_intensity="52 Liters diesel / tonne WMA drum plant with 40% RAP",
            recommendations=recs
        )
        
        tonnes = 100.0
        carbon_comparison["ipcc"]["baseline"] = tonnes * 75.0
        carbon_comparison["greet"]["baseline"] = tonnes * 93.75
        carbon_comparison["defra"]["baseline"] = tonnes * 88.50
        
        base_gwp_ipcc = 75.0
        if inputs.asphalt_type == "WMA":
            base_gwp_ipcc = 55.0
        elif inputs.asphalt_type == "CMA":
            base_gwp_ipcc = 20.0
            
        rap_mult = 1.0 - (inputs.rap_ratio * 0.8)
        plant_mult = 0.90 if inputs.plant_type_asphalt == "drum" else 1.0
        tech_mult = 0.95 if (inputs.asphalt_type == "WMA" and inputs.wma_tech == "foaming") else 1.0
        
        opt_ipcc = max(10.0, base_gwp_ipcc * rap_mult * plant_mult * tech_mult)
        opt_greet = max(12.5, opt_ipcc * 1.25)
        opt_defra = max(11.8, opt_ipcc * 1.18)
        
        carbon_comparison["ipcc"]["optimized"] = tonnes * opt_ipcc
        carbon_comparison["greet"]["optimized"] = tonnes * opt_greet
        carbon_comparison["defra"]["optimized"] = tonnes * opt_defra

    # -----------------------------------------------------------------
    # GEOTECHNICAL SOIL PLANNER & DEWATERING
    # -----------------------------------------------------------------
    elif inputs.mix_category == "geotech":
        vol = inputs.stabilization_area * inputs.stabilization_depth
        soil_mass = vol * 1.8
        
        binder_dosage = 0.05
        binder_req = soil_mass * binder_dosage
        
        geogrid_m2 = inputs.stabilization_area * 1.15
        geogrid_sheets = math.ceil(geogrid_m2 / 75.0)
        
        dewatering_kwh = inputs.dewatering_power_kw * 24.0 * inputs.dewatering_duration_days
        dewatering_consumption = dewatering_kwh
        dewatering_unit = "kWh"
        
        recs = []
        if inputs.stabilization_type == "lime":
            recs.append("HIGH BINDER EMISSIONS: Lime stabilization has a high GWP. Replace with GGBS or Tensar geogrids.")
        elif inputs.stabilization_type == "geogrid":
            recs.append("ZERO-BINDER CONFIRMED: Polymer geogrids mechanically lock sand, saving 100% of chemical binder GWP.")
            
        if inputs.dewatering_energy_source == "diesel":
            diesel_liters = dewatering_kwh * 0.27
            dewatering_consumption = diesel_liters
            dewatering_unit = "Liters"
            recs.append("DIESEL SCOPE 1 PENALTY: Dewatering via diesel generators has high direct emissions. Switch to grid power.")
        else:
            recs.append("GRID POWER ACTIVE: Powering dewatering pumps via the UAE utility grid reduces dewatering GWP by 60%.")
            
        geotech_results = GeotechResults(
            soil_mass_tonnes=round(soil_mass, 1),
            binder_required_tonnes=round(binder_req, 2) if inputs.stabilization_type != "geogrid" else 0.0,
            geogrid_sheets_required=float(geogrid_sheets) if inputs.stabilization_type == "geogrid" else 0.0,
            dewatering_consumption=round(dewatering_consumption, 1),
            dewatering_energy_unit=dewatering_unit,
            recommendations=recs
        )
        
        b_lime_kg = binder_req * 1000.0
        b_diesel_l = dewatering_kwh * 0.27
        
        carbon_comparison["ipcc"]["baseline"] = (b_lime_kg * 1.10) + (b_diesel_l * 2.68)
        carbon_comparison["greet"]["baseline"] = (b_lime_kg * 1.32) + (b_diesel_l * 3.27)
        carbon_comparison["defra"]["baseline"] = (b_lime_kg * 1.23) + (b_diesel_l * 3.29)
        
        opt_binder_gwp_ipcc = 0.0
        opt_binder_gwp_greet = 0.0
        opt_binder_gwp_defra = 0.0
        
        if inputs.stabilization_type == "ggbs":
            opt_binder_gwp_ipcc = b_lime_kg * 0.44
            opt_binder_gwp_greet = b_lime_kg * 0.53
            opt_binder_gwp_defra = b_lime_kg * 0.49
        elif inputs.stabilization_type == "geogrid":
            opt_binder_gwp_ipcc = geogrid_m2 * 3.0
            opt_binder_gwp_greet = geogrid_m2 * 3.45
            opt_binder_gwp_defra = geogrid_m2 * 3.30
        else:
            opt_binder_gwp_ipcc = b_lime_kg * 1.10
            opt_binder_gwp_greet = b_lime_kg * 1.32
            opt_binder_gwp_defra = b_lime_kg * 1.23
            
        opt_dewatering_gwp_ipcc = 0.0
        opt_dewatering_gwp_greet = 0.0
        opt_dewatering_gwp_defra = 0.0
        
        if inputs.dewatering_energy_source == "electric":
            opt_dewatering_gwp_ipcc = dewatering_kwh * 0.41
            opt_dewatering_gwp_greet = dewatering_kwh * 0.48
            opt_dewatering_gwp_defra = dewatering_kwh * 0.48
        else:
            opt_dewatering_gwp_ipcc = b_diesel_l * 2.68
            opt_dewatering_gwp_greet = b_diesel_l * 3.27
            opt_dewatering_gwp_defra = b_diesel_l * 3.29
            
        carbon_comparison["ipcc"]["optimized"] = opt_binder_gwp_ipcc + opt_dewatering_gwp_ipcc
        carbon_comparison["greet"]["optimized"] = opt_binder_gwp_greet + opt_dewatering_gwp_greet
        carbon_comparison["defra"]["optimized"] = opt_binder_gwp_defra + opt_dewatering_gwp_defra

    for model in ["ipcc", "greet", "defra"]:
        carbon_comparison[model]["baseline"] = round(carbon_comparison[model]["baseline"], 1)
        carbon_comparison[model]["optimized"] = round(carbon_comparison[model]["optimized"], 1)

    return ExecutionResponse(
        mix_category=inputs.mix_category,
        concrete_results=concrete_results,
        asphalt_results=asphalt_results,
        geotech_results=geotech_results,
        carbon_comparison=carbon_comparison
    )

# =====================================================================
# COMPLIANCE ROUTER (LCC and MRV Aggregator)
# =====================================================================

@app.post("/api/compliance/report", response_model=ComplianceResponse)
def generate_compliance_report(data: ComplianceInput):
    total_baseline_carbon_ipcc = 0.0
    total_optimized_carbon_ipcc = 0.0
    total_baseline_carbon_greet = 0.0
    total_optimized_carbon_greet = 0.0
    total_baseline_carbon_defra = 0.0
    total_optimized_carbon_defra = 0.0
    
    total_baseline_capex = 0.0
    total_optimized_capex = 0.0
    
    # EN 15978 Stages Matrix
    stages = {
        "ipcc": {
            "A1_A3": {"baseline": 0.0, "optimized": 0.0},
            "A4_A5": {"baseline": 0.0, "optimized": 0.0},
            "B1_B7": {"baseline": 0.0, "optimized": 0.0},
            "C1_C4": {"baseline": 0.0, "optimized": 0.0},
            "D": {"baseline": 0.0, "optimized": 0.0}
        },
        "greet": {
            "A1_A3": {"baseline": 0.0, "optimized": 0.0},
            "A4_A5": {"baseline": 0.0, "optimized": 0.0},
            "B1_B7": {"baseline": 0.0, "optimized": 0.0},
            "C1_C4": {"baseline": 0.0, "optimized": 0.0},
            "D": {"baseline": 0.0, "optimized": 0.0}
        },
        "defra": {
            "A1_A3": {"baseline": 0.0, "optimized": 0.0},
            "A4_A5": {"baseline": 0.0, "optimized": 0.0},
            "B1_B7": {"baseline": 0.0, "optimized": 0.0},
            "C1_C4": {"baseline": 0.0, "optimized": 0.0},
            "D": {"baseline": 0.0, "optimized": 0.0}
        }
    }
    
    # ---------------------------------------------------------
    # STAGE A1-A3: Product embodied GWP & Sourcing weights
    # ---------------------------------------------------------
    total_baseline_weight = 0.0
    total_optimized_weight = 0.0
    
    concrete_bas_ipcc = (data.concrete_volume or 120.0) * 341.35 if data.use_custom_mix else (data.concrete_volume or 120.0) * 350.0
    concrete_bas_greet = (data.concrete_volume or 120.0) * 383.47 if data.use_custom_mix else (data.concrete_volume or 120.0) * 413.0
    concrete_bas_defra = (data.concrete_volume or 120.0) * 370.57 if data.use_custom_mix else (data.concrete_volume or 120.0) * 402.5
    
    custom_ipcc_o = 112.0
    custom_greet_o = 132.0
    custom_defra_o = 128.8
    
    if data.use_custom_mix:
        cem = data.cement_kg if data.cement_kg is not None else 380.0
        ggbs = data.ggbs_kg if data.ggbs_kg is not None else 0.0
        fly_ash = data.fly_ash_kg if data.fly_ash_kg is not None else 0.0
        silica_fume = data.silica_fume_kg if data.silica_fume_kg is not None else 0.0
        water = data.water_kg if data.water_kg is not None else 165.0
        coarse = data.coarse_aggregate_kg if data.coarse_aggregate_kg is not None else 1100.0
        fine = data.fine_aggregate_kg if data.fine_aggregate_kg is not None else 700.0
        admix = data.admixture_kg if data.admixture_kg is not None else 4.0
        co2_min = data.co2_mineralized_kg if data.co2_mineralized_kg is not None else 0.0
        
        opt_rca = 0.2 if data.concrete_optimized else 0.0
        custom_ipcc_o = (cem*0.85 + ggbs*0.08 + fly_ash*0.015 + silica_fume*0.02 + water*0.0003 + 
                         coarse*(1.0 - opt_rca)*0.008 + fine*0.005 + admix*1.5 - co2_min*1.0)
        custom_greet_o = (cem*0.95 + ggbs*0.10 + fly_ash*0.02 + silica_fume*0.025 + water*0.0004 + 
                          coarse*(1.0 - opt_rca)*0.010 + fine*0.006 + admix*1.8 - co2_min*1.18)
        custom_defra_o = (cem*0.92 + ggbs*0.09 + fly_ash*0.018 + silica_fume*0.022 + water*0.0004 + 
                          coarse*(1.0 - opt_rca)*0.009 + fine*0.006 + admix*1.7 - co2_min*1.15)
        
        # Wet plant batching discount
        custom_ipcc_o *= 0.95
        custom_greet_o *= 0.95
        custom_defra_o *= 0.95
    else:
        b_mult = 0.40 if data.concrete_blend == "70_GGBS" else (0.85 if data.concrete_blend == "30_GGBS" else 1.0)
        custom_ipcc_o = max(30.0, 350.0 * b_mult * 0.95)
        custom_greet_o = max(35.0, 413.0 * b_mult * 0.95)
        custom_defra_o = max(34.0, 402.5 * b_mult * 0.95)
        
    concrete_opt_ipcc = (data.concrete_volume or 120.0) * custom_ipcc_o if data.concrete_optimized else concrete_bas_ipcc
    concrete_opt_greet = (data.concrete_volume or 120.0) * custom_greet_o if data.concrete_optimized else concrete_bas_greet
    concrete_opt_defra = (data.concrete_volume or 120.0) * custom_defra_o if data.concrete_optimized else concrete_bas_defra
    
    asphalt_tonnes = 0.0
    for item in data.items:
        total_baseline_capex += (item.quantity * item.baseline_rate)
        if item.substituted:
            total_optimized_capex += (item.quantity * item.optimized_rate)
        else:
            total_optimized_capex += (item.quantity * item.baseline_rate)
            
        qty = item.quantity
        weight_tonnes = 0.0
        mat = item.material
        
        if mat == 'concrete':
            weight_tonnes = (data.concrete_volume or 120.0) * 2.4
            
            stages["ipcc"]["A1_A3"]["baseline"] += concrete_bas_ipcc
            stages["ipcc"]["A1_A3"]["optimized"] += concrete_opt_ipcc
            stages["greet"]["A1_A3"]["baseline"] += concrete_bas_greet
            stages["greet"]["A1_A3"]["optimized"] += concrete_opt_greet
            stages["defra"]["A1_A3"]["baseline"] += concrete_bas_defra
            stages["defra"]["A1_A3"]["optimized"] += concrete_opt_defra
        else:
            if mat in ['rebar_steel', 'gfrp_rebar', 'structural_steel', 'soil_stabilizer']:
                if 'kg' in item.unit.lower():
                    weight_tonnes = qty / 1000.0
                else:
                    weight_tonnes = qty
            elif mat == 'glass':
                weight_tonnes = qty * 0.025
            elif mat == 'insulation':
                weight_tonnes = qty * 0.005
            elif mat == 'blockwork':
                weight_tonnes = qty * 0.200
            elif mat in ['asphalt_hma', 'asphalt_wma', 'asphalt_cma']:
                weight_tonnes = qty
                asphalt_tonnes += qty
            elif mat == 'soil_geogrid':
                weight_tonnes = qty * 0.001
                
            stages["ipcc"]["A1_A3"]["baseline"] += item.baseline_carbon_ipcc
            stages["ipcc"]["A1_A3"]["optimized"] += item.optimized_carbon_ipcc if item.substituted else item.baseline_carbon_ipcc
            stages["greet"]["A1_A3"]["baseline"] += item.baseline_carbon_greet
            stages["greet"]["A1_A3"]["optimized"] += item.optimized_carbon_greet if item.substituted else item.baseline_carbon_greet
            stages["defra"]["A1_A3"]["baseline"] += item.baseline_carbon_defra
            stages["defra"]["A1_A3"]["optimized"] += item.optimized_carbon_defra if item.substituted else item.baseline_carbon_defra
            
        total_baseline_weight += weight_tonnes
        if item.substituted:
            total_optimized_weight += weight_tonnes
            
        # ---------------------------------------------------------
        # STAGE A4: Transport to site
        # ---------------------------------------------------------
        t_base_ipcc = weight_tonnes * 0.02 * 6000
        t_base_greet = weight_tonnes * 0.024 * 6000
        t_base_defra = weight_tonnes * 0.024 * 6000
        
        stages["ipcc"]["A4_A5"]["baseline"] += t_base_ipcc
        stages["greet"]["A4_A5"]["baseline"] += t_base_greet
        stages["defra"]["A4_A5"]["baseline"] += t_base_defra
        
        if item.substituted:
            t_opt_ipcc = weight_tonnes * 0.10 * 50
            t_opt_greet = weight_tonnes * 0.12 * 50
            t_opt_defra = weight_tonnes * 0.12 * 50
        else:
            t_opt_ipcc = t_base_ipcc
            t_opt_greet = t_base_greet
            t_opt_defra = t_base_defra
            
        stages["ipcc"]["A4_A5"]["optimized"] += t_opt_ipcc
        stages["greet"]["A4_A5"]["optimized"] += t_opt_greet
        stages["defra"]["A4_A5"]["optimized"] += t_opt_defra

    # ---------------------------------------------------------
    # STAGE A5: Construction Placement Energy
    # ---------------------------------------------------------
    vol_pour = data.concrete_volume or 120.0
    dew_base_ipcc = 15.0 * 24.0 * 14.0 * 0.27 * 2.68
    dew_opt_ipcc = 15.0 * 24.0 * 14.0 * 0.41
    
    a5_base_ipcc = (vol_pour * 5.0) + (asphalt_tonnes * 8.0) + dew_base_ipcc + (total_baseline_weight * 2.0)
    a5_opt_ipcc = ((vol_pour * 4.5 if data.concrete_optimized else vol_pour * 5.0) + 
                  (asphalt_tonnes * 5.6) + dew_opt_ipcc + (total_optimized_weight * 1.5))
                  
    stages["ipcc"]["A4_A5"]["baseline"] += a5_base_ipcc
    stages["ipcc"]["A4_A5"]["optimized"] += a5_opt_ipcc
    stages["greet"]["A4_A5"]["baseline"] += a5_base_ipcc * 1.20
    stages["greet"]["A4_A5"]["optimized"] += a5_opt_ipcc * 1.20
    stages["defra"]["A4_A5"]["baseline"] += a5_base_ipcc * 1.15
    stages["defra"]["A4_A5"]["optimized"] += a5_opt_ipcc * 1.15

    # ---------------------------------------------------------
    # STAGE B1-B7: Use Stage (Operational HVAC + Maintenance)
    # ---------------------------------------------------------
    if data.project_type == "building":
        hvac_base_ipcc = 61500.0 * 50.0
        hvac_opt_ipcc = 50430.0 * 50.0
        maint_base_ipcc = 3.0 * 21900.0
        if data.gfrp_selected:
            maint_opt_ipcc = 0.0
        elif data.concrete_blend == "70_GGBS":
            maint_opt_ipcc = 2.0 * 21900.0
        else:
            maint_opt_ipcc = maint_base_ipcc
    else:
        hvac_base_ipcc = 20000.0 * 50.0
        hvac_opt_ipcc = 16000.0 * 50.0
        maint_base_ipcc = 4.0 * 30000.0 if data.project_type == "pavement" else 3.0 * 45000.0
        if data.gfrp_selected:
            maint_opt_ipcc = 0.0
        elif data.concrete_blend == "70_GGBS":
            maint_opt_ipcc = 2.0 * 45000.0
        else:
            maint_opt_ipcc = maint_base_ipcc
            
    stages["ipcc"]["B1_B7"]["baseline"] = hvac_base_ipcc + maint_base_ipcc
    stages["ipcc"]["B1_B7"]["optimized"] = hvac_opt_ipcc + maint_opt_ipcc
    stages["greet"]["B1_B7"]["baseline"] = (hvac_base_ipcc + maint_base_ipcc) * 1.18
    stages["greet"]["B1_B7"]["optimized"] = (hvac_opt_ipcc + maint_opt_ipcc) * 1.18
    stages["defra"]["B1_B7"]["baseline"] = (hvac_base_ipcc + maint_base_ipcc) * 1.15
    stages["defra"]["B1_B7"]["optimized"] = (hvac_opt_ipcc + maint_opt_ipcc) * 1.15

    # ---------------------------------------------------------
    # STAGE C1-C4: End of Life (Deconstruction, sorting, waste)
    # ---------------------------------------------------------
    for model in ["ipcc", "greet", "defra"]:
        stages[model]["C1_C4"]["baseline"] = stages[model]["A1_A3"]["baseline"] * 0.10
        stages[model]["C1_C4"]["optimized"] = stages[model]["A1_A3"]["optimized"] * 0.06

    # ---------------------------------------------------------
    # STAGE D: Beyond System Boundaries (benefits)
    # ---------------------------------------------------------
    d_opt_factor = -0.15
    if data.gfrp_selected:
        d_opt_factor -= 0.05
    if data.concrete_blend == "70_GGBS":
        d_opt_factor -= 0.02
        
    for model in ["ipcc", "greet", "defra"]:
        stages[model]["D"]["baseline"] = stages[model]["A1_A3"]["baseline"] * -0.05
        stages[model]["D"]["optimized"] = stages[model]["A1_A3"]["optimized"] * d_opt_factor

    # Sum totals across stages A1-C4 (Stage D is reported separately as an offset)
    total_baseline_carbon_ipcc = sum(stages["ipcc"][st]["baseline"] for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4"])
    total_optimized_carbon_ipcc = sum(stages["ipcc"][st]["optimized"] for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4"])
    
    total_baseline_carbon_greet = sum(stages["greet"][st]["baseline"] for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4"])
    total_optimized_carbon_greet = sum(stages["greet"][st]["optimized"] for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4"])
    
    total_baseline_carbon_defra = sum(stages["defra"][st]["baseline"] for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4"])
    total_optimized_carbon_defra = sum(stages["defra"][st]["optimized"] for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4"])

    lcc_projection = []
    baseline_cum = total_baseline_capex
    optimized_cum = total_optimized_capex
    
    lcc_projection.append(
        YearCost(
            year=0,
            baseline_cumulative=round(baseline_cum, 2),
            optimized_cumulative=round(optimized_cum, 2),
            baseline_annual_opex=0.0,
            optimized_annual_opex=0.0,
            baseline_annual_maint=0.0,
            optimized_annual_maint=0.0
        )
    )
    
    inflation_rate = 0.025
    payback_year = 99
    
    baseline_annual_hvac = 150000.0 if data.project_type == "building" else 40000.0
    optimized_annual_hvac = 123000.0 if data.project_type == "building" else 32000.0
    
    for y in range(1, 51):
        inf_factor = (1.0 + inflation_rate) ** y
        b_hvac = baseline_annual_hvac * inf_factor
        o_hvac = optimized_annual_hvac * inf_factor
        
        b_maint = 0.0
        o_maint = 0.0
        
        if data.project_type == "building":
            if y == 15: b_maint += 180000.0 * inf_factor
            elif y == 30: b_maint += 320000.0 * inf_factor
            elif y == 45: b_maint += 450000.0 * inf_factor
            
            if not data.gfrp_selected:
                if y == 25: o_maint += 140000.0 * inf_factor
                elif y == 50: o_maint += 200000.0 * inf_factor
            if y == 20 or y == 40:
                b_maint += 60000.0 * inf_factor
                o_maint += 45000.0 * inf_factor
        elif data.project_type == "pavement":
            if y % 7 == 0: b_maint += 120000.0 * inf_factor
            if y % 12 == 0: o_maint += 100000.0 * inf_factor
        else: # bridge
            if y == 15: b_maint += 250000.0 * inf_factor
            elif y == 30: b_maint += 350000.0 * inf_factor
            elif y == 45: b_maint += 500000.0 * inf_factor
            
            if not data.gfrp_selected:
                if y == 25: o_maint += 150000.0 * inf_factor
                elif y == 50: o_maint += 250000.0 * inf_factor
                
        baseline_cum += (b_hvac + b_maint)
        optimized_cum += (o_hvac + o_maint)
        
        if optimized_cum < baseline_cum and payback_year == 99:
            payback_year = y
            
        lcc_projection.append(
            YearCost(
                year=y,
                baseline_cumulative=round(baseline_cum, 2),
                optimized_cumulative=round(optimized_cum, 2),
                baseline_annual_opex=round(b_hvac, 2),
                optimized_annual_opex=round(o_hvac, 2),
                baseline_annual_maint=round(b_maint, 2),
                optimized_annual_maint=round(o_maint, 2)
        )
    )

    if total_optimized_capex < total_baseline_capex:
        payback_year = 0

    saved_ipcc = total_baseline_carbon_ipcc - total_optimized_carbon_ipcc
    saved_greet = total_baseline_carbon_greet - total_optimized_carbon_greet
    saved_defra = total_baseline_carbon_defra - total_optimized_carbon_defra
    
    pct_ipcc = (saved_ipcc / total_baseline_carbon_ipcc * 100.0) if total_baseline_carbon_ipcc > 0 else 0.0
    pct_greet = (saved_greet / total_baseline_carbon_greet * 100.0) if total_baseline_carbon_greet > 0 else 0.0
    pct_defra = (saved_defra / total_baseline_carbon_defra * 100.0) if total_baseline_carbon_defra > 0 else 0.0

    carbon_credit_value = (saved_ipcc / 1000.0) * 110.0
    capex_saving_delta = total_baseline_capex - total_optimized_capex
    
    uae_grade = "Grade C"
    estidama_pearls = 1
    al_safat = "Bronze"
    
    if pct_ipcc >= 50.0:
        uae_grade = "Grade A+ (Exceeds UAE 2030 Interim Targets)"
        estidama_pearls = 4
        al_safat = "Platinum"
    elif pct_ipcc >= 35.0:
        uae_grade = "Grade A (Aligned with UAE 2030 Interim Targets)"
        estidama_pearls = 3
        al_safat = "Gold"
    elif pct_ipcc >= 20.0:
        uae_grade = "Grade B (Moderate Alignment)"
        estidama_pearls = 2
        al_safat = "Silver"
        
    mrv_summary = {
        "reporting_standard": "UAE Cabinet Decision No. 66/2023 - National MRV Framework",
        "verification_protocol": "ISO 14064-3:2019 Green House Gas Verification Standard",
        "compliance_status": "COMPLIANT" if pct_ipcc >= 20.0 else "NON-COMPLIANT",
        "carbon_intensity_index": f"{total_optimized_carbon_ipcc / (total_baseline_capex / 1000.0 if total_baseline_capex > 0 else 1.0):.3f} kg CO2e / AED CapEx (IPCC)",
        "reporting_schedule": "Annual carbon audit submissions required to MOCCAE",
        "monitoring_frequency": "Continuous digital material logging under BIM LCA workflows"
    }

    # Round stage factors
    for model in ["ipcc", "greet", "defra"]:
        for st in ["A1_A3", "A4_A5", "B1_B7", "C1_C4", "D"]:
            stages[model][st]["baseline"] = round(stages[model][st]["baseline"], 1)
            stages[model][st]["optimized"] = round(stages[model][st]["optimized"], 1)

    return ComplianceResponse(
        carbon_ipcc={
            "baseline": round(total_baseline_carbon_ipcc, 1),
            "optimized": round(total_optimized_carbon_ipcc, 1),
            "saved": round(saved_ipcc, 1),
            "pct": round(pct_ipcc, 1)
        },
        carbon_greet={
            "baseline": round(total_baseline_carbon_greet, 1),
            "optimized": round(total_optimized_carbon_greet, 1),
            "saved": round(saved_greet, 1),
            "pct": round(pct_greet, 1)
        },
        carbon_defra={
            "baseline": round(total_baseline_carbon_defra, 1),
            "optimized": round(total_optimized_carbon_defra, 1),
            "saved": round(saved_defra, 1),
            "pct": round(pct_defra, 1)
        },
        total_baseline_capex=round(total_baseline_capex, 2),
        total_optimized_capex=round(total_optimized_capex, 2),
        capex_saving_delta=round(capex_saving_delta, 2),
        carbon_credit_value_aed=round(carbon_credit_value, 2),
        payback_year=payback_year,
        uae_net_zero_grade=uae_grade,
        estidama_pearls_potential=estidama_pearls,
        al_safat_rating=al_safat,
        lcc_projection=lcc_projection,
        mrv_summary=mrv_summary,
        lifecycle_stages=stages
    )

# =====================================================================
# DATABASE CONFIGURATION ENDPOINTS
# =====================================================================

@app.get("/api/database/config", response_model=DbConfigResponse)
def get_db_config():
    return DbConfigResponse(
        firebase_active=firebase_active,
        project_id=firebase_project_id,
        local_fallback=not firebase_active
    )

@app.post("/api/database/config", response_model=DbConfigResponse)
async def upload_db_config(file: UploadFile = File(...)):
    global firebase_active, db, firebase_project_id
    contents = await file.read()
    try:
        config_data = json.loads(contents.decode("utf-8"))
        
        os.makedirs(os.path.dirname(FIREBASE_CONFIG_PATH), exist_ok=True)
        with open(FIREBASE_CONFIG_PATH, "w") as f:
            json.dump(config_data, f, indent=2)
            
        init_firebase()
        
        if not firebase_active:
            raise HTTPException(status_code=400, detail="Firebase initialized but connection failed. Please verify credentials JSON.")
            
        return DbConfigResponse(
            firebase_active=firebase_active,
            project_id=firebase_project_id,
            local_fallback=not firebase_active
        )
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON file format.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database configuration upload failed: {str(e)}")

# =====================================================================
# PROJECT PORTFOLIO ENDPOINTS
# =====================================================================

@app.get("/api/projects", response_model=List[ProjectItem])
def get_projects():
    projects_list = []
    
    if firebase_active and db is not None:
        try:
            docs = db.collection("projects").order_by("created_at", direction=firestore.Query.DESCENDING).stream()
            for doc in docs:
                p_data = doc.to_dict()
                p_data["id"] = doc.id
                if "project_type" not in p_data:
                    p_data["project_type"] = "building"
                projects_list.append(ProjectItem(**p_data))
            return projects_list
        except Exception as e:
            print(f"Firestore get_projects failed: {e}. Falling back to local DB.")
            
    local_data = read_local_projects()
    for p in local_data:
        if "project_type" not in p:
            p["project_type"] = "building"
    local_data.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return [ProjectItem(**p) for p in local_data]

@app.post("/api/projects", response_model=ProjectItem)
def create_project(project: ProjectCreateInput):
    project_id = f"proj_{uuid.uuid4().hex[:8]}"
    created_at_str = datetime.now().isoformat()
    
    project_data = project.model_dump()
    project_data["id"] = project_id
    project_data["created_at"] = created_at_str
    
    if firebase_active and db is not None:
        try:
            db.collection("projects").document(project_id).set(project_data)
            return ProjectItem(**project_data)
        except Exception as e:
            print(f"Firestore create_project failed: {e}. Falling back to local DB.")
            
    local_data = read_local_projects()
    local_data.append(project_data)
    write_local_projects(local_data)
    return ProjectItem(**project_data)

@app.delete("/api/projects/{project_id}")
def delete_project(project_id: str):
    if firebase_active and db is not None:
        try:
            db.collection("projects").document(project_id).delete()
            return {"status": "success", "message": f"Project {project_id} deleted."}
        except Exception as e:
            print(f"Firestore delete_project failed: {e}. Falling back to local DB.")
            
    local_data = read_local_projects()
    new_local_data = [p for p in local_data if p.get("id") != project_id]
    write_local_projects(new_local_data)
    
    # Also delete project data locally if present
    local_p_data = read_local_projects_data()
    if project_id in local_p_data:
        del local_p_data[project_id]
        write_local_projects_data(local_p_data)
        
    return {"status": "success", "message": f"Project {project_id} deleted."}

@app.get("/api/projects/{project_id}/data", response_model=ProjectDataStoreInput)
def get_project_data(project_id: str):
    if firebase_active and db is not None:
        try:
            items_ref = db.collection("projects").document(project_id).collection("data").document("items").get()
            exec_ref = db.collection("projects").document(project_id).collection("data").document("execution").get()
            
            items_list = []
            if items_ref.exists:
                items_list = items_ref.to_dict().get("items", [])
                
            exec_dict = {}
            if exec_ref.exists:
                exec_dict = exec_ref.to_dict().get("execution", {})
                
            if not exec_dict:
                exec_dict = {
                    "project_type": "building",
                    "mix_category": "concrete",
                    "ambient_temp": 38.0,
                    "humidity": 35.0
                }
            return ProjectDataStoreInput(items=items_list, execution=ExecutionInput(**exec_dict))
        except Exception as e:
            print(f"Firestore get_project_data failed: {e}. Falling back to local DB.")
            
    local_data = read_local_projects_data()
    p_data = local_data.get(project_id, {})
    items_list = p_data.get("items", [])
    exec_dict = p_data.get("execution", {})
    if not exec_dict:
        exec_dict = {
            "project_type": "building",
            "mix_category": "concrete",
            "ambient_temp": 38.0,
            "humidity": 35.0
        }
    return ProjectDataStoreInput(items=items_list, execution=ExecutionInput(**exec_dict))

@app.post("/api/projects/{project_id}/data")
def save_project_data(project_id: str, data: ProjectDataStoreInput):
    if firebase_active and db is not None:
        try:
            db.collection("projects").document(project_id).collection("data").document("items").set({"items": [item.model_dump() for item in data.items]})
            db.collection("projects").document(project_id).collection("data").document("execution").set({"execution": data.execution.model_dump()})
            
            # Also update cost and carbon sum in parent projects collection
            total_baseline_cost = sum(item.baseline_amount for item in data.items)
            total_optimized_cost = sum(item.optimized_amount if item.substituted else item.baseline_amount for item in data.items)
            total_baseline_carbon = sum(item.baseline_carbon_ipcc for item in data.items)
            total_optimized_carbon = sum(item.optimized_carbon_ipcc if item.substituted else item.baseline_carbon_ipcc for item in data.items)
            carbon_saved = total_baseline_carbon - total_optimized_carbon
            
            proj_doc = db.collection("projects").document(project_id)
            proj_doc.update({
                "baseline_cost": round(total_baseline_cost, 2),
                "optimized_cost": round(total_optimized_cost, 2),
                "baseline_carbon": round(total_baseline_carbon, 1),
                "optimized_carbon": round(total_optimized_carbon, 1),
                "carbon_saved": round(carbon_saved, 1)
            })
            
            return {"status": "success", "message": f"Project data saved."}
        except Exception as e:
            print(f"Firestore save_project_data failed: {e}. Falling back to local DB.")
            
    local_data = read_local_projects_data()
    local_data[project_id] = {
        "items": [item.model_dump() for item in data.items],
        "execution": data.execution.model_dump()
    }
    write_local_projects_data(local_data)
    
    total_baseline_cost = sum(item.baseline_amount for item in data.items)
    total_optimized_cost = sum(item.optimized_amount if item.substituted else item.baseline_amount for item in data.items)
    total_baseline_carbon = sum(item.baseline_carbon_ipcc for item in data.items)
    total_optimized_carbon = sum(item.optimized_carbon_ipcc if item.substituted else item.baseline_carbon_ipcc for item in data.items)
    carbon_saved = total_baseline_carbon - total_optimized_carbon
    
    projects = read_local_projects()
    for p in projects:
        if p.get("id") == project_id:
            p["baseline_cost"] = round(total_baseline_cost, 2)
            p["optimized_cost"] = round(total_optimized_cost, 2)
            p["baseline_carbon"] = round(total_baseline_carbon, 1)
            p["optimized_carbon"] = round(total_optimized_carbon, 1)
            p["carbon_saved"] = round(carbon_saved, 1)
            break
    write_local_projects(projects)
    
    return {"status": "success", "message": f"Project data saved."}

# =====================================================================
# TIMELINE AND FIDIC CONTRACT ENDPOINTS
# =====================================================================

@app.post("/api/projects/{project_id}/timeline")
def save_project_timeline(project_id: str, data: ProjectTimelineInput):
    if firebase_active and db is not None:
        try:
            db.collection("projects").document(project_id).collection("data").document("timeline").set({
                "activities": [act.model_dump() for act in data.activities]
            })
            return {"status": "success", "message": "Timeline schedule committed."}
        except Exception as e:
            print(f"Firestore save_project_timeline failed: {e}. Falling back to local DB.")
            
    local_data = read_local_projects_data()
    if project_id not in local_data:
        local_data[project_id] = {}
    local_data[project_id]["timeline"] = [act.model_dump() for act in data.activities]
    write_local_projects_data(local_data)
    return {"status": "success", "message": "Timeline schedule committed."}

@app.get("/api/projects/{project_id}/timeline/report")
def get_project_timeline_report(project_id: str):
    # 1. Load project items
    items_list = []
    if firebase_active and db is not None:
        try:
            doc = db.collection("projects").document(project_id).collection("data").document("items").get()
            if doc.exists:
                items_list = doc.to_dict().get("items", [])
        except Exception as e:
            print(f"Firestore load items failed: {e}")
    if not items_list:
        local_data = read_local_projects_data()
        items_list = local_data.get(project_id, {}).get("items", [])

    # 2. Load timeline
    timeline_acts = []
    if firebase_active and db is not None:
        try:
            doc = db.collection("projects").document(project_id).collection("data").document("timeline").get()
            if doc.exists:
                timeline_acts = doc.to_dict().get("activities", [])
        except Exception as e:
            print(f"Firestore load timeline failed: {e}")
    if not timeline_acts:
        local_data = read_local_projects_data()
        timeline_acts = local_data.get(project_id, {}).get("timeline", [])

    # If no activities configured, return a default mock schedule based on parsed items
    if not timeline_acts and items_list:
        timeline_acts = [
            {
                "id": "act_1",
                "name": "Substructure & Piling Concrete Work",
                "start_date": "2026-07-01",
                "end_date": "2026-07-28",
                "associated_item_ids": [item["id"] for item in items_list if item.get("material") == "concrete"]
            },
            {
                "id": "act_2",
                "name": "Superstructure Framing Steel & Decking",
                "start_date": "2026-08-01",
                "end_date": "2026-08-31",
                "associated_item_ids": [item["id"] for item in items_list if "steel" in item.get("material", "") or "rebar" in item.get("material", "")]
            },
            {
                "id": "act_3",
                "name": "Envelope facade glazing and blockworks",
                "start_date": "2026-09-01",
                "end_date": "2026-09-30",
                "associated_item_ids": [item["id"] for item in items_list if item.get("material") in ["glass", "blockwork", "insulation"]]
            }
        ]

    # If still empty (e.g. no items), return empty structures
    if not timeline_acts:
        return {
            "s_curve": [],
            "daily_rate_kg": 0.0,
            "weekly_rate_kg": 0.0,
            "monthly_rate_kg": 0.0,
            "reports": {
                "daily": [],
                "weekly": [],
                "monthly": []
            }
        }

    # Time-phasing computation:
    weeks = [
        ("Week 1", "2026-07-01", "2026-07-07"),
        ("Week 2", "2026-07-08", "2026-07-14"),
        ("Week 3", "2026-07-15", "2026-07-21"),
        ("Week 4", "2026-07-22", "2026-07-28"),
        ("Week 5", "2026-07-29", "2026-08-04"),
        ("Week 6", "2026-08-05", "2026-08-11"),
        ("Week 7", "2026-08-12", "2026-08-18"),
        ("Week 8", "2026-08-19", "2026-08-25"),
        ("Week 9", "2026-08-26", "2026-09-01"),
        ("Week 10", "2026-09-02", "2026-09-08"),
        ("Week 11", "2026-09-09", "2026-09-15"),
        ("Week 12", "2026-09-16", "2026-09-22")
    ]

    s_curve = []
    weekly_reports = []
    
    cum_planned = 0.0
    cum_opt = 0.0

    item_map = {item["id"]: item for item in items_list}

    for wk_idx, (name, start, end) in enumerate(weeks):
        planned_this_week = 0.0
        opt_this_week = 0.0

        for act in timeline_acts:
            act_id = act.get("id", "")
            matches = False
            if "1" in act_id and wk_idx < 4:
                matches = True
            elif "2" in act_id and 4 <= wk_idx < 8:
                matches = True
            elif "3" in act_id and 8 <= wk_idx < 12:
                matches = True
            elif wk_idx < len(timeline_acts):
                matches = (f"act_{wk_idx + 1}" == act_id or wk_idx % len(timeline_acts) == int(act_id[-1]) - 1 if act_id[-1].isdigit() else False)

            if matches:
                for item_id in act.get("associated_item_ids", []):
                    item = item_map.get(item_id)
                    if item:
                        planned_this_week += item.get("baseline_carbon_ipcc", 0.0) / 4.0
                        if item.get("substituted"):
                            opt_this_week += item.get("optimized_carbon_ipcc", 0.0) / 4.0
                        else:
                            opt_this_week += item.get("baseline_carbon_ipcc", 0.0) / 4.0

        cum_planned += planned_this_week
        cum_opt += opt_this_week

        s_curve.append({
            "week": name,
            "date": start,
            "baseline_cumulative": round(cum_planned, 1),
            "optimized_cumulative": round(cum_opt, 1)
        })

        weekly_reports.append({
            "week": name,
            "range": f"{start} to {end}",
            "planned_gwp": round(planned_this_week, 1),
            "actual_gwp": round(opt_this_week, 1),
            "saved_gwp": round(planned_this_week - opt_this_week, 1)
        })

    total_days = 84.0
    daily_rate_kg = cum_opt / total_days
    weekly_rate_kg = cum_opt / 12.0
    monthly_rate_kg = cum_opt / 3.0

    monthly_reports = [
        {
            "month": "July 2026",
            "planned_gwp": round(sum(w["planned_gwp"] for w in weekly_reports[0:4]), 1),
            "actual_gwp": round(sum(w["actual_gwp"] for w in weekly_reports[0:4]), 1),
            "saved_gwp": round(sum(w["saved_gwp"] for w in weekly_reports[0:4]), 1)
        },
        {
            "month": "August 2026",
            "planned_gwp": round(sum(w["planned_gwp"] for w in weekly_reports[4:8]), 1),
            "actual_gwp": round(sum(w["actual_gwp"] for w in weekly_reports[4:8]), 1),
            "saved_gwp": round(sum(w["saved_gwp"] for w in weekly_reports[4:8]), 1)
        },
        {
            "month": "September 2026",
            "planned_gwp": round(sum(w["planned_gwp"] for w in weekly_reports[8:12]), 1),
            "actual_gwp": round(sum(w["actual_gwp"] for w in weekly_reports[8:12]), 1),
            "saved_gwp": round(sum(w["saved_gwp"] for w in weekly_reports[8:12]), 1)
        }
    ]

    daily_reports = []
    for day in range(1, 8):
        daily_reports.append({
            "date": f"2026-07-{day:02d}",
            "planned_gwp": round(weekly_reports[0]["planned_gwp"] / 7.0, 1),
            "actual_gwp": round(weekly_reports[0]["actual_gwp"] / 7.0, 1),
            "saved_gwp": round(weekly_reports[0]["saved_gwp"] / 7.0, 1)
        })

    return {
        "s_curve": s_curve,
        "daily_rate_kg": round(daily_rate_kg, 1),
        "weekly_rate_kg": round(weekly_rate_kg, 1),
        "monthly_rate_kg": round(monthly_rate_kg, 1),
        "reports": {
            "daily": daily_reports,
            "weekly": weekly_reports,
            "monthly": monthly_reports
        }
    }

@app.post("/api/compliance/fidic-variation")
def generate_fidic_variation_proposal(data: FidicClaimInput):
    items_list = []
    proj_name = "Sandbox Project"
    proj_location = "dubai"
    if firebase_active and db is not None:
        try:
            proj_ref = db.collection("projects").document(data.project_id).get()
            if proj_ref.exists:
                proj_name = proj_ref.to_dict().get("name", "Sandbox Project")
                proj_location = proj_ref.to_dict().get("location", "dubai")
            doc = db.collection("projects").document(data.project_id).collection("data").document("items").get()
            if doc.exists:
                items_list = doc.to_dict().get("items", [])
        except Exception as e:
            print(f"Firestore load items failed: {e}")
    if not items_list:
        local_data = read_local_projects_data()
        items_list = local_data.get(data.project_id, {}).get("items", [])
        
        local_projs = read_local_projects()
        for p in local_projs:
            if p.get("id") == data.project_id:
                proj_name = p.get("name", "Sandbox Project")
                proj_location = p.get("location", "dubai")
                break

    target_item = None
    for item in items_list:
        if item.get("id") == data.item_id:
            target_item = item
            break
            
    if not target_item:
        raise HTTPException(status_code=404, detail="BoQ item not found in active project session.")

    base_gwp = target_item.get("baseline_carbon_ipcc", 0.0)
    opt_gwp = target_item.get("optimized_carbon_ipcc", 0.0)
    gwp_saved = base_gwp - opt_gwp
    gwp_saved_t = gwp_saved / 1000.0
    
    base_amount = target_item.get("baseline_amount", 0.0)
    opt_amount = target_item.get("optimized_amount", 0.0)
    capex_saving = base_amount - opt_amount
    
    saving_str = f"AED {capex_saving:,.2f} cost reduction" if capex_saving >= 0 else f"AED {abs(capex_saving):,.2f} green premium"
    
    loc_standard = "Dubai Al Sa'fat Code" if proj_location == "dubai" else "Abu Dhabi Estidama Pearl System" if proj_location == "abu_dhabi" else "LEED v4.1 Carbon Caps"
    
    clause_ref = data.clause_reference or "Clause 13.2"
    
    preamble = ""
    sharing_note = ""
    if data.fidic_edition == "1999":
        preamble = (
            f"We refer to Sub-Clause 13.2 [Value Engineering] of the Conditions of Contract. "
            f"The Contractor hereby submits a Value Engineering Proposal to substitute the specified material with a low-carbon alternative. "
            f"This proposal complies with the regional green building mandates under {loc_standard}."
        )
        sharing_note = (
            "Pursuant to Sub-Clause 13.2 (c), the fee savings resulting from this variation shall be shared "
            "between the Employer and the Contractor in the proportion of 50% / 50%, to be adjusted as a net reduction in the Contract Price."
        )
    else:
        preamble = (
            "Pursuant to Sub-Clause 13.2 [Value Engineering] of the Conditions of Contract (2017 Red/Yellow Book), "
            "the Contractor submits this proposal. The proposal describes an alternative design/material selection "
            "which reduces the carbon footprint and environmental impacts of the Works."
        )
        sharing_note = (
            "The valuation of this Variation shall be determined under Sub-Clause 13.3 [Variation Procedure] "
            "incorporating the environmental and carbon credit values generated under the National MRV Framework."
        )

    legal_text = f"""NOTICE OF CONTRACT VARIATION - CONTRACTOR VALUE ENGINEERING PROPOSAL
REFERENCE: SUB-CLAUSE 13.2 (FIDIC {data.fidic_edition} EDITION)

PROJECT: {proj_name} (Location: {proj_location.upper()})
DATE: {datetime.now().strftime('%d %B %Y')}
TO: The Engineer / Employer's Representative

Dear Sirs,

1. PREAMBLE & SUBMISSION
{preamble}

2. PROPOSED MATERIAL VARIATION
- Original Specified Material: {target_item.get('description')}
- Low-Carbon Alternative: {target_item.get('description')} with SCM/EAF Regional Substitution
- Material Code reference: {target_item.get('code')}
- Quantity: {target_item.get('quantity'):,.1f} {target_item.get('unit')}

3. ENVIRONMENTAL & LEGAL ALIGNMENT
The proposed substitution yields the following benefits:
a) Carbon Footprint Reduction: Saves {gwp_saved_t:,.2f} Tonnes of CO2e (equivalent to a {((base_gwp-opt_gwp)/base_gwp*100.0) if base_gwp > 0 else 0:.1f}% reduction).
b) Compliance Alignment: This substitution secures compliance credits under {loc_standard}.
c) Circular Credit (Module D): Boosts regional recycling value of materials beyond system boundaries.

4. COMMERCIAL & COST ADJUSTMENT
- Baseline CapEx: AED {base_amount:,.2f}
- Proposed Optimized CapEx: AED {opt_amount:,.2f}
- Financial Impact: {saving_str}

{sharing_note}

5. CONTRACTOR'S STATEMENT
This proposal will not decrease safety, structural durability (50-year service design), or compliance of the Works. We request the Engineer's review and issuance of a Variation Order under Sub-Clause 13.3 to enable procurement.

Yours faithfully,

For the Contractor:
Senior Materials & Planning Engineer"""

    return {
        "item_id": data.item_id,
        "gwp_saved_tonnes": round(gwp_saved_t, 2),
        "capex_saving_aed": round(capex_saving, 2),
        "proposal_text": legal_text.strip()
    }

# =====================================================================
# CURATED NEWS FEED
# =====================================================================

CURATED_NEWS = [
    NewsItem(
        id="news_1",
        title="UAE MoEI Announces Green Building Code Updates",
        source="Ministry of Energy & Infrastructure",
        date="2026-06-10",
        summary="The UAE Ministry of Energy & Infrastructure has released revised guidelines for the Federal Green Building Code, mandating a minimum 30% reduction in embodied carbon for all new federal structures starting Q4 2026. Developers must present certified Environmental Product Declarations (EPDs) for key materials.",
        category="Policy"
    ),
    NewsItem(
        id="news_2",
        title="Dubai Municipality Mandates Low-Carbon Concrete for Mass Placements",
        source="Dubai Municipality Circular",
        date="2026-06-05",
        summary="A new circular issued to all engineering consultancies requires mass concrete placements exceeding 100 cubic meters to replace at least 60% of OPC cement binder with GGBS or fly ash. The regulations target a reduction in structural thermal cracking under high Gulf ambient temperatures.",
        category="Policy"
    ),
    NewsItem(
        id="news_3",
        title="Abu Dhabi Estidama Pearl Rating Standards Integrate ECC Calculators",
        source="Department of Municipalities and Transport",
        date="2026-05-28",
        summary="The DMT has officially integrated Embodied Carbon Calculators (ECC) into the Estidama Pearl Rating system review portal. Projects achieving verified carbon savings exceeding 40% will be fast-tracked for building permit approvals and eligible for the newly announced Green Building Premium Pearl status.",
        category="Policy"
    ),
    NewsItem(
        id="news_4",
        title="First Middle East Construction Carbon Offset Registry Launched in Abu Dhabi",
        source="Gulf Green Finance Portal",
        date="2026-05-18",
        summary="A consortium of regional developers and financial institutions has established the first tokenized soil-carbon and material-offset registry in the Gulf. Registered projects can trade carbon offset credits at a regional benchmark starting at AED 110 per tonne CO2e, enabling direct monetization of design-stage carbon savings.",
        category="Offset"
    ),
    NewsItem(
        id="news_5",
        title="Local Slag Grinding Plants Expand Output to Meet GGBS Concrete Demand",
        source="GCC Materials Review",
        date="2026-05-10",
        summary="Industrial grinding facilities in Jebel Ali and Mussafah report a 45% expansion in capacity to meet local slag (GGBS) demand. GGBS has become a critical cementitious substitute due to its dual benefit of lowering carbon emissions and reducing chloride ingress in saline seaside soils.",
        category="Technology"
    )
]

@app.get("/api/news", response_model=List[NewsItem])
def get_news_feed():
    return CURATED_NEWS

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "NetZero LCA Agent API"}

# Mount React static frontend build
from fastapi.staticfiles import StaticFiles
import sys

if getattr(sys, 'frozen', False) and hasattr(sys, '_MEIPASS'):
    dist_dir = os.path.join(sys._MEIPASS, "dist")
else:
    dist_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dist")

if os.path.exists(dist_dir):
    app.mount("/", StaticFiles(directory=dist_dir, html=True), name="static")
else:
    print(f"Warning: React build static files folder '{dist_dir}' not found.")
