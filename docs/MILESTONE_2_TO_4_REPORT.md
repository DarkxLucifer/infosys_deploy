# InfraScan — AI-Powered Crack & Damage Assessment for Civil Infrastructure

**Milestone 2–4 Technical & Implementation Report (Weeks 3–8): AI Pipeline, Explainability, Geospatial Mapping, Reporting & Deployment**

| Prepared by | Programme | Milestones Covered | Reference Baseline |
| :--- | :--- | :--- | :--- |
| **Yashraj Ghadage** | Infosys Springboard Internship | Milestones 2, 3 & 4 (Weeks 3–8) | Milestone 1 Report & InfraScan Specification PDF (Modules 1–22) |

---

## 1. Executive Summary

Following the problem definition, dataset selection, exploratory data analysis (EDA), database design, and UI wireframes completed in **Milestone 1 (Weeks 1–2)**, **Milestones 2 through 4 (Weeks 3–8)** delivered the end-to-end **InfraScan** web platform (`apps/api` FastAPI backend + `frontend` React/TypeScript SPA), multi-stage deep learning inference pipeline, explainable AI (XAI) module, geospatial damage mapping, engineering review workflow, maintenance work-order management, certified multi-format reporting, and Dockerized deployment.

### Key Deliverables Verified in the Codebase
* **Multi-Stage AI Pipeline:** Stage 1 **ResNet-18** binary crack classifier (80% decision gate) $\rightarrow$ Stage 2A **RF-DETR Medium** multi-class road/concrete defect detector (FP16 GPU inference) $\rightarrow$ Stage 2B **YOLOv8** fallback detector $\rightarrow$ Stage 2C **U-Net** pixel-level crack segmentation (CrackSeg9k) $\rightarrow$ Stage 2D deterministic **Crack Geometry & Measurement** engine.
* **Explainable AI (XAI):** **Grad-CAM**, **Grad-CAM++**, **Multi-Scale Spatial Attention** (`layer3` + `layer4`), and **Bilateral Saliency** maps with `pure` and live-blended `blend` colormaps (`turbo`, `jet`, `viridis`, `inferno`) and a 5-Way Visual Explanation Pipeline.
* **Strict Engineering & RBAC Compliance:** Five isolated user roles (**Civil Engineer**, **Infrastructure Inspector**, **Maintenance Engineer**, **Infrastructure Manager**, **Administrator**), mandatory engineer sign-off gate before report issuance, uncalibrated pixel-vs-millimetre safeguards, and non-alarmist severity wording (`Critical / Requires Urgent Engineering Review`).
* **Performance & Latency Optimization:** Startup model preloading, bounding-box-cropped skeletonization & Euclidean Distance Transform (**64.4× faster** geometry extraction on high-resolution images: `22.93s` $\rightarrow$ `0.36s`), OpenCV fast PNG encoding, bulk database queries, parallel frontend fetching, and browser-cached image variants.

---

## 2. Milestone 1 Completion Summary (Weeks 1–2 Implementation)

While Milestone 1 focused on design and EDA, its core platform foundations were implemented and integrated into `infosys_deploy`:

| Milestone 1 Module | Implemented Components | Codebase Location |
| :--- | :--- | :--- |
| **Authentication & RBAC (Module 1)** | JWT access/refresh tokens, rotating `HttpOnly` refresh cookies, Argon2id/bcrypt password hashing, Google OAuth2 callback, 12-minute silent token refresh, 30-minute idle timeout, append-only `AuditLog` | `apps/api/app/routers/auth.py`, `apps/api/app/security/{jwt,password,tokens}.py`, `frontend/src/store/auth-context.tsx` |
| **Asset & Inspection Management (Module 2)** | Asset CRUD with GPS lat/lng auto-parsing, inspector assignment, 8-stage inspection lifecycle (`draft` $\rightarrow$ `assigned` $\rightarrow$ `images_uploaded` $\rightarrow$ `pending_review` $\rightarrow$ `reviewed` $\rightarrow$ `reported` $\rightarrow$ `closed`) | `apps/api/app/routers/assets.py`, `apps/api/app/routers/inspections.py`, `frontend/src/components/dashboard/{assets,inspections,inspection-detail}.tsx` |
| **Image Capture & Validation (Module 3)** | Multi-source upload (camera, gallery, drone), 7-check quality gate (format, resolution, file size, blur variance, low-light luminance, completeness, SHA-256 & pHash duplicate detection) | `apps/api/app/services/image_quality.py`, `apps/api/app/routers/upload.py`, `frontend/src/components/dashboard/inspection-new.tsx` |
| **Preprocessing Engine (Module 4)** | Deterministic `general_v1` pipeline: EXIF orientation correction, $\le 2048\text{px}$ standardization, bilateral denoising, CLAHE on LAB L-channel, gamma brightness, gray-world color normalization, unsharp mask, shadow/texture/edge enhancement, tiling plan | `apps/api/app/services/image_quality.py` (`preprocess_image`) |

