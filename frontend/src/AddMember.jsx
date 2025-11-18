// src/AddMember.jsx
import { useRef, useState, useEffect } from "react";
import * as faceapi from "face-api.js";

export default function AddMember() {
  const videoRef = useRef(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("Idle");
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const streamRef = useRef(null);

  useEffect(() => {
    const load = async () => {
      try {
        setStatus("Loading models...");
        const MODEL_URL = "/models";
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        setModelsLoaded(true);
        setStatus("Models loaded. Click Start Camera.");
      } catch (err) {
        console.error("Model load error:", err);
        setStatus("Failed to load models.");
      }
    };
    load();

    return () => {
      // stop camera on unmount
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    if (!modelsLoaded) {
      setStatus("Models still loading...");
      return;
    }
    try {
      setStatus("Starting camera...");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      videoRef.current.onloadedmetadata = () => {
        videoRef.current.play().catch(() => {});
        setStatus("Camera started. Position face and capture.");
      };
    } catch (err) {
      console.error("Camera error:", err);
      setStatus("Camera access denied.");
    }
  };

  const captureAndSave = async () => {
    if (!name.trim()) {
      setStatus("Enter a name first.");
      return;
    }
    if (!videoRef.current || !videoRef.current.srcObject) {
      setStatus("Start camera first.");
      return;
    }

    setStatus("Detecting face...");
    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection || !detection.descriptor) {
        setStatus("No clear face detected. Try again (good lighting, frontal).");
        return;
      }

      const descriptorArray = Array.from(detection.descriptor);
      setStatus("Sending to server...");

      const res = await fetch("http://localhost:4000/add-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), descriptor: JSON.stringify(descriptorArray) }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStatus(`✅ ${name.trim()} added successfully.`);
      } else {
        console.warn("Server response", data);
        setStatus(`Failed to add: ${data.message || "server error"}`);
      }
    } catch (err) {
      console.error("Capture error:", err);
      setStatus("Detection or network error. See console.");
    }
  };

  return (
    <div style={{ maxWidth: 760, margin: "2rem auto", padding: 16 }}>
      <h2>Add Member — Name + Face</h2>

      <div style={{ marginBottom: 12 }}>
        <input
          type="text"
          placeholder="Enter full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ padding: "8px 10px", width: "60%", borderRadius: 6, border: "1px solid #ccc" }}
        />
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <button onClick={startCamera} disabled={!modelsLoaded} style={{ padding: 8 }}>
          Start Camera
        </button>
        <button onClick={captureAndSave} style={{ padding: 8 }}>
          Capture & Save
        </button>
      </div>

      <div style={{ position: "relative", width: 640 }}>
        <video ref={videoRef} width={640} height={480} autoPlay muted playsInline style={{ borderRadius: 8, border: "2px solid #2563eb", background: "#000" }} />
      </div>

      <p style={{ marginTop: 12 }}>{status}</p>
      <div style={{ fontSize: 13, color: "#666" }}>
        Tip: Use clear frontal face, good lighting. This saves a face descriptor (not the image).
      </div>
    </div>
  );
}
