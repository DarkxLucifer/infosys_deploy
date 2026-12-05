# InfraScan — Project Overview & System Working Guide

**Project Title:** InfraScan – AI-Powered Crack & Damage Assessment for Civil Infrastructure  
**Document Type:** System Overview & Functional Working Document  
**Prepared by:** Yashraj Ghadage  

---

## 1. Introduction & Purpose

InfraScan is an AI-assisted civil infrastructure inspection and structural damage assessment platform. It helps civil engineers, field inspectors, maintenance teams, and infrastructure managers detect, outline, measure, and evaluate visible cracks and surface defects in bridges, roads, buildings, tunnels, retaining walls, and concrete structures.

All automated AI predictions are treated strictly as **decision support**. Qualified civil engineers remain responsible for reviewing findings before any official inspection report is issued, and the system never automatically declares a structure unsafe.

---

## 2. System Architecture Overview

InfraScan follows a layered architecture separating user interaction, access control, AI inference, and data persistence:

```
+-------------------------------------------------------------------+
| 1. Presentation Layer (Web Application)                           |
|    - Role-specific dashboards, image upload, inspection viewer,   |
|      Explainable AI canvas, geospatial map, reports, admin tools  |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| 2. API Gateway & Application Layer                                |
|    - Token-based authentication, role-based access control,       |
|      request validation, audit logging, and workflow routing      |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| 3. AI & Engineering Services Layer                                |
|    - Image quality checks, preprocessing, crack screening,        |
|      object detection, pixel segmentation, geometry extraction,   |
|      severity scoring, Explainable AI, and report generation      |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
| 4. Data & Storage Layer                                           |
|    - Relational database (assets, inspections, detections,        |
|      reviews, work orders, audit logs) and image/mask storage     |
+-------------------------------------------------------------------+
```

---

## 3. User Roles & Responsibilities

Access across the platform is governed by five distinct roles:

| Role | Responsibilities & Permitted Actions |
| :--- | :--- |
| **Infrastructure Inspector** | Registers infrastructure assets, manages assigned inspections, captures or uploads images with GPS coordinates, checks image quality, views AI results, and submits inspections for engineering review. |
| **Civil Engineer** | Reviews AI detections and segmentation masks, analyzes crack geometry and severity, inspects Explainable AI heatmaps, confirms/corrects/rejects AI findings, provides repair recommendations, signs off inspections, and generates engineering reports. |
| **Maintenance Engineer** | Creates and manages maintenance work orders, schedules and assigns repair teams, tracks repair progress (`open` -> `in progress` -> `closed`), and records mandatory completion notes. |
| **Infrastructure Manager** | Monitors all infrastructure assets, assigns inspection tasks to inspectors, views geospatial damage maps and analytics, reviews engineering assessments, oversees maintenance plans, and generates management reports. |
| **Administrator** | Manages user accounts and approvals, assigns roles and permissions, oversees infrastructure records, manages AI model versions and rollbacks, monitors platform health and audit logs, and configures notifications. |

---

## 4. End-to-End Working Workflow

An inspection progresses through eight structured stages:

1. **Inspection Setup:** An asset is selected (or registered with GPS coordinates, material, and structure type), and an inspection record is created and assigned to an inspector.
2. **Image Capture & Upload:** Field photos are captured via camera or uploaded from gallery/drone sources.
3. **Automated Quality Validation (7 Checks):** Every uploaded image is checked for file format, minimum resolution, file size, blur, low lighting, image completeness, and hash-based duplicate detection. Rejected images are blocked; warned images require explicit confirmation before processing.
4. **Deterministic Image Preprocessing:** Accepted images undergo EXIF orientation correction, resolution standardization, edge-preserving noise reduction, contrast enhancement (CLAHE), brightness correction, color normalization, sharpening, and tiling preparation.
5. **Multi-Stage AI Analysis:**
   - **Stage 1 (Binary Screening):** A ResNet-18 classifier evaluates crack probability against a calibrated 80% threshold. Images below 80% are marked as sound concrete (`No Visible Damage`), avoiding unnecessary downstream processing.
   - **Stage 2A (Defect Localization):** For images at or above 80%, an RF-DETR Medium detector locates bounding boxes for longitudinal cracks, transverse cracks, alligator cracks, and potholes.
   - **Stage 2B (Fallback Detection):** If RF-DETR finds zero bounding boxes on a flagged image, a YOLOv8 detector runs automatically as a fallback.
   - **Stage 2C (Pixel Segmentation):** A U-Net segmentation model produces a pixel-level binary crack mask and visual overlay.
6. **Mathematical Crack Geometry & Severity Assessment:**
   - From the binary segmentation mask, the geometry engine isolates connected crack components, crops each component to its bounding box, extracts a single-pixel skeleton centerline, measures centerline length and branch junctions, calculates crack width (mean, median, maximum) using Euclidean Distance Transform, and estimates orientation via Principal Component Analysis (PCA).
   - Measurements are reported in millimetres only when an optical scale calibration factor is present; otherwise, values are reported strictly in pixels (`not calibrated`).
   - Severity is categorized as `No Visible Damage`, `Minor Damage`, `Moderate Damage`, `Severe Damage`, or `Critical / Requires Urgent Engineering Review`.
7. **Explainable AI & Engineer Review Gate:**
   - Four explainability maps (**Grad-CAM**, **Grad-CAM++**, **Spatial Attention**, and **Saliency**) are generated so engineers can verify which image regions drove the AI prediction.
   - A Civil Engineer reviews the AI findings in the Review Queue, confirms, corrects, or rejects each finding with justification, and signs off the inspection.
8. **Reporting, Mapping & Maintenance Follow-Up:**
   - Only engineer-reviewed inspections can produce official certified reports (exported as PDF, CSV, Excel, or JSON with integrity checksums).
   - Findings map onto an interactive OpenStreetMap geospatial view by severity and location, and approved remediation items flow into maintenance work orders for repair tracking and follow-up inspections.

---

## 5. Key Engineering & Safety Principles

* **Decision Support Only:** Every AI output is labeled as decision support requiring qualified engineering review.
* **No Automated "Unsafe" Declarations:** Critical findings prompt urgent engineering review rather than declaring a structure unsafe automatically.
* **Uncalibrated vs. Calibrated Measurements:** Physical dimensions (`mm`) are never inferred without verified optical calibration; uncalibrated images always display pixel (`px`) units.
* **Progression Comparison Gate:** Historical crack growth percentages are shown only when compared inspections share comparable viewpoints, calibrated scale, and image registration.
* **Absence of Detections Disclaimer:** Clean images are reported as having no defects detected by AI in reviewed images rather than guaranteeing a defect-free structure.
