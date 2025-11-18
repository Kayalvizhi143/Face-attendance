import { useEffect, useRef, useState } from "react";

function FaceAttendance() {
  const videoRef = useRef();
  const [status, setStatus] = useState("Loading models...");
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    // Load face-api models from /models folder
    const loadModels = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
          faceapi.nets.faceLandmark68Net.loadFromUri("/models"),
          faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
          faceapi.nets.ssdMobilenetv1.loadFromUri("/models"),
        ]);
        setStatus("Models loaded! Starting camera...");
        startVideo();
      } catch (err) {
        console.error("Error loading models:", err);
        setStatus("Failed to load models.");
      }
    };

    loadModels();
  }, []);

  const startVideo = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: {} });
      videoRef.current.srcObject = stream;
      setStreaming(true);
      setStatus("Camera started. Detecting faces...");
    } catch (err) {
      console.error("Camera error:", err);
      setStatus("Could not access camera.");
    }
  };

  const handleCapture = async () => {
    setStatus("Recognizing face...");

    // For demo, we simulate a recognized person (replace this later with real logic)
    const recognizedName = "mani";

    try {
      const res = await fetch("http://localhost:4000/mark-attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: recognizedName }),
      });

      const data = await res.json();

      if (data.success) {
        setStatus(`✅ Attendance marked for ${recognizedName}`);
      } else {
        setStatus("❌ Failed to mark attendance.");
      }
    } catch (error) {
      console.error("Error sending attendance:", error);
      setStatus("⚠️ Server error — could not mark attendance.");
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        backgroundColor: "#f3f4f6",
      }}
    >
      <h2>Face Attendance System</h2>
      <p>{status}</p>
      <video
        ref={videoRef}
        autoPlay
        muted
        width="640"
        height="480"
        style={{
          border: "2px solid #2563eb",
          borderRadius: "8px",
          marginTop: "1rem",
        }}
      ></video>

      <button
        onClick={handleCapture}
        disabled={!streaming}
        style={{
          marginTop: "1rem",
          padding: "0.5rem 1rem",
          backgroundColor: streaming ? "#2563eb" : "#9ca3af",
          color: "white",
          border: "none",
          borderRadius: "6px",
          cursor: streaming ? "pointer" : "not-allowed",
        }}
      >
        Mark Attendance
      </button>
    </div>
  );
}

export default FaceAttendance;