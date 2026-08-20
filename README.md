<img width="1376" height="768" alt="proj_parkvision_1787215264863" src="https://github.com/user-attachments/assets/203d8975-6965-49d7-8191-587265973d4e" />
# 🅿 ParkVision AI — Smart Parking Lot Detection System

> Real-time parking lot occupancy detection powered by **Google Gemini 1.5 Flash Vision AI**.  
> No YOLO. No Streamlit. Pure Python + Flask backend with a stunning HTML/CSS/JS dashboard.

---

## 🚀 Features

- 🤖 **Gemini Vision AI** analyzes every frame for slot occupancy
- 📷 **Dual Input Mode** — live webcam OR uploaded video file
- 🔄 **Seamless Source Switching** from the UI
- 📺 **MJPEG Live Stream** in the browser (no page refresh needed)
- 🟢🔴 **Auto-refreshing Slot Grid** — green = free, red = occupied
- 📝 **AI Natural Language Report** from Gemini
- 🏭 **Industrial Dark Dashboard** — premium HTML/CSS/JS UI
- ⚡ **Background threading** — analysis never blocks the video stream
- 🔒 **5 clean REST API endpoints**

---

## 📁 Project Structure

```
parking_lot_detection/
│
├── backend/
│   ├── app.py                  ← Flask server (main entry point)
│   ├── gemini_analyzer.py      ← All Gemini Vision logic
│   ├── source_manager.py       ← Webcam + Video switching
│   └── utils.py                ← Frame conversion helpers
│
├── frontend/
│   ├── index.html              ← Dashboard UI
│   ├── style.css               ← Dark industrial theme
│   └── script.js               ← Live polling + API calls
│
├── uploads/                    ← User-uploaded video files
├── .env                        ← GEMINI_API_KEY (never commit!)
├── .gitignore
├── requirements.txt
└── README.md
```

---

## ⚙️ Setup Instructions

### Step 1 — Install Dependencies

```bash
pip install -r requirements.txt
```

### Step 2 — Get Your Gemini API Key

1. Go to: https://aistudio.google.com/app/apikey
2. Click **Create API Key**
3. Copy the key
4. Edit `.env` in the project root:

```env
GEMINI_API_KEY=your_actual_api_key_here
```

> ⚠️ **Never commit your `.env` file to GitHub!** It's already in `.gitignore`.

### Step 3 — Run the Backend

```bash
python backend/app.py
```

You should see:
```
[ParkVision AI] Backend running on http://localhost:5000
[ParkVision AI] Open frontend/index.html in your browser.
```

### Step 4 — Open the Frontend

Just **double-click** `frontend/index.html` in your file explorer,  
OR serve it with Python's built-in server:

```bash
cd frontend
python -m http.server 8080
```

Then open: **http://localhost:8080**

---

## 🌐 API Endpoints

| Endpoint            | Method | Description                              |
|---------------------|--------|------------------------------------------|
| `/api/status`       | GET    | Returns slot occupancy JSON              |
| `/api/report`       | GET    | Returns AI natural language report       |
| `/api/feed`         | GET    | Live MJPEG video stream                  |
| `/api/switch/webcam`| POST   | Switch input source to webcam            |
| `/api/switch/video` | POST   | Upload + switch to video file            |
| `/api/mode`         | GET    | Returns current source mode              |

---

## 💡 Pro Tips & Gotchas

| Issue | Fix |
|-------|-----|
| Webcam not detected | Try `cv2.VideoCapture(1)` or `(2)` in `source_manager.py` |
| CORS error | Ensure `flask-cors` is installed and `CORS(app)` is in `app.py` |
| Gemini rate limit | Free tier allows ~60 req/min. 3s interval keeps you safe |
| Gemini JSON wrapping | The analyzer auto-strips ` ```json ``` ` markdown wrappers |
| Video ended | `source_manager.py` auto-loops videos for continuous demo |

---

## 🛠 Tech Stack

| Component    | Technology              | Purpose                              |
|-------------|-------------------------|--------------------------------------|
| AI Engine   | Google Gemini 1.5 Flash | Analyze frames, detect slot occupancy |
| Backend     | Python + Flask           | REST API, webcam/video processing    |
| Frontend    | HTML + CSS + JS          | Live dashboard, slot grid, stats     |
| Input Source| Webcam (live) + MP4     | Dual mode, switchable via UI         |
| Auth        | Google AI Studio API Key | Authenticate Gemini Vision requests  |

---

*Built with ❤️ using Google Gemini Vision AI*
