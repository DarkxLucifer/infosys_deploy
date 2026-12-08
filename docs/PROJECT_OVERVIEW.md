# InfraScan — Project Overview & Complete System Working Guide

**Project Title:** InfraScan – AI-Powered Crack & Damage Assessment for Civil Infrastructure  
**Document Type:** Comprehensive System Overview & Functional Working Guide  
**Prepared by:** Yashraj Ghadage  
**Programme:** Infosys Springboard Internship  

---

## 1. Introduction & Project Purpose

InfraScan is an AI-assisted civil infrastructure inspection and structural damage assessment platform. It is designed to help civil engineers, field inspectors, maintenance teams, and infrastructure managers detect, localize, segment, measure, and evaluate visible cracks and surface defects in images of civil structures.

Modern civil infrastructure—including highway bridges, road corridors, concrete buildings, tunnels, retaining walls, and dams—requires regular visual inspection to detect early signs of structural deterioration. Manual inspection and manual measurement of crack networks across thousands of field photographs is time-consuming, subjective, and difficult to track consistently across repeated visits. InfraScan addresses this challenge by combining deterministic computer vision, multi-stage deep learning, explainable artificial intelligence, geospatial mapping, and structured engineering governance into a single web platform.

A core principle of InfraScan is that **all AI-generated outputs serve strictly as decision support, never as an automated engineering verdict**. Qualified civil engineers review, confirm, correct, or reject AI findings before any official inspection report is issued, and the system never automatically declares a structure unsafe.

---

## 2. Project Objectives & Core Capabilities

1. **Automated Crack & Defect Identification:** Screen infrastructure photographs for visible cracking and localize multi-class surface defects with bounding boxes and confidence scores.
2. **Pixel-Level Crack Segmentation:** Generate high-resolution binary crack masks and visual overlays that trace exact fracture boundaries, including thin and branching cracks.
3. **Deterministic Crack Geometry & Dimension Estimation:** Measure crack area, coverage percentage, centerline length, branch junctions, mean/median/maximum crack width, and principal orientation angle.
4. **Calibration-Aware Engineering Rules:** Report physical dimensions in millimetres only when verified optical calibration is available; otherwise, report all measurements strictly in pixels marked as uncalibrated.
5. **Damage Severity & Maintenance Prioritization:** Classify visible surface damage into standardized severity tiers and translate engineer-approved findings into prioritized maintenance work orders.
6. **Explainable AI Transparency:** Provide four distinct visual attribution methods so engineers can inspect which image regions influenced the AI model's classification.
7. **Geospatial Mapping & Historical Progression:** Map damaged assets geographically and compare condition changes across repeated inspections when viewpoints and calibrated scales match.
8. **Role-Governed Workflow & Certified Reporting:** Enforce strict role-based access control across five operational roles and generate tamper-evident inspection reports in PDF, CSV, Excel, and JSON formats.

---

## 3. Target Infrastructure & Defect Coverage

InfraScan supports asset registration and inspection tracking across major civil infrastructure categories, with primary AI model coverage focused on concrete surfaces and road pavements where public annotated datasets are available.

| Infrastructure Type | Typical Visible Defects | Current AI Coverage |
| :--- | :--- | :--- |
| **Roads and Pavements** | Longitudinal cracks, transverse cracks, alligator fatigue cracking, potholes | Primary coverage via binary screening, multi-class detection, and pixel segmentation |
| **Concrete Surfaces (Decks, Walls)** | Surface cracks, hairline fissures, branching crack networks | Strong coverage via binary crack classification and pixel segmentation |
| **Bridges** | Deck and girder surface cracks, joint deterioration | Supported through concrete crack screening, segmentation, and geometry extraction |
| **Buildings** | Wall and facade cracks, plaster fissures | Supported through concrete crack classification and segmentation |
| **Tunnels, Dams & Retaining Walls** | Structural cracks, surface deterioration | Asset registration, inspection management, and baseline crack analysis supported |

