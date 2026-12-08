 # InfraScan — AI-Powered Crack & Damage Assessment for Civil Infrastructure

**Milestone 2–4 Technical & Implementation Report (Weeks 3–8): AI Pipeline, Explainability, Geospatial Mapping, Reporting & Deployment**

| Prepared by | Programme | Milestones Covered | Reference Baseline |
| :--- | :--- | :--- | :--- |
| **Yashraj Ghadage** | Infosys Springboard Internship | Milestones 2, 3 & 4 (Weeks 3–8) | Milestone 1 Report & InfraScan Specification PDF (Modules 1–22) |

---

## 1. Executive Summary

Following the problem definition, dataset selection, exploratory data analysis (EDA), database design, and UI wireframes established in **Milestone 1 (Weeks 1–2)**, **Milestones 2 through 4 (Weeks 3–8)** delivered the complete **InfraScan** web platform, multi-stage deep learning inference pipeline, explainable AI (XAI) module, geospatial damage mapping, engineering review workflow, maintenance work-order management, certified multi-format reporting, and containerized cloud deployment.

### Key Capabilities Delivered
* **Multi-Stage AI Inference Pipeline:** Stage 1 binary crack screening using **ResNet-18** (with a calibrated 80% decision gate) followed by Stage 2 multi-class defect localization (**RF-DETR Medium** with **YOLOv8** fallback), pixel-level crack segmentation (**U-Net**), and deterministic mathematical **Crack Geometry & Measurement** extraction.
* **Explainable AI (XAI) Visualization:** Four distinct visual attribution methods (**Grad-CAM**, **Grad-CAM++**, **Multi-Scale Spatial Attention**, and **Bilateral Saliency**) integrated into a 5-Way Unified Visual Explanation Pipeline with live blending, side-by-side split comparison, and isolated heatmap views.
* **Strict Engineering & Role-Based Governance:** Five distinct user roles (**Civil Engineer**, **Infrastructure Inspector**, **Maintenance Engineer**, **Infrastructure Manager**, **Administrator**), a mandatory engineer sign-off gate before official report issuance, pixel-vs-millimetre calibration safeguards, and non-alarmist severity terminology (`Critical / Requires Urgent Engineering Review`).
* **End-to-End Performance Optimization:** Startup model preloading, bounding-box-cropped skeletonization and Euclidean Distance Transform for crack geometry, fast image encoding, bulk database querying, parallel frontend data fetching, and browser-cached image delivery.

---

## 2. Milestone 1 Foundation Implemented (Weeks 1–2)

The core platform foundations designed in Milestone 1 were built and integrated into the operational system:

| Specification Module | Implemented Workflow & Capabilities |
| :--- | :--- |
| **Module 1: User Authentication & Role-Based Access** | Token-based authentication with rotating refresh sessions, salted password hashing (Argon2id/bcrypt), optional Google OAuth2 sign-in, silent session refresh, idle inactivity timeout, strict role-based route and action enforcement, and an append-only audit log. |
| **Module 2: Infrastructure Asset & Inspection Management** | Registration and management of bridges, roads, tunnels, retaining walls, dams, and concrete structures with GPS coordinates, material metadata, inspector assignment, and an 8-stage inspection lifecycle from setup through engineering sign-off and closure. |
| **Module 3: Image Capture & Upload** | Multi-source image acquisition (camera capture, gallery upload, drone imagery) backed by a 7-check automated quality gate covering format validation, resolution, file size, blur detection, low-light detection, completeness, and hash-based duplicate elimination. |
| **Module 4: Infrastructure Image Preprocessing Engine** | Deterministic enhancement pipeline applying EXIF orientation correction, resolution standardization (up to 2048 px), edge-preserving bilateral denoising, contrast enhancement (CLAHE), gamma brightness correction, gray-world color normalization, sharpening, shadow/texture/edge enhancement, and tiling preparation. |

---

## 3. Milestone 2: Crack Detection, Segmentation & Classification (Weeks 3–4)

### 3.1 Multi-Stage Deep Learning Cascade