---

## 3. Milestone 2: Crack Detection, Segmentation & Classification (Weeks 3–4)

### 3.1 Multi-Stage Deep Learning Cascade

```mermaid
flowchart LR
    A["Preprocessed Image<br/>(<=2048px PNG)"] --> B["Stage 1: ResNet-18<br/>Binary Classifier"]
    B -- "p_crack < 0.80" --> C["Sound Concrete Surface<br/>(No Visible Damage)"]
    B -- "p_crack >= 0.80" --> D["Stage 2A: RF-DETR Medium<br/>(RDD2022, FP16)"]
    D -- "0 detections" --> E["Stage 2B: YOLOv8<br/>Fallback Detector (imgsz=768)"]
    D -- "defects found" --> F["Stage 2C: U-Net<br/>Segmentation (384x384)"]
    E --> F
    F --> G["Stage 2D: Crack Geometry<br/>(Skeleton + EDT + PCA)"]
    G --> H["Stage 2E: Explainable AI<br/>(4 Attribution Maps)"]
```

### 3.2 Implemented Models & Artifacts (`storage/models/`)

| Stage | Task | Architecture & Artifact | Configuration & Notes | Service File |
| :--- | :--- | :--- | :--- | :--- |
| **Stage 1** | Binary Crack Screening | **ResNet-18** (`infrascan_crack_resnet18_weights.pth`, `.onnx`, `_torchscript.pt`) | `224×224` input, ImageNet normalization, calibrated decision gate `0.80` (`model_metadata.json`) | `apps/api/app/services/classifier.py` |
| **Stage 2A** | Multi-Class Defect Detection | **RF-DETR Medium** (`rdd2022_rfdetr_medium_best.pth`) | RDD2022 classes (`D00` Longitudinal, `D10` Transverse, `D20` Alligator, `D40` Pothole), threshold `0.20`, FP16 CUDA optimization | `apps/api/app/services/rfdetr_detector.py` |
| **Stage 2B** | Fallback Defect Detection | **YOLOv8** (`infrascan_yolo_v1_2_crack_best.pt`) | Runs automatically when RF-DETR finds `0` defect boxes (`conf=0.10`, `imgsz=768`) | `apps/api/app/services/yolo_detector.py` |
| **Stage 2C** | Pixel-Level Crack Segmentation | **U-Net** (`infrascan_unet_crackseg9k_best.pth`) | `384×384` input, trained on CrackSeg9k (checkpoint validation Dice: `75.14%`), outputs binary mask & overlay | `apps/api/app/services/unet_segmentor.py` |

### 3.3 Crack Geometry & Measurement Engine (`services/crack_geometry.py`)
From the U-Net binary mask, `extract_crack_geometry()` computes deterministic structural metrics:
1. **Surface & Coverage Metrics:** Total crack area ($\text{px}$ and $\text{mm}^2$ if calibrated), crack coverage percentage, and unaffected surface area.
2. **Connected Components (`CR-001`, `CR-002`, ...):** Filters noise below `min_region_area_px = 10` and ranks components by area.
3. **Centerline Length & Branching:** Crops each component to its bounding box, runs `skimage.morphology.skeletonize()`, counts 8-connected branch junctions ($\text{degree} \ge 3$) via `cv2.filter2D`, and integrates orthogonal ($1.0$) and diagonal ($\sqrt{2}$) steps.
4. **Crack Width (Aperture):** Applies Euclidean Distance Transform (`cv2.distanceTransform(..., cv2.DIST_L2, 5)`) sampled along the skeleton centerline ($\text{width} = 2 \times \text{distance}$) for mean, median, and maximum width.
5. **Orientation & Rule-Based Crack Type:** Computes principal axis orientation $[0^\circ, 180^\circ)$ via PCA (`np.linalg.eigh`) to suggest `Transverse (Horizontal)`, `Longitudinal (Vertical)`, `Diagonal / Oblique`, or `Alligator / Interconnected`.
6. **Calibration Rule:** Displays measurements in `mm` / `mm²` only when `mm_per_pixel` optical calibration is present; otherwise reports in `px` marked `"not calibrated"`.