### Public Dataset Foundation
The AI models integrated into InfraScan are trained and evaluated on complementary public infrastructure datasets aligned to distinct vision tasks:
* **SDNET2018 & Concrete Crack Images (CCIC):** Image-level cracked vs. uncracked concrete classification across bridge decks, walls, and pavements.
* **RDD2022 (Road Damage Dataset):** Multi-class bounding-box object detection covering Longitudinal Cracks (D00), Transverse Cracks (D10), Alligator Cracks (D20), and Potholes (D40).
* **CrackForest (CFD) & Crack500:** Pixel-level ground-truth crack masks used to train and validate crack segmentation networks.

---

## 4. System Architecture & Technology Overview

InfraScan is organized into four decoupled layers so user interfaces, security governance, AI inference engines, and persistent storage operate cleanly and reliably.

```
+------------------------------------------------------------------------+
| 1. PRESENTATION LAYER (Web Application)                                |
|    - Role-specific dashboards (Inspector, Engineer, Manager,           |
|      Maintenance, Administrator)                                       |
|    - Inspection capture & upload workspace with quality audit drawer   |
|    - Explainable AI interactive canvas (Blend, Split, Heatmap)         |
|    - Geospatial Damage Map & Damage Analytics dashboards               |
|    - Review Queue, Maintenance Board, Reports, User Profile            |
+------------------------------------------------------------------------+
                                   |
                                   v  (Authenticated REST / JSON)
+------------------------------------------------------------------------+
| 2. API GATEWAY & APPLICATION LAYER                                     |
|    - JWT & OAuth2 authentication, rotating refresh sessions            |
|    - Role-Based Access Control (RBAC) & multi-tenant scoping           |
|    - Input validation, rate-safe concurrency locking, audit logging     |
+------------------------------------------------------------------------+
                                   |
                                   v  (Service Orchestration)
+------------------------------------------------------------------------+
| 3. AI & ENGINEERING SERVICES LAYER                                     |
|    - Image Quality Engine (7 validation checks)                        |
|    - Deterministic Preprocessing Engine (enhancement & normalization)    |
|    - Stage 1: ResNet-18 Binary Crack Classifier                        |
|    - Stage 2A/2B: RF-DETR Medium & YOLOv8 Defect Detectors             |
|    - Stage 2C: U-Net Pixel-Level Crack Segmentor                       |
|    - Stage 2D: Mathematical Crack Geometry & Measurement Engine        |
|    - Stage 2E: Explainable AI Attribution Engine                       |
|    - Damage Severity Scoring & Multi-Format Report Generator           |
+------------------------------------------------------------------------+
                                   |
                                   v  (Persistence & Artifacts)
+------------------------------------------------------------------------+
| 4. DATA & STORAGE LAYER                                                |
|    - Relational database (users, organizations, assets, inspections,   |
|      images, detections, measurements, reviews, work orders, logs)     |
|    - Persistent artifact storage (originals, processed images,         |
|      detection overlays, segmentation masks, geometry, XAI heatmaps)   |
+------------------------------------------------------------------------+
```

### Technology Stack Summary

| Layer | Technologies Used |
| :--- | :--- |
| **Frontend Web Interface** | React, TypeScript, Tailwind CSS, Leaflet.js with OpenStreetMap, responsive data tables and charts |
| **Backend API Server** | Python, FastAPI, Pydantic, SQLAlchemy ORM |
| **AI & Computer Vision** | PyTorch, TorchVision, ONNX Runtime, OpenCV, NumPy, scikit-image, PIL |
| **Models Integrated** | ResNet-18 (classification & XAI), RF-DETR Medium (detection), YOLOv8 (fallback detection), U-Net (segmentation) |
| **Database & Deployment** | Relational SQL database (SQLite / PostgreSQL-compatible), Docker containerization |

---

## 5. User Roles & Access Governance

InfraScan enforces strict Role-Based Access Control (RBAC) across both backend API endpoints and frontend navigation routes. Each authenticated user is assigned a single operational role within their organization.