To balance fast screening on sound surfaces with high-precision localization and pixel-level measurement on damaged structures, InfraScan executes a sequential AI cascade:

1. **Stage 1 — Binary Crack Screening (ResNet-18):** Evaluates whether the preprocessed concrete or pavement image contains visible cracking. Images below the calibrated **80% crack probability threshold** are classified as sound surface (`No Visible Damage`), skipping unnecessary Stage 2 localization and segmentation.
2. **Stage 2A — Multi-Class Defect Detection (RF-DETR Medium):** For images passing the 80% crack gate, a transformer-based detector trained on multi-national road damage data (RDD2022) localizes bounding boxes across four defect classes: **Longitudinal Crack (D00)**, **Transverse Crack (D10)**, **Alligator Crack (D20)**, and **Pothole (D40)**, running with FP16 GPU acceleration when CUDA is available.
3. **Stage 2B — Fallback Defect Detection (YOLOv8):** If RF-DETR detects zero bounding boxes on an image flagged as cracked by Stage 1, a YOLOv8 detector runs automatically as a secondary localization fallback.
4. **Stage 2C — Pixel-Level Crack Segmentation (U-Net):** A 4-stage encoder-decoder U-Net model trained on pixel-level crack masks (CrackSeg9k, validation Dice 75.14%) predicts a binary crack mask and generates a semi-transparent visual overlay highlighting exact fracture boundaries.

### 3.2 Crack Geometry & Measurement Engine (Module 9)
From the binary segmentation mask, the geometry engine extracts deterministic engineering metrics:

* **Surface Coverage:** Computes total crack area, inspected surface area, crack coverage percentage, and unaffected surface area.
* **Connected Component Analysis:** Filters out sub-threshold noise specks and isolates individual crack segments ranked by area.
* **Centerline Length & Branching:** Skeletonizes each isolated crack component to a single-pixel medial axis, detects bifurcation junctions (degree ≥ 3), and integrates orthogonal (1.0) and diagonal (√2) steps to calculate true centerline length.
* **Crack Width (Aperture):** Applies a Euclidean Distance Transform to measure local thickness along the skeleton centerline, reporting mean, median, and maximum crack width.
* **Orientation & Structural Type Classification:** Uses Principal Component Analysis (PCA) on crack pixel coordinates to determine dominant orientation in `[0°, 180°)` and categorize cracks as Transverse (Horizontal), Longitudinal (Vertical), Diagonal / Oblique, or Alligator / Interconnected.
* **Calibration Safeguard:** Physical units (`mm`, `mm²`) are reported only when an optical scale calibration factor is available; otherwise, all dimensions are reported strictly in pixels (`px`) and labeled as uncalibrated.

---

## 4. Milestone 3: Damage Assessment, Explainable AI, Mapping & Dashboards (Weeks 5–6)

### 4.1 Damage Severity Assessment Engine (Module 10)
* **Severity Categories:** Classifies surface condition into **No Visible Damage**, **Minor Damage**, **Moderate Damage**, **Severe Damage**, and **Critical / Requires Urgent Engineering Review**. Consistent with specification safety rules, the platform never automatically declares a structure unsafe.
* **Calibrated & Scale-Invariant Assessment:** Uses calibrated crack width thresholds when optical scale is provided, and falls back to scale-invariant crack density and morphological criteria when uncalibrated.

### 4.2 Explainable AI (XAI) Module (Module 12 & Module 18)
To help civil engineers understand which regions influenced the AI classification, InfraScan generates four mathematically distinct visual attributions:

| Attribution Method | Target Representation | Analytical Purpose |
| :--- | :--- | :--- |
| **Grad-CAM** | Deep semantic feature layer | Highlights broad structural regions contributing positively to the crack classification score. |
| **Grad-CAM++** | Higher-order gradient weighting | Uses second- and third-order gradient derivatives with percentile sharpening to pinpoint concentrated fracture epicenters. |
| **Spatial Attention Map** | Multi-scale feature fusion | Combines intermediate edge-texture activations with deep semantic activations to map crack perimeters and surface context. |
| **Saliency Map** | Input pixel gradient space | Traces high-resolution pixel-level sensitivity along fine fracture trajectories using edge-preserving filtering. |

