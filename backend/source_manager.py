import cv2
import os


# Default parking lot video — stored in uploads/ next to backend/
DEFAULT_VIDEO = os.path.abspath(os.path.join(
    os.path.dirname(__file__), '..', 'uploads', 'parking_lot_live.mp4'
))


class SourceManager:
    def __init__(self):
        self.mode = 'video'
        self.cap = None
        self.video_path = None
        self._start_default()

    def _start_default(self):
        """Start with the downloaded parking lot video; fall back to webcam."""
        if os.path.exists(DEFAULT_VIDEO):
            print(f"[Source] Loading default parking lot video: {DEFAULT_VIDEO}")
            self._open_video(DEFAULT_VIDEO)
        else:
            print("[Source] Default video not found — falling back to webcam.")
            self._start_webcam()

    def _open_video(self, path):
        if self.cap:
            self.cap.release()
        self.cap = cv2.VideoCapture(path)
        self.video_path = path
        self.mode = 'video'
        if not self.cap.isOpened():
            print(f"[Source] Could not open video: {path}. Falling back to webcam.")
            self._start_webcam()

    def _start_webcam(self):
        if self.cap:
            self.cap.release()
        # Try indices 0, 1, 2 until one works
        for idx in range(3):
            cap = cv2.VideoCapture(idx)
            if cap.isOpened():
                self.cap = cap
                self.mode = 'webcam'
                print(f"[Source] Webcam opened at index {idx}")
                return
            cap.release()
        self.cap = None
        self.mode = 'none'
        print("[Source] WARNING: No video file or webcam found. Detection will be skipped.")

    def switch_to_video(self, path):
        """Switch to a user-uploaded video file."""
        self._open_video(path)

    def switch_to_webcam(self):
        """Switch to live webcam."""
        self._start_webcam()

    def get_frame(self):
        if not self.cap or not self.cap.isOpened():
            return None
        ret, frame = self.cap.read()
        if not ret:
            # Loop video when it ends
            if self.mode == 'video' and self.video_path:
                self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ret, frame = self.cap.read()
        return frame if ret else None

    def get_mode(self):
        return self.mode

    def release(self):
        if self.cap:
            self.cap.release()