| Role | Permitted Modules & Operations | Restricted Operations |
| :--- | :--- | :--- |
| **Infrastructure Inspector** | Register new infrastructure assets; create and manage assigned inspections; capture camera photos or upload gallery/drone images; record GPS coordinates; review image quality warnings; view AI predictions; submit completed inspections for engineering review. | Cannot sign off findings in the Engineer Review Queue; cannot manage maintenance work orders; cannot generate organization-wide management reports; cannot access administrator consoles. |
| **Civil Engineer** | Access the Engineering Review Dashboard and Review Queue; inspect original, preprocessed, detection, segmentation, and geometry overlays; analyze Explainable AI attribution maps; confirm, correct, or reject AI findings with justification; provide repair recommendations; sign off inspections; generate certified reports. | Cannot register new assets, assign inspectors, or create field inspections; cannot execute maintenance work orders; cannot access administrator settings. |
| **Maintenance Engineer** | Access the Maintenance Dashboard and Work Order Board; create and manage repair work orders; schedule repair windows and assign teams; track repair progress (`open` to `in progress` to `closed`); verify completion with mandatory resolution notes; view assets, damage map, and analytics. | Cannot register assets or create field inspections; cannot sign off engineering reviews; cannot access unreviewed inspection imagery; cannot access administrator settings. |
| **Infrastructure Manager** | Monitor all organization assets and inspection statuses; assign inspection tasks to inspectors; view geospatial damage maps and portfolio analytics; review engineering assessments; oversee and approve maintenance plans; generate management reports. | Cannot modify user roles or system model versions; cannot upload field inspection imagery directly; cannot override engineer-only review sign-off rules. |
| **Administrator** | Manage user accounts (approve, reject, invite, deactivate); assign roles and permissions; manage infrastructure records; manage AI model versions and rollbacks; monitor system health, API performance, and audit logs; manage platform notifications. | Full administrative governance across the organization. |

---

## 6. End-to-End Inspection Workflow (8 Stages)

Every infrastructure inspection follows a controlled eight-stage lifecycle with an explicit human engineering review gate before official reporting.

| Stage | Activity Description | Primary Actor | Output Produced |
| :--- | :--- | :--- | :--- |
| **1. Inspection Setup** | Select or register an infrastructure asset, assign a field inspector, set inspection method (walkdown, drone, vehicle-mounted), and record target due date. | Manager / Inspector | Active inspection record linked to asset and inspector |
| **2. Image Capture & Upload** | Capture live camera images or upload field/drone photographs along with GPS coordinates and optional optical scale calibration. | Inspector | Raw uploaded image stored with SHA-256 and metadata |
| **3. Quality Validation** | Execute 7 automated computer-vision quality checks to filter corrupted, blurry, dark, low-resolution, or duplicate uploads. | Automated System | Accepted, Warned (requires confirmation), or Rejected status |
| **4. Image Preprocessing** | Standardize orientation and resolution, reduce sensor noise while preserving crack edges, and enhance local contrast. | Automated System | Model-ready standardized image and lightweight thumbnail |
| **5. Defect Detection & Segmentation** | Run ResNet-18 screening, RF-DETR / YOLOv8 localization, and U-Net pixel-level crack segmentation. | AI Pipeline | Defect bounding boxes, confidence scores, and binary crack mask |
| **6. Geometry & Severity Scoring** | Extract centerline length, width, area, orientation, and branch junctions; compute severity category and Explainable AI maps. | Geometry & Rules Engine | Quantitative measurements, severity rating, and 4 XAI maps |
| **7. Engineer Review Gate** | Civil Engineer inspects AI overlays, geometry, and XAI attribution; confirms, corrects, or rejects detections and signs off. | Civil Engineer | Verified engineering assessment and repair priority |
| **8. Reporting & Maintenance** | Generate certified PDF/CSV/Excel/JSON reports; create and track maintenance work orders; schedule follow-up re-inspections. | Engineer / Manager / Maintenance | Official versioned report and tracked repair work order |

---

## 7. Image Quality Validation & Deterministic Preprocessing

### 7.1 Automated 7-Check Quality Audit
Before any deep learning model runs, every uploaded image undergoes seven deterministic checks to ensure reliable inference and prevent corrupted or redundant data from entering the pipeline:

1. **Supported Format & Header Validation:** Verifies genuine image headers and supported formats (JPEG, PNG), rejecting disguised or invalid binary files.
2. **Image Completeness Check:** Ensures the image decodes cleanly without truncated or corrupted pixel streams.
3. **File Size Validation:** Enforces upload size limits to protect server memory and network responsiveness.
4. **Resolution Threshold Check:** Verifies minimum pixel dimensions so fine hairline cracks remain distinguishable.
5. **Blur Detection:** Measures edge sharpness using Laplacian variance; heavily blurred frames trigger a quality warning or rejection.
6. **Low-Light / Exposure Check:** Evaluates mean grayscale luminance to flag underexposed or overexposed surfaces.
7. **Duplicate Image Detection:** Computes both cryptographic SHA-256 hashes (exact duplicates) and perceptual pHash signatures (near-duplicate captures) within the inspection/organization.