The interactive workspace presents a **5-Way Unified Visual Explanation Pipeline** (`Original Photo` → `Crack Detection` → `Segmentation Mask` → `AI Attention / Grad-CAM` → `Damage Assessment`), supporting live opacity blending (0–100%), side-by-side split view, pure heatmap mode, and four scientific colormaps (`Turbo`, `Jet`, `Viridis`, `Inferno`).

### 4.3 Geospatial Damage Mapping & Progression Analysis (Modules 14 & 15)
* **Geospatial Damage Map:** Built with **Leaflet.js** and **OpenStreetMap**, displaying asset markers color-coded by damage severity along with region filtering, GPS coordinate validation, and portfolio summaries.
* **Historical Progression Tracking:** Compares current and prior inspections while enforcing the Progression Gate—percentage delta changes are displayed only when both inspections share a comparable viewpoint, calibrated optical scale, and image registration.

### 4.4 Role-Specific Dashboards & Access Governance (Modules 1 & 17)

| User Role | Primary Responsibilities & Permitted Access | Restricted Actions |
| :--- | :--- | :--- |
| **Civil Engineer** | Analyze AI findings, inspect detection/segmentation overlays, review crack geometry & XAI maps, confirm/correct/reject detections, sign off assessments, provide repair recommendations, and generate certified reports. | Asset registration, inspector assignment, field inspection creation, maintenance work-order execution, and platform administration. |
| **Infrastructure Inspector** | Register infrastructure assets, manage assigned inspections, capture/upload imagery with GPS details, resolve image quality warnings, view AI results, and submit inspections for review. | Engineering review sign-off, maintenance work orders, organization report management, and platform administration. |
| **Maintenance Engineer** | Create and manage maintenance work orders, schedule and assign repair teams, track repair progress (`open` → `in progress` → `closed`), and verify completion with mandatory resolution notes. | Asset/inspection creation, engineering review sign-off, organization report management, and platform administration. |
| **Infrastructure Manager** | Monitor all assets, assign inspection tasks, view damage maps and analytics, review engineering assessments, oversee maintenance plans and teams, and generate management reports. | Platform administration (users/models/system settings) and field image uploads. |
| **Administrator** | Manage user accounts and approvals, assign roles and permissions, oversee infrastructure data, manage AI model versions and rollbacks, monitor system health and audit logs, and configure notifications. | — |

---

## 5. Milestone 4: Reporting, Performance Optimization & Deployment (Weeks 7–8)

### 5.1 Automated Reporting, Work Orders & Notifications (Modules 16, 19 & 20)
* **Certified Inspection & Management Reports:** Enforces an engineering sign-off gate before official reports can be issued, generating versioned exports in **PDF, CSV, Excel (XLSX), and JSON** formats with integrity checksums.
* **Maintenance Prioritization & Work Orders:** Supports priority levels from routine monitoring to urgent engineering review, repair templates, scheduling, and audited status transitions.
* **Notifications & Alerts:** Delivers role-scoped notifications for inspection assignments, pending reviews, critical damage findings, and maintenance updates.

### 5.2 System Performance Optimizations (Module 22)
End-to-end profiling on real high-resolution field crack photographs identified and resolved key latency bottlenecks:

1. **Crack Geometry Acceleration:** Cropping each connected crack component to its bounding box prior to skeletonization and Euclidean Distance Transform, combined with vectorized neighbor/edge integration, reduced geometry extraction time on high-resolution imagery by **64×** (from ~22.9 seconds to ~0.36 seconds), bringing total warm processing time down to ~5.6 seconds on large images and ~3.0 seconds on standard images.
2. **Fast Image Encoding:** Switching preprocessed image serialization to fast C++ level-1 PNG compression and area-interpolated JPEG thumbnails eliminated multi-second Python encoding overhead.
3. **Inspection Workspace Responsiveness:** Replacing per-image N+1 database queries with bulk queries, removing blocking AI inference from list endpoints, slimming redundant response payloads, parallelizing frontend API calls, and enabling browser caching on versioned image variants significantly improved page load times after image upload.

