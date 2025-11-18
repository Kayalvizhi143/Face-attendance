// src/FaceRecognition.jsx
import { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";

export default function FaceRecognition() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState("Loading models...");
  const [faceMatcher, setFaceMatcher] = useState(null);
  const markedThisSession = useRef(new Set()); // avoid duplicate POSTs in same session

  const MODEL_URL = "/models"; // Vite serves public/ at root

  // 1) load models + labeled images once
  useEffect(() => {
    let mounted = true;

    const loadAll = async () => {
      try {
        setStatus("⏳ Loading models...");
        console.log("Loading models from", MODEL_URL);

        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);

        console.log("Models loaded");
        setStatus("✅ Models loaded. Loading labeled faces...");

       // 🔥 NEW — Load faces from backend DB
const res = await fetch("http://localhost:4000/faces");
const data = await res.json();

if (!data.success || data.faces.length === 0) {
  setStatus("No face data found. Please register members.");
  return;
}

// Convert descriptor string → Float32Array
const labeledDescriptors = data.faces.map(f => {
  const arr = JSON.parse(f.descriptor);      
  const float32 = new Float32Array(arr);     

  return new faceapi.LabeledFaceDescriptors(f.name, [float32]);
});

console.log("Loaded labeled descriptors from DB:", labeledDescriptors);


        if (!mounted) return;
        const matcher = new faceapi.FaceMatcher(labeledDescriptors, 0.6);
        setFaceMatcher(matcher);

        setStatus("✅ Ready — models & labeled faces loaded");
        
        // start camera automatically
        await startVideo();
      } catch (err) {
        console.error("Failed to load models or labeled images:", err);
        setStatus("❌ Failed to load models. Check console and public/models.");
      }
    };

    loadAll();

    return () => {
      mounted = false;
    };
  }, []);

  // 2) start camera
  const startVideo = async () => {
    try {
      setStatus("🔌 Starting camera...");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        // wait a short time for video to have dimensions
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play().catch(() => {});
          setStatus("🎥 Camera started — ready to detect");
        };
      }
    } catch (err) {
      console.error("Camera error:", err);
      setStatus("⚠️ Camera access denied. Allow camera permissions and reload.");
    }
  };

  // Utility: draw results on canvas
  const drawResults = (resizedDetections) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // draw boxes + labels
    resizedDetections.forEach((det) => {
      const box = det.detection.box;
      // label text
      let labelText = "unknown";
      if (det.bestMatch) {
        labelText = det.bestMatch.toString(); // e.g. "mani (0.45)"
      }
      // draw box
      ctx.strokeStyle = "#00ff66";
      ctx.lineWidth = 2;
      ctx.strokeRect(box.x, box.y, box.width, box.height);

      // background for text
      ctx.fillStyle = "#00ff66";
      ctx.font = "16px sans-serif";
      const text = labelText;
      const textWidth = ctx.measureText(text).width + 8;
      const textHeight = 20;
      ctx.fillRect(box.x, box.y - textHeight - 6, textWidth, textHeight);
      ctx.fillStyle = "#000";
      ctx.fillText(text, box.x + 4, box.y - 8);
    });
  };

  // 3) When user clicks button: detect once and send attendance
  const handleCapture = async () => {
    if (!faceMatcher) {
      alert("Still loading models or labeled faces. Wait a few seconds and try again.");
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || video.readyState < 2) {
      setStatus("⚠️ Camera not ready. Please allow camera and try again.");
      return;
    }

    setStatus("🔍 Detecting faces...");

    // set canvas size to match video
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    faceapi.matchDimensions(canvas, { width: canvas.width, height: canvas.height });

    try {
      // detect all Faces with descriptors
      const detections = await faceapi
        .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptors();

      if (!detections || detections.length === 0) {
        setStatus("😕 No faces detected. Try again with clear frontal faces.");
        // clear canvas
        canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      // match each detection to best label
      const resized = faceapi.resizeResults(detections, { width: canvas.width, height: canvas.height });
      const results = resized.map((d) => {
        const bestMatch = faceMatcher.findBestMatch(d.descriptor);
        return { detection: d.detection, bestMatch };
      });

      // attach bestMatch for drawing convenience
      const drawObjects = results.map((r) => ({ detection: r.detection, bestMatch: r.bestMatch }));
      // draw
      drawResults(drawObjects);

      // for each recognized person, POST attendance once per session
      for (const r of results) {
        const label = r.bestMatch.label;
        if (label && label !== "unknown") {
          if (!markedThisSession.current.has(label)) {
            markedThisSession.current.add(label); // prevent duplicates this session
            setStatus(`✅ Recognized: ${label}. Marking attendance...`);

            try {
              const res = await fetch("http://localhost:4000/attendance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: label }),
              });
              if (!res.ok) {
                console.warn("Attendance POST returned non-OK:", res.status);
              } else {
                console.log("Attendance posted for", label);
              }
            } catch (err) {
              console.error("Error sending attendance:", err);
            }
          } else {
            console.log("Already marked in this session:", label);
            setStatus(`ℹ️ Already marked: ${label}`);
          }
        } else {
          setStatus("❌ Unknown face detected");
        }
      }

      // final message
      setTimeout(() => setStatus("Ready"), 800);
    } catch (err) {
      console.error("Detection error:", err);
      setStatus("❌ Detection failed. See console.");
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: 20 }}>
      <h2 style={{ marginBottom: 8 }}>🎥 Face Recognition Attendance</h2>

      <div style={{ position: "relative", width: 640 }}>
        <video
          ref={videoRef}
          width={640}
          height={480}
          autoPlay
          muted
          playsInline
          style={{ borderRadius: 8, border: "2px solid #2563eb", background: "#000" }}
        />
        <canvas
          ref={canvasRef}
          style={{ position: "absolute", left: 0, top: 0, pointerEvents: "none" }}
        />
      </div>

      <button
        onClick={handleCapture}
        style={{
          marginTop: 16,
          padding: "12px 28px",
          fontSize: 16,
          backgroundColor: "#2563eb",
          color: "#fff",
          border: "none",
          borderRadius: 8,
          cursor: "pointer",
        }}
      >
        Capture & Recognize
      </button>

      <p style={{ marginTop: 12, color: "#126e29" }}>{status}</p>

      <div style={{ marginTop: 10, fontSize: 12, color: "#666" }}>
        Tip: Use clear, frontal face photos in <code>/public/faces/&lt;name&gt;/</code> (1.jpeg, 2.jpeg).
      </div>
    </div>
  );
}