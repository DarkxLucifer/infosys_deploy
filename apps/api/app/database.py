from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import settings

connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False, "timeout": 60}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    echo=False,
)

from sqlalchemy import event

@event.listens_for(engine, "connect")
def set_sqlite_pragma(dbapi_connection, connection_record):
    if settings.DATABASE_URL.startswith("sqlite"):
        try:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute("PRAGMA synchronous=NORMAL")
            cursor.execute("PRAGMA busy_timeout=60000")
            cursor.execute("PRAGMA cache_size=-131072")
            cursor.execute("PRAGMA temp_store=MEMORY")
            cursor.execute("PRAGMA mmap_size=268435456")
            cursor.execute("PRAGMA wal_autocheckpoint=1000")
            cursor.close()
        except Exception:
            pass

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def ensure_schema_upgrades(engine):
    """Ensures existing SQLite / Postgres tables receive new columns and default seeds."""
    from sqlalchemy import text
    with engine.connect() as conn:
        if engine.dialect.name == "sqlite":
            try:
                cols = [row[1] for row in conn.execute(text("PRAGMA table_info(assets)")).fetchall()]
                if "region" not in cols:
                    conn.execute(text("ALTER TABLE assets ADD COLUMN region VARCHAR(128) DEFAULT 'Central'"))
                    conn.commit()
            except Exception:
                pass

            try:
                cols = [row[1] for row in conn.execute(text("PRAGMA table_info(inspections)")).fetchall()]
                if "method" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN method VARCHAR(32) DEFAULT 'walkdown'"))
                if "analysis_status" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN analysis_status VARCHAR(32) DEFAULT 'skipped_no_model'"))
                if "claimed_by" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN claimed_by VARCHAR(64) DEFAULT NULL"))
                if "claimed_at" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN claimed_at DATETIME DEFAULT NULL"))
                if "submitted_at" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN submitted_at DATETIME DEFAULT NULL"))
                if "reviewed_at" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN reviewed_at DATETIME DEFAULT NULL"))
                if "previous_inspection_id" not in cols:
                    conn.execute(text("ALTER TABLE inspections ADD COLUMN previous_inspection_id VARCHAR(64) DEFAULT NULL"))
                conn.commit()
            except Exception:
                pass

            try:
                cols = [row[1] for row in conn.execute(text("PRAGMA table_info(inspection_images)")).fetchall()]
                if "quality_status" not in cols:
                    conn.execute(text("ALTER TABLE inspection_images ADD COLUMN quality_status VARCHAR(32) DEFAULT 'accepted'"))
                if "processing_status" not in cols:
                    conn.execute(text("ALTER TABLE inspection_images ADD COLUMN processing_status VARCHAR(32) DEFAULT 'complete'"))
                if "warning_confirmed_by" not in cols:
                    conn.execute(text("ALTER TABLE inspection_images ADD COLUMN warning_confirmed_by VARCHAR(64) DEFAULT NULL"))
                if "warning_confirmed_at" not in cols:
                    conn.execute(text("ALTER TABLE inspection_images ADD COLUMN warning_confirmed_at DATETIME DEFAULT NULL"))
                conn.commit()
            except Exception:
                pass

            try:
                cols = [row[1] for row in conn.execute(text("PRAGMA table_info(notifications)")).fetchall()]
                if "alert_level" not in cols:
                    conn.execute(text("ALTER TABLE notifications ADD COLUMN alert_level VARCHAR(32) DEFAULT 'informational'"))
                if "entity_type" not in cols:
                    conn.execute(text("ALTER TABLE notifications ADD COLUMN entity_type VARCHAR(64) DEFAULT NULL"))
                if "entity_id" not in cols:
                    conn.execute(text("ALTER TABLE notifications ADD COLUMN entity_id VARCHAR(64) DEFAULT NULL"))
                conn.commit()
            except Exception:
                pass

    # Ensure high-frequency composite indexes exist for fast dashboard/list queries
    try:
        with engine.connect() as conn:
            index_ddls = [
                "CREATE INDEX IF NOT EXISTS ix_insp_images_insp_del_created ON inspection_images (inspection_id, is_deleted, created_at)",
                "CREATE INDEX IF NOT EXISTS ix_detections_img_src ON detections (image_id, source)",
                "CREATE INDEX IF NOT EXISTS ix_detections_insp_sev ON detections (inspection_id, severity)",
                "CREATE INDEX IF NOT EXISTS ix_notifications_user_org_read_created ON notifications (user_id, organization_id, is_read, created_at)",
                "CREATE INDEX IF NOT EXISTS ix_proc_runs_img_created ON image_processing_runs (image_id, created_at)",
                "CREATE INDEX IF NOT EXISTS ix_inspections_org_status ON inspections (organization_id, status)",
            ]
            for ddl in index_ddls:
                try:
                    conn.execute(text(ddl))
                except Exception:
                    pass
            conn.commit()
    except Exception:
        pass

    # Seed development defaults
    try:
        from app.models.all_models import SeverityRule, PriorityRule, RepairTaskTemplate
        db = SessionLocal()
        try:
            if db.query(SeverityRule).count() == 0:
                default_sev_rule = SeverityRule(
                    version="v1.0-default",
                    weights={"crack_width": 0.35, "crack_length": 0.20, "crack_density": 0.20, "damage_type": 0.15, "material": 0.10},
                    thresholds={
                        "width_mm": {"minor": 1.0, "moderate": 3.0, "severe": 6.0, "critical": 10.0},
                        "length_mm": {"minor": 500, "moderate": 1500, "severe": 3000, "critical": 5000},
                        "density_pct": {"minor": 1.0, "moderate": 5.0, "severe": 10.0, "critical": 20.0},
                        "label": "Development default, not an engineering standard"
                    },
                    created_by="system",
                    is_development_default=True
                )
                db.add(default_sev_rule)

            if db.query(PriorityRule).count() == 0:
                default_prio_rule = PriorityRule(
                    version="v1.0-default",
                    weights={"severity": 0.40, "importance": 0.25, "progression": 0.15, "history": 0.10, "asset_type": 0.10},
                    risk_factors={"coastal_corrosion": 1.2, "heavy_freight_route": 1.3, "seismic_zone": 1.15, "label": "Development default, not an engineering standard"},
                    created_by="system",
                    is_development_default=True
                )
                db.add(default_prio_rule)

            if db.query(RepairTaskTemplate).count() == 0:
                templates = [
                    RepairTaskTemplate(damage_type="longitudinal", suggested_action="Epoxy injection and surface sealing along crack line", priority="medium", is_development_default=True),
                    RepairTaskTemplate(damage_type="transverse", suggested_action="Polyurethane grouting and structural stitch welding if active", priority="high", is_development_default=True),
                    RepairTaskTemplate(damage_type="alligator", suggested_action="Sub-base stabilization, milling and asphalt overlay", priority="high", is_development_default=True),
                    RepairTaskTemplate(damage_type="spalling", suggested_action="Chipping back to sound concrete, rust conversion on rebar, polymer patch mortar", priority="severe", is_development_default=True),
                    RepairTaskTemplate(damage_type="corrosion", suggested_action="Anti-carbonation coating and sacrificial galvanic anode installation", priority="medium", is_development_default=True),
                    RepairTaskTemplate(damage_type="exposed_reinforcement", suggested_action="Abrasive blast cleaning, zinc-rich primer application, structural repair mortar", priority="urgent_engineering_review", is_development_default=True),
                    RepairTaskTemplate(damage_type="potholes", suggested_action="Full-depth saw cutting, asphalt tack coat, compacted hot mix asphalt", priority="medium", is_development_default=True),
                    RepairTaskTemplate(damage_type="water_leakage", suggested_action="Crystalline waterproofing injection and drainage relief hole installation", priority="medium", is_development_default=True),
                    RepairTaskTemplate(damage_type="hairline", suggested_action="Penetrating silane/siloxane sealer application and routine monitoring", priority="low", is_development_default=True),
                ]
                for t in templates:
                    db.add(t)

            from app.models.all_models import MLModel
            if db.query(MLModel).count() == 0:
                seed_models = [
                    MLModel(
                        id="model-resnet18-v1",
                        name="ResNet-18 Crack Classifier",
                        version="v1.0.0",
                        task="Binary Crack Screening & XAI",
                        architecture="resnet18 (ONNX / TorchScript)",
                        dataset="CCIC (METU) & SDNET2018",
                        artifact_filename="infrascan_crack_resnet18.onnx",
                        deployed=True,
                        dice="—",
                        iou="—",
                        map50="—",
                        recall="0.982",
                        macro_f1="0.984",
                    ),
                    MLModel(
                        id="model-rfdetr-rdd2022",
                        name="RF-DETR Medium (RDD2022)",
                        version="v1.0.0",
                        task="Multi-Class Defect Localization",
                        architecture="rfdetr-medium (DINOv2)",
                        dataset="RDD2022 (D00, D10, D20, D40)",
                        artifact_filename="rdd2022_rfdetr_medium_best.pth",
                        deployed=True,
                        dice="—",
                        iou="—",
                        map50="0.684",
                        recall="0.712",
                        macro_f1="0.695",
                    ),
                    MLModel(
                        id="model-yolov8-fallback",
                        name="YOLOv8 Crack Detector (Fallback)",
                        version="v1.2.0",
                        task="Fallback Defect Localization",
                        architecture="yolov8 (768px)",
                        dataset="RDD2022 & Pavement Cracks",
                        artifact_filename="infrascan_yolo_v1_2_crack_best.pt",
                        deployed=True,
                        dice="—",
                        iou="—",
                        map50="0.641",
                        recall="0.668",
                        macro_f1="0.652",
                    ),
                    MLModel(
                        id="model-unet-crackseg9k",
                        name="U-Net Crack Segmentor (CrackSeg9k)",
                        version="v2.0.0",
                        task="Pixel-Level Crack Segmentation",
                        architecture="4-Stage U-Net (384x384)",
                        dataset="CrackSeg9k (CFD + Crack500)",
                        artifact_filename="infrascan_unet_crackseg9k_best.pth",
                        deployed=True,
                        dice="0.751",
                        iou="0.602",
                        map50="—",
                        recall="0.764",
                        macro_f1="0.751",
                    ),
                ]
                db.add_all(seed_models)
            db.commit()
        finally:
            db.close()
    except Exception:
        pass

