"""
detector.py — Local YOLOv8 Parking Slot Detector
No external API. Runs 100% on your machine.

Logic:
  - Loads YOLOv8n (nano) model — auto-downloaded once (~6 MB)
  - Detects vehicles (car, motorcycle, bus, truck) in each frame
  - Divides the frame into a 4×6 grid → slots A1–D6
  - Marks a slot as OCCUPIED if a vehicle bounding box overlaps it by >15%
  - Draws bounding boxes on the frame for the live feed
  - Generates a short text report from detection results
"""

import os
import cv2
import numpy as np
from ultralytics import YOLO

# ──────────────────────────────────────────
# Model — resolve absolute path to yolov8n.pt
# Checks: backend/ dir → project root → auto-download
# ──────────────────────────────────────────
def _resolve_model_path():
    _here    = os.path.dirname(os.path.abspath(__file__))
    _root    = os.path.abspath(os.path.join(_here, '..'))
    for candidate in [
        os.path.join(_here, 'yolov8n.pt'),
        os.path.join(_root, 'yolov8n.pt'),
    ]:
        if os.path.exists(candidate):
            return candidate
    return 'yolov8n.pt'   # ultralytics will auto-download

model = YOLO(_resolve_model_path())

# COCO class IDs for vehicles
VEHICLE_CLASSES = {
    2:  'car',
    3:  'motorcycle',
    5:  'bus',
    7:  'truck',
}

# Slot layout — 4 rows × 6 cols = 24 slots
ROWS = ['A', 'B', 'C', 'D']
COLS = 6

# Colours for drawing
BOX_FREE     = (0, 220, 130)   # green
BOX_OCCUPIED = (0, 120, 255)   # orange-blue (OpenCV BGR)
CONF_THRESH  = 0.35            # minimum detection confidence


# ──────────────────────────────────────────
# Main detection function
# ──────────────────────────────────────────
def detect_parking(frame):
    """
    Run YOLO on `frame`, map detections to the 4×6 slot grid.

    Returns dict:
        slots          : list of {id, status, row, col}
        total          : int
        free           : int
        occupied       : int
        summary        : str
        vehicles       : list of {x1,y1,x2,y2,label,conf}
        annotated_frame: frame with boxes drawn (BGR numpy array)
    """
    h, w = frame.shape[:2]

    # ── 1. Run YOLO ──
    results = model(frame, conf=CONF_THRESH, verbose=False)[0]

    vehicles = []
    for box in results.boxes:
        cls_id = int(box.cls[0])
        if cls_id not in VEHICLE_CLASSES:
            continue
        x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
        conf  = float(box.conf[0])
        label = VEHICLE_CLASSES[cls_id]
        vehicles.append({'x1': x1, 'y1': y1, 'x2': x2, 'y2': y2,
                         'label': label, 'conf': round(conf * 100, 1)})

    # ── 2. Map vehicles to slot grid ──
    cell_w = w / COLS
    cell_h = h / len(ROWS)

    slots     = []
    free_cnt  = 0
    occ_cnt   = 0

    for ri, row in enumerate(ROWS):
        for ci in range(COLS):
            slot_id = f"{row}{ci + 1}"
            cx1 = ci       * cell_w
            cy1 = ri       * cell_h
            cx2 = (ci + 1) * cell_w
            cy2 = (ri + 1) * cell_h

            is_occupied = False
            for v in vehicles:
                # Intersection area
                ox1 = max(cx1, v['x1'])
                oy1 = max(cy1, v['y1'])
                ox2 = min(cx2, v['x2'])
                oy2 = min(cy2, v['y2'])
                if ox2 > ox1 and oy2 > oy1:
                    inter  = (ox2 - ox1) * (oy2 - oy1)
                    cell_a = cell_w * cell_h
                    if inter / cell_a > 0.15:   # >15% → occupied
                        is_occupied = True
                        break

            status = 'occupied' if is_occupied else 'free'
            slots.append({'id': slot_id, 'status': status, 'row': row, 'col': ci + 1})
            occ_cnt  += int(is_occupied)
            free_cnt += int(not is_occupied)

    # ── 3. Annotate frame ──
    annotated = _draw_annotations(frame.copy(), vehicles, slots, cell_w, cell_h)

    # ── 4. Build summary report ──
    rate    = round(occ_cnt / len(slots) * 100) if slots else 0
    summary = _build_report(occ_cnt, free_cnt, len(slots), rate, vehicles)

    return {
        'slots':           slots,
        'total':           len(slots),
        'free':            free_cnt,
        'occupied':        occ_cnt,
        'summary':         summary,
        'vehicles':        vehicles,
        'occupancy_rate':  rate,
        'annotated_frame': annotated,
    }


# ──────────────────────────────────────────
# Annotation helpers
# ──────────────────────────────────────────
def _draw_annotations(frame, vehicles, slots, cell_w, cell_h):
    h, w = frame.shape[:2]

    # Draw slot grid overlay (faint lines)
    overlay = frame.copy()
    for ri in range(len(ROWS) + 1):
        y = int(ri * cell_h)
        cv2.line(overlay, (0, y), (w, y), (255, 255, 255), 1)
    for ci in range(COLS + 1):
        x = int(ci * cell_w)
        cv2.line(overlay, (x, 0), (x, h), (255, 255, 255), 1)
    cv2.addWeighted(overlay, 0.12, frame, 0.88, 0, frame)

    # Draw slot labels
    for slot in slots:
        ri = ROWS.index(slot['row'])
        ci = slot['col'] - 1
        cx = int(ci * cell_w + cell_w / 2)
        cy = int(ri * cell_h + cell_h / 2)
        color  = BOX_OCCUPIED if slot['status'] == 'occupied' else BOX_FREE
        label  = slot['id']
        cv2.putText(frame, label, (cx - 12, cy + 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, color, 1, cv2.LINE_AA)

    # Draw vehicle bounding boxes
    for v in vehicles:
        cv2.rectangle(frame, (v['x1'], v['y1']), (v['x2'], v['y2']),
                      BOX_OCCUPIED, 2)
        tag = f"{v['label']} {v['conf']}%"
        cv2.rectangle(frame,
                      (v['x1'], v['y1'] - 18),
                      (v['x1'] + len(tag) * 7, v['y1']),
                      BOX_OCCUPIED, -1)
        cv2.putText(frame, tag, (v['x1'] + 3, v['y1'] - 5),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA)

    return frame


def _build_report(occupied, free, total, rate, vehicles):
    """Generate a plain-text parking status report from detection results."""
    types = {}
    for v in vehicles:
        types[v['label']] = types.get(v['label'], 0) + 1

    type_str = ', '.join(f"{cnt} {t}(s)" for t, cnt in types.items()) if types else "no vehicles"

    if rate < 30:
        congestion = "The lot is mostly empty — plenty of space available."
        advice = "Drivers can park freely anywhere in the lot."
    elif rate < 70:
        congestion = f"The lot is moderately busy ({rate}% full)."
        advice = "Some zones still have open slots — check Zone A or B first."
    else:
        congestion = f"The lot is heavily occupied ({rate}% full)."
        advice = "Very limited space. Drivers should consider nearby overflow parking."

    return (
        f"{occupied} of {total} slots are currently occupied ({rate}%). "
        f"Detected: {type_str}. {congestion} {advice}"
    )