### 5.3 Containerization & Cloud Deployment
* **Unified Container Architecture:** The backend REST API, AI inference services, and compiled frontend web application are packaged together in a Docker container for reproducible cloud deployment.
* **Startup Model Preloading:** All deep learning models (ResNet-18, RF-DETR Medium, U-Net, YOLOv8, and the XAI engine) are preloaded during server startup so initial user uploads do not incur cold-start loading delays.

---

## 6. Testing & Validation (Module 22)

Prior to containerization and cloud deployment, the integrated InfraScan platform underwent multi-layer verification aligned with Module 22 (Final Integration, Testing & Deployment) and Section 9 (Performance Metrics) of the specification baseline.

### 6.1 Testing Matrix & Validation Outcomes

| Verification Domain | Test Objectives & Verified Outcomes |
| :--- | :--- |
| **API Validation** | Confirmed strict schema validation, HTTP status handling, reference taxonomy completeness, dataset benchmark endpoints, and consistent error responses across all inspection, analytics, and reporting endpoints. |
| **Image Processing & Quality Testing** | Verified the 7-check automated quality gate (format, resolution, size, blur variance, illumination, integrity, and perceptual-hash duplicate detection), deterministic enhancement outputs, and interactive crop/rotate re-inference workflows. |
| **Detection, Classification & Segmentation Model Testing** | Validated Stage 1 binary crack screening (ResNet-18 calibrated 80% threshold), Stage 2 multi-class localization (RF-DETR Medium with automated YOLOv8 fallback), pixel-level U-Net segmentation (75.14% validation Dice), and stale-detection cleanup when inspection photos are replaced. |
| **Crack Geometry, Severity & XAI Verification** | Verified centerline length integration, distance-transform width profiling, PCA orientation rules, calibrated millimetre vs. uncalibrated pixel safeguards, non-alarmist severity classification, and four-method visual attribution overlays. |
| **Security & RBAC Testing** | Validated salted password hashing, rotating refresh sessions, multi-tenant isolation, append-only audit logging, and strict five-role permission enforcement—confirming that official report generation remains locked until civil engineer sign-off. |
| **End-to-End & Performance Testing** | Verified full inspection-to-work-order-to-report lifecycles (SHA-256 checksummed PDF, CSV, XLSX, JSON exports), geospatial map rendering, progression gating, and warm pipeline latency (~3.0–5.6s end-to-end after 64× geometry optimization). |

### 6.2 Automated Test Execution Summary

* **Backend Automated Test Suite:** Ran **78** automated checks across authentication, RBAC, asset/inspection workflows, quality validation, crack measurement, severity rules, analytics, reporting, and pipeline integration (**76 passed**; 2 synthetic-image integration assertions highlighted confidence-threshold sensitivity on simple drawn lines relative to real concrete photographs).
* **UI & Build Verification:** Verified clean frontend TypeScript compilation, production bundling, light-mode visual consistency, and multi-role browser workflow navigation.

---

## 7. Scope Alignment & Current Boundaries

To keep documentation strictly aligned with the current system:
* **Operational Capabilities:** Full web platform, JWT/OAuth2 authentication, 5-role RBAC, asset and inspection management, 7-check image quality audit, deterministic preprocessing, ResNet-18 + RF-DETR + YOLOv8 + U-Net + Crack Geometry + 4-method XAI pipeline, damage severity assessment, Leaflet/OpenStreetMap geospatial mapping, progression analytics, maintenance work orders, and PDF/CSV/XLSX/JSON reporting.
* **Planned / Optional Specification Components Not Active in Current Deployment:**
  * Separate native mobile application (mobile capture is currently supported via the responsive web browser interface).
  * External distributed cache, cloud object storage, and spatial database extensions (current deployment uses relational database storage and local persistent storage).
  * Trained weights for non-crack surface defects such as spalling, corrosion, exposed reinforcement, and delamination (current models focus on binary concrete cracks and road/pavement defect classes).