### 7.2 Deterministic Preprocessing Pipeline
Accepted images (and user-confirmed warned images) pass through a reproducible enhancement sequence designed to improve crack visibility without erasing thin fissures:
* **EXIF Orientation Correction:** Automatically rotates images to standard upright orientation based on camera metadata.
* **Resolution Standardization:** Scales oversized drone or high-megapixel photos down to a maximum side of 2048 pixels using area interpolation while recording exact scale transforms.
* **Edge-Preserving Noise Reduction:** Applies mild bilateral filtering when high-frequency noise exceeds threshold, smoothing surface grain while keeping sharp crack boundaries intact.
* **Contrast Enhancement (CLAHE):** Applies Contrast-Limited Adaptive Histogram Equalization on the lightness channel in LAB color space to reveal subtle fissures in shadowed concrete.
* **Brightness & Color Normalization:** Adjusts gamma for dark or high-glare photos and applies gray-world color balancing when ambient lighting introduces a strong color cast.
* **Sharpening & Structural Enhancement:** Applies controlled unsharp masking (omitted when blur warnings are active) along with shadow leveling, directional edge strengthening, and tiling plan calculation.

---

## 8. Multi-Stage Deep Learning & Geometry Pipeline

InfraScan avoids relying on a single monolithic model. Instead, it chains specialized models so each stage performs the exact task it was trained for.

```
[Preprocessed Image]
         |
         v
+---------------------------------------+
| Stage 1: ResNet-18 Binary Classifier  |
| (Crack Probability Threshold: 80%)    |
+---------------------------------------+
    |                               |
    | prob < 80%                    | prob >= 80%
    v                               v
[Sound Concrete]         +---------------------------------------+
(No Visible Damage)      | Stage 2A: RF-DETR Medium Detector     |
                         | (RDD2022: D00, D10, D20, D40)         |
                         +---------------------------------------+
                             |                               |
                             | 0 boxes detected              | >= 1 box detected
                             v                               |
                 +-----------------------------+             |
                 | Stage 2B: YOLOv8 Fallback   |             |
                 | (Crack Localization)        |             |
                 +-----------------------------+             |
                             |                               |
                             +---------------+---------------+
                                             |
                                             v
                         +---------------------------------------+
                         | Stage 2C: U-Net Crack Segmentation    |
                         | (384x384 Pixel-Level Binary Mask)     |
                         +---------------------------------------+
                                             |
                                             v
                         +---------------------------------------+
                         | Stage 2D: Crack Geometry Engine       |
                         | (Skeleton + Distance Transform + PCA) |
                         +---------------------------------------+
                                             |
                                             v
                         +---------------------------------------+
                         | Stage 2E: Damage Severity & XAI       |
                         +---------------------------------------+
```

### 8.1 Stage 1: Binary Crack Screening (ResNet-18)
* Evaluates a 224×224 standardized input using ImageNet mean/standard-deviation normalization.
* Applies a calibrated **80% crack probability gate**. Images below 80% are classified as `Uncracked` (`No Visible Damage`), preventing false-positive bounding boxes and saving GPU/CPU compute.

### 8.2 Stage 2A & 2B: Defect Localization (RF-DETR Medium & YOLOv8)
* **Primary Detector (RF-DETR Medium):** A transformer-based object detector trained on RDD2022 road damage classes (**D00** Longitudinal Crack, **D10** Transverse Crack, **D20** Alligator Crack, **D40** Pothole). Runs with FP16 precision when GPU acceleration is available.
* **Secondary Fallback (YOLOv8):** If RF-DETR returns zero detections on an image that ResNet-18 flagged as cracked (for instance, concrete wall or bridge deck cracks outside road-pavement framing), YOLOv8 runs automatically at 768 px input resolution to capture crack bounding boxes.

