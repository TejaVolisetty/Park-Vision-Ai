import time
import threading
import os
import cv2
from flask import Flask, jsonify, request, Response
from flask_cors import CORS
from dotenv import load_dotenv

# Load environment variables
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

from source_manager import SourceManager
from gemini_analyzer import configure_gemini, analyze_frame_with_gemini

app = Flask(__name__)
CORS(app)
configure_gemini()

source = SourceManager()

latest_data = {
    "total": 24,
    "free": 24,
    "occupied": 0,
    "rate": 0,
    "slots": [{"status": "free"} for _ in range(24)],
    "summary": "Waiting for Gemini Vision AI analysis..."
}
current_frame = None
latest_frame_jpg = None

def grab_loop():
    global current_frame, latest_frame_jpg
    while True:
        frame = source.get_frame()
        if frame is not None:
            current_frame = frame.copy()
            # Encode frame for MJPEG stream
            ret, buf = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
            if ret:
                latest_frame_jpg = buf.tobytes()
        time.sleep(0.03) # ~30 FPS grabbing

def analysis_loop():
    global latest_data, current_frame
    while True:
        if current_frame is not None:
            data = analyze_frame_with_gemini(current_frame)
            if data:
                latest_data = data
        time.sleep(3.0) # Respect rate limits (~20 requests/min)

# Start background threads
threading.Thread(target=grab_loop, daemon=True).start()
threading.Thread(target=analysis_loop, daemon=True).start()

@app.route('/api/status', methods=['GET'])
def get_status():
    return jsonify(latest_data)

@app.route('/api/report', methods=['GET'])
def get_report():
    return jsonify({"report": latest_data.get("summary", "No report available")})

@app.route('/api/feed', methods=['GET'])
def video_feed():
    def generate():
        while True:
            if latest_frame_jpg is not None:
                yield (b'--frame\r\n'
                       b'Content-Type: image/jpeg\r\n\r\n' + latest_frame_jpg + b'\r\n')
            time.sleep(0.05) # ~20 FPS stream rate
    return Response(generate(), mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route('/api/switch/webcam', methods=['POST'])
def switch_webcam():
    source.switch_to_webcam()
    return jsonify({"status": "success", "mode": source.get_mode()})

@app.route('/api/switch/video', methods=['POST'])
def switch_video():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
    if file:
        upload_dir = os.path.join(os.path.dirname(__file__), '..', 'uploads')
        os.makedirs(upload_dir, exist_ok=True)
        filepath = os.path.join(upload_dir, file.filename)
        file.save(filepath)
        source.switch_to_video(filepath)
        return jsonify({"status": "success", "mode": source.get_mode()})

@app.route('/api/mode', methods=['GET'])
def get_mode():
    return jsonify({"mode": source.get_mode()})

if __name__ == '__main__':
    print("=" * 60)
    print("  ParkVision AI — Flask + Gemini Backend")
    print("  Server running on http://localhost:5000")
    print("=" * 60)
    app.run(host='0.0.0.0', port=5000, debug=False, threaded=True)