---

## 4. Milestone 3: Damage Assessment, Explainable AI, Mapping & Dashboards (Weeks 5–6)

### 4.1 Damage Severity Assessment Engine (`services/damage_assessment.py`)
* **Categories:** `No Visible Damage`, `Minor Damage`, `Moderate Damage`, `Severe Damage`, and `Critical / Requires Urgent Engineering Review` (strictly avoiding automated "unsafe" declarations per specification).
* **Dual Evaluation Mode:** Evaluates calibrated crack width in millimetres when `mm_per_pixel` is set, and falls back to scale-invariant crack surface density & morphology rules when uncalibrated.

### 4.2 Explainable AI (XAI) Module (`services/explainable_ai.py`, `explainable-ai-section.tsx`)
Provides transparent visual attribution for ResNet-18 predictions with four mathematically distinct methods:

| Method | Layer / Space | Formulation & Purpose |
| :--- | :--- | :--- |
| **Grad-CAM** | ResNet-18 `layer4` ($7 \times 7$) | Global-average-pooled class gradients ($\alpha_k^c$) highlighting macro structural defect zones. |
| **Grad-CAM++** | ResNet-18 `layer4` ($7 \times 7$) | 2nd & 3rd order gradient weighting with 95th-percentile focal sharpening (`^1.8`) to isolate peak fracture epicenters. |
| **Spatial Attention Map** | `layer3` ($14 \times 14$) + `layer4` ($7 \times 7$) | Multi-scale L2 channel activation energy ($0.55 \cdot \|\text{layer3}\|_2 + 0.45 \cdot \|\text{layer4}\|_2$) capturing crack perimeters and surface texture. |
| **Saliency Map** | Input pixel space ($H \times W$) | Full-resolution input gradient magnitude ($\max_c |\nabla_X Y^c|$) with 98th-percentile clamping and bilateral edge-preserving filtering. |

* **Visualization Controls:** Supports **5-Way Unified Visual Explanation Pipeline** (`Original Photo` $\rightarrow$ `Crack Detection` $\rightarrow$ `Segmentation Mask` $\rightarrow$ `AI Attention / Grad-CAM` $\rightarrow$ `Damage Assessment`), three display modes (**Blend** with real-time 0–100% opacity slider, **Split** side-by-side, **Heatmap** pure colormap), and four colormaps (`turbo`, `jet`, `viridis`, `inferno`).

### 4.3 Geospatial Damage Mapping & Historical Analytics
* **Geospatial Map (`pages/damage-map.tsx`, `routers/assets.py`):** Built with **Leaflet.js** and **OpenStreetMap**, displaying severity-coded asset markers, region/severity filters, and live damage summaries.
* **Progression & Analytics (`pages/damage-analytics.tsx`, `routers/analytics.py`, `lib/rules.ts`):** Enforces the Progression Gate (`evaluateProgression()`), permitting percentage delta comparison only when viewpoint, calibrated scale (`mm_per_pixel`), and image registration align.

### 4.4 Role-Based Access Control (RBAC) Matrix (`lib/rules.ts`, `App.tsx`, `sidebar.tsx`)

| Role | Permitted Modules & Actions | Restricted From |
| :--- | :--- | :--- |
| **Civil Engineer** | Engineering Review Dashboard, Review Queue (`/app/review`), XAI & Geometry Analysis, Confirm/Correct/Reject & Sign-Off, Reports (`/app/reports`), Read-only Assets/Inspections/Map/Analytics | Registering assets, assigning inspectors, creating inspections, Maintenance work orders, Admin console |
| **Infrastructure Inspector** | Inspector Dashboard, Register Assets, Create & Manage Assigned Inspections, Camera/Upload + GPS + Quality Check, View AI Results, Submit for Review | Engineer Review Queue sign-off, Maintenance work orders, Organization Reports, Admin console |
| **Maintenance Engineer** | Maintenance Dashboard & Work Orders (`/app/maintenance`), Schedule/Assign Repairs, Track Progress (`open` $\rightarrow$ `in_progress` $\rightarrow$ `closed` with resolution note), View Assets/Analytics/Map | Creating assets/inspections, Review Queue sign-off, Organization Reports, Admin console |
| **Infrastructure Manager** | Manager Dashboard, Monitor Assets, Assign Inspectors, Damage Map & Analytics, Review Engineering Assessments, Oversee Maintenance, Generate Management Reports (`/app/reports`) | Admin user/model/system configuration, creating field inspection uploads |
| **Administrator** | Admin Dashboard & Sub-routes (`/app/admin/{users,models,audit,health}`), User Approval/Invites/Roles, Model Registry Deploy/Rollback, Audit Logs, Platform Health, Full Network Data | — |