### 8.3 Stage 2C: Pixel-Level Crack Segmentation (U-Net)
* A 4-stage encoder-decoder U-Net with skip connections trained on the CrackSeg9k benchmark (validation Dice 75.14%).
* Generates a pixel-accurate binary crack mask resized to the inspection image dimensions, along with a semi-transparent crimson overlay highlighting every detected crack pixel.

### 8.4 Stage 2D: Mathematical Crack Geometry & Measurement
From the binary U-Net mask, the geometry engine computes objective measurements for every connected crack component:
* **Component Isolation:** Filters out isolated noise regions smaller than 10 pixels and labels cracks sequentially (`CR-001`, `CR-002`, etc.).
* **Medial Axis Skeletonization & Centerline Length:** Crops each component to its bounding box, extracts a single-pixel skeleton, counts 8-connected bifurcation junctions (degree ≥ 3), and integrates orthogonal pixel steps (`1.0`) and diagonal steps (`√2 ≈ 1.414`).
* **Euclidean Distance Transform (EDT) Width:** Computes the exact L2 distance from every crack pixel to the nearest crack boundary and samples `2 × distance` along the skeleton centerline to obtain **average**, **median**, and **maximum** crack width.
* **Principal Component Analysis (PCA) Orientation:** Computes eigenvalues and eigenvectors of crack pixel coordinates to determine the dominant orientation angle in `[0°, 180°)` and suggest structural crack type (`Transverse`, `Longitudinal`, `Diagonal / Oblique`, or `Alligator / Interconnected`).
* **Calibration Enforcement:** When `mm_per_pixel` is provided via optical calibration, metrics are converted to `mm` and `mm²`. Without calibration, all outputs remain strictly in `px` with explicit `"not calibrated"` labeling.

### 8.5 Stage 2E: Damage Severity Assessment
* **Five Standardized Categories:** `No Visible Damage`, `Minor Damage`, `Moderate Damage`, `Severe Damage`, and `Critical / Requires Urgent Engineering Review`.
* **Dual Evaluation Logic:** When optically calibrated, severity thresholds are evaluated against maximum/average crack width in millimetres (Hairline < 1 mm, Minor 1–3 mm, Moderate 3–5 mm, Severe > 5 mm, Critical > 8 mm). When uncalibrated, scale-invariant surface crack density and morphological factors guide the proposed severity pending Civil Engineer review.

---

## 9. Explainable AI (XAI) & Visual Inspection Workspace

To ensure engineers can audit why the deep learning model flagged a surface as cracked, InfraScan includes a dedicated Explainable AI module integrated into the photo inspection drawer.

### 9.1 Four Mathematically Distinct Attribution Methods
1. **Grad-CAM (Gradient-Weighted Class Activation Mapping):** Uses global-average-pooled gradients from the final convolutional layer (`layer4`, 7×7 spatial grid) to highlight broad structural regions supporting the predicted class.
2. **Grad-CAM++:** Applies second- and third-order partial derivative weighting combined with 95th-percentile contrast sharpening to isolate concentrated crack epicenters and multiple fracture loci.
3. **Multi-Scale Spatial Attention Map:** Fuses L2-normalized channel activation energy from both intermediate texture features (`layer3`, 14×14) and deep semantic features (`layer4`, 7×7) to highlight crack perimeters and surface topology independently of class score gradients.
4. **Saliency Map:** Computes full-resolution pixel gradient magnitudes in input image space with 98th-percentile contrast clamping and edge-preserving bilateral filtering to trace fine crack trajectories.

### 9.2 Interactive Visualization Controls
* **5-Way Unified Visual Explanation Pipeline:** Displays `Original Photo` → `Crack Detection` → `Segmentation Mask` → `AI Attention / Grad-CAM` → `Damage Assessment` in one synchronized strip.
* **Three Display Modes:**
  * **Blend Mode:** Overlays the pure attribution heatmap onto the original concrete photograph with a real-time 0%–100% opacity slider.
  * **Split Mode:** Renders the original photograph and the pure attribution heatmap side by side.
  * **Heatmap Mode:** Displays the isolated full-resolution colormapped attribution map.
* **Colormap Selection:** Supports `Turbo` (spectral), `Jet` (thermal), `Viridis` (colorblind-friendly), and `Inferno` (high-contrast).

