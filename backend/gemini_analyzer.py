import os
import json
import google.generativeai as genai
from PIL import Image
import cv2

def configure_gemini():
    api_key = os.environ.get("GEMINI_API_KEY")
    if api_key:
        genai.configure(api_key=api_key)
    else:
        print("[Warning] GEMINI_API_KEY not found in environment.")

def analyze_frame_with_gemini(frame_bgr):
    try:
        frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        pil_image = Image.fromarray(frame_rgb)
        
        model = genai.GenerativeModel('gemini-1.5-flash')
        
        prompt = """
        You are ParkVision AI, an advanced parking lot occupancy detector.
        Analyze this parking lot image. We assume there are 24 parking slots in a 4x6 grid.
        Please estimate the parking occupancy.
        
        Return exactly and only a valid JSON response with no markdown formatting. The JSON must match this structure exactly:
        {
            "total": 24,
            "free": <number_of_free_slots>,
            "occupied": <number_of_occupied_slots>,
            "rate": <occupancy_percentage>,
            "slots": [
                {"status": "free"}, {"status": "occupied"} 
            ],
            "summary": "A short 2-3 sentence professional summary of the parking lot status."
        }
        Make sure the number of items in "slots" array is exactly 24.
        Do NOT wrap the response in ```json ``` blocks.
        """
        
        response = model.generate_content([prompt, pil_image])
        text = response.text.strip()
        
        if text.startswith("```json"):
            text = text[7:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()
            
        data = json.loads(text)
        
        # Ensure slots length is 24
        if "slots" not in data or len(data["slots"]) != 24:
            data["slots"] = [{"status": "free"} for _ in range(24)]
            
        return data
        
    except Exception as e:
        print(f"[Gemini] Error: {e}")
        return None