---

## 5. Milestone 4: Reporting, Performance Optimization & Deployment (Weeks 7–8)

### 5.1 Automated Reporting & Maintenance Workflows
* **Engineering & Management Reports (`routers/reports.py`, `services/reporting.py`, `pages/reports.tsx`):** Enforces the engineer sign-off gate (`reviewed`, `reported`, `closed`) before generating versioned **PDF, CSV, XLSX, and JSON** reports with SHA-256 integrity checksums.
* **Maintenance Work Orders (`routers/work_orders.py`, `components/dashboard/maintenance.tsx`):** Supports priority classification, repair task templates, due dates, team assignment, and audited status transitions.
* **Notifications (`routers/notifications.py`, `notifications-center.tsx`):** Role-scoped notifications for inspection assignment, review readiness, work-order updates, and critical engineering alerts.

### 5.2 Measured Performance Optimizations
During Milestone 4 integration testing on real field images (`C:\Users\yashr\Downloads\crcack`), three major bottlenecks were profiled and resolved:

1. **Crack Geometry Optimization (`services/crack_geometry.py`):** Cropped connected components to bounding boxes before `skeletonize()` / `distanceTransform()` and vectorized `compute_skeleton_centerline()`.
   * On `mick-haupt-7Kv1Elbagcc-unsplash.jpg` (5.95 MB): geometry extraction dropped from **`22.929s` $\rightarrow$ `0.356s` (64.4× speedup)**; warm end-to-end processing dropped from **`31.152s` $\rightarrow$ `5.648s` (5.5× faster)**.
   * On `crack.jpg` (46.0 KB): geometry extraction dropped from **`1.977s` $\rightarrow$ `0.144s` (13.7× speedup)** (~`3.0s` warm processing).
2. **Preprocessing Encoding (`services/image_quality.py`):** Replaced slow Python PIL `optimize=True` PNG saving with C++ OpenCV `IMWRITE_PNG_COMPRESSION=1` and fast OpenCV JPEG thumbnail encoding.
3. **Inspection Detail Page Load (`routers/upload.py`, `inspection-detail.tsx`):** Eliminated $2 \times N$ N+1 database queries via bulk `IN (...)` queries, removed blocking synchronous AI inference from `GET /inspections/{id}/images`, slimmed redundant JSON keys, parallelized frontend `Promise.all(...)` fetches, and enabled browser caching (`Cache-Control: private, max-age=3600`) on versioned image variants.

### 5.3 Containerization & Deployment
* **Backend & Frontend Packaging:** FastAPI (`apps/api/app/main.py`) serves both the `/api/v1/*` REST API and the compiled Vite React SPA (`frontend/dist`) inside a unified Docker container (`apps/api/Dockerfile`, `docker-compose.yml`).
* **Startup Model Preloading:** ResNet-18, RF-DETR Medium, U-Net, YOLOv8, and the XAI service are preloaded during FastAPI `lifespan` startup.
* **Live Deployment:** Deployed and verified end-to-end on Hugging Face Space (`Yashraj9696/Test`).

---

## 6. Scope Alignment & Current Boundaries

To maintain strict accuracy between the specification PDF and the implemented system:
* **Implemented & Active:** Full web application (React + TypeScript + Tailwind + Leaflet), FastAPI backend, SQLite/PostgreSQL-compatible SQLAlchemy ORM, ResNet-18 + RF-DETR Medium + YOLOv8 + U-Net + Crack Geometry + XAI (4 methods) + Damage Assessment + Multi-format Reports + RBAC + Work Orders.
* **Architectural / Optional Items Not Active in Current Deployment:**
  * Separate **React Native / Expo** mobile application (mobile capture is currently handled via responsive web camera/upload in the browser).
  * External **Redis**, **MinIO/S3**, and **PostGIS** services (the current container deployment uses local filesystem storage in `storage/` and SQLite/SQLAlchemy).
  * Trained weights for **non-crack surface defects** (spalling, corrosion, exposed reinforcement, delamination) — current trained weights cover binary concrete cracks (ResNet-18, U-Net) and road/pavement defects (`D00`, `D10`, `D20`, `D40` via RF-DETR Medium).