---

## 10. Geospatial Mapping, Analytics & Progression Tracking

### 10.1 Geospatial Damage Map
* Built on **Leaflet.js** and **OpenStreetMap**, plotting every registered infrastructure asset by its latitude and longitude.
* Supports automatic coordinate parsing (decimal degrees or DMS strings) during asset registration.
* Displays severity-coded markers, region and severity filters, damage hotspot summaries, and direct navigation to asset histories.

### 10.2 Damage Analytics & Progression Comparison
* **Portfolio Analytics:** Aggregates defect counts by crack type, severity distribution, inspection completion rates, and maintenance velocity across selectable time windows (7 days, 30 days, 90 days, 12 months).
* **Historical Progression Gate:** When comparing two inspections of the same asset, percentage growth figures are displayed **only** if both inspections share a comparable viewpoint, a verified calibrated scale, and valid image registration; otherwise, raw pixel differences are shown with an explanatory notice.

---

## 11. Reporting, Maintenance Work Orders & Notifications

### 11.1 Certified Multi-Format Reporting
* **Sign-Off Gate:** Reports can only be generated once a Civil Engineer has reviewed and signed off the inspection.
* **Supported Formats:** Generates downloadable, versioned reports in **PDF**, **CSV**, **Excel (XLSX)**, and **JSON** formats, each recorded with a SHA-256 integrity checksum.
* **Contents:** Asset metadata, inspection details, inspector and reviewing engineer attribution, detected defect findings, crack geometry measurements, severity rating, priority recommendation, and mandatory decision-support disclaimer.

### 11.2 Maintenance Prioritization & Work Orders
* Engineer sign-off can trigger or link directly to maintenance work orders categorized into priority levels (`Routine Monitoring`, `Low Priority`, `Medium Priority`, `High Priority`, `Urgent Engineering Review`).
* Maintenance Engineers manage work-order lifecycles (`unassigned` → `open` → `in progress` → `closed`), assign teams and target repair windows, and record mandatory resolution notes upon closure.

### 11.3 Role-Scoped Notifications
* Real-time notification feed alerts relevant users when inspections are assigned, images finish AI processing, critical findings require urgent engineering review, reports are issued, or maintenance work orders are created or closed.

---

## 12. Security, Governance & Engineering Safeguards

* **Authentication & Session Security:** Password hashing with Argon2id/bcrypt, short-lived in-memory access tokens, rotating `HttpOnly` refresh cookies, automatic 12-minute silent token refresh, 30-minute idle timeout warning and sign-out, and cross-tab logout synchronization.
* **Multi-Tenant Isolation:** Every operational database query is scoped to the authenticated user's organization.
* **Role-Based Route & Action Guards:** Both backend endpoints and frontend routes verify the user's normalized role, redirecting unauthorized access attempts to an explicit Access Denied screen and ensuring post-login redirects respect the authenticated user's role.
* **Immutable Audit Trail:** Login attempts, user approvals, role changes, image uploads, AI reviews, report generation, and work-order transitions are recorded in an append-only audit log.
* **Clean Engineering Interface:** Enforces a consistent high-contrast light (white) interface across all user roles for clear reading of crack overlays and heatmaps.

---

## 13. Performance Engineering & Deployment

### 13.1 Pipeline & Application Performance Optimizations
Real-world testing on high-resolution concrete crack imagery identified and eliminated key latency bottlenecks:
1. **Startup Model Preloading:** ResNet-18, RF-DETR Medium, U-Net, YOLOv8, and the XAI engine are loaded during server startup so initial uploads do not incur model initialization delays.
2. **Crack Geometry Acceleration:** Cropping each connected crack component to its bounding box before skeletonization and Euclidean Distance Transform, paired with vectorized neighbor and edge counting, reduced geometry extraction time on large high-resolution images by over **64×** (from ~22.9 seconds to ~0.36 seconds).
3. **Fast Image Serialization:** Preprocessed image encoding uses fast C++ OpenCV level-1 PNG compression and area-interpolated JPEG thumbnails.
4. **Fast Inspection Workspace Loading:** Bulk database queries eliminate per-image N+1 lookups, redundant duplicate payload keys and heavy coordinate arrays are excluded from list responses, frontend requests execute in parallel, and versioned image variants are cached by the browser.

