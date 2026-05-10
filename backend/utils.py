"""
utils.py — ParkVision AI  |  Utility helpers
"""

import cv2


def resize_frame(frame, max_width=1280, max_height=720):
    """Resize frame to fit within max dimensions while preserving aspect ratio."""
    h, w = frame.shape[:2]
    scale = min(max_width / w, max_height / h, 1.0)
    if scale < 1.0:
        new_w, new_h = int(w * scale), int(h * scale)
        frame = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_AREA)
    return frame


def encode_frame_to_jpeg(frame, quality=85):
    """Encode frame to JPEG bytes."""
    encode_params = [cv2.IMWRITE_JPEG_QUALITY, quality]
    _, buffer = cv2.imencode('.jpg', frame, encode_params)
    return buffer.tobytes()