### 13.2 Containerized Deployment
* The FastAPI backend, AI inference services, and compiled React frontend are packaged together in a Docker container for portable cloud deployment, with environment-based configuration and persistent storage volumes.

---

## 14. Testing & Validation

To ensure functional reliability, model integrity, security compliance, and responsive performance prior to deployment, InfraScan underwent structured multi-layer testing aligned with the specification's integration and validation requirements.

### 14.1 Verification Scope & Test Coverage

| Testing Area | Verification Scope & Observed Outcomes |
| :--- | :--- |
| **API & Schema Validation** | Verified REST endpoint request/response contracts, status codes, payload validation, pagination, error handling, reference defect/severity taxonomy counts, and benchmark dataset catalog queries. |
| **Image Processing & Quality Testing** | Validated the 7-check automated quality gate (format, resolution, file size, Laplacian blur variance, luminance illumination, file integrity, and 64-bit perceptual hash duplicate detection), deterministic image enhancement, and coordinate-accurate crop/rotate transformations with automatic derivative regeneration. |
| **Detection, Classification & Segmentation Model Testing** | Verified Stage 1 binary crack screening (ResNet-18 calibrated 80% gate), Stage 2 multi-class defect localization (RF-DETR Medium with automated fallback to YOLOv8 when zero primary boxes are returned), pixel-level U-Net crack segmentation (75.14% validation Dice on CrackSeg9k), and cleanup of stale detections upon photo replacement. |
| **Geometry, Severity & Explainable AI Verification** | Validated skeletonization centerline length integration, Euclidean Distance Transform width profiling, PCA orientation categorization, optical scale safeguards (millimetre reporting only when calibrated; pixel-only otherwise), non-alarmist severity classification, and four-method visual attribution generation (Grad-CAM, Grad-CAM++, Spatial Attention, and Saliency). |
| **Security & Role-Based Access Testing** | Verified password hashing, rotating refresh token sessions, idle timeout enforcement, multi-tenant organization data isolation, and strict five-role route/action restrictions—including blocking official report generation until mandatory civil engineer sign-off. |
| **Geospatial, Progression & Reporting Testing** | Verified GPS coordinate parsing, severity-coded asset map markers, the Progression Gate (suppressing percentage growth deltas when viewpoints or calibrated scales are incomparable), maintenance work-order state transitions, and SHA-256 checksummed PDF, CSV, Excel, and JSON report exports. |
| **End-to-End & Performance Profiling** | Executed full multi-role inspection lifecycles from asset registration to report closure, alongside latency profiling on high-resolution field imagery that confirmed a 64× reduction in crack geometry extraction time (~22.9s to ~0.36s) and ~3.0–5.6s warm pipeline processing. |

### 14.2 Automated & Browser Verification Summary

* **Automated Backend Suite:** Executed **78** automated verification checks spanning authentication, role-based access control, asset and inspection lifecycles, image quality checks, crack geometry, severity rules, geospatial analytics, multi-format reporting, and AI pipeline integration (**76 passed**; 2 synthetic-drawing integration assertions highlighted confidence-threshold sensitivity on artificial sketches compared to real field concrete photographs).
* **Frontend & Visual Verification:** Verified production TypeScript compilation and bundle builds, consistent high-contrast light-mode rendering, interactive crop/rotate and split-comparison viewers, and role-scoped dashboard navigation across all five operational roles.

---

## 15. Current Scope Boundaries & Future Roadmap

To maintain strict transparency between system design and active deployment:
* **Fully Operational Today:** Web platform across all 5 roles, authentication and RBAC, asset and inspection management, 7-check image quality audit, deterministic preprocessing, ResNet-18 + RF-DETR + YOLOv8 + U-Net + Crack Geometry + 4-method XAI pipeline, severity assessment, OpenStreetMap geospatial mapping, progression analytics, maintenance work orders, and PDF/CSV/XLSX/JSON reporting.
* **Future Enhancements:** Dedicated native mobile app (currently served via responsive web camera/upload), external distributed Redis/S3/PostGIS infrastructure for multi-node scaling, and expanded training weights for non-crack surface damage classes such as spalling, corrosion, exposed reinforcement, and delamination.
