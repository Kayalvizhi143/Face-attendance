import { useRef, useState } from "react";
import * as faceapi from "face-api.js";

function RegisterFace() {
  const videoRef = useRef(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      videoRef.current.srcObject = stream;
    } catch (err) {
      setMessage("Camera access denied!");
    }
  };

  const loadModels = async () => {
    try {
      const MODEL_URL = process.env.PUBLIC_URL + "/models";
      await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
      await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
      await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
      setMessage("Models loaded. Starting camera...");
      startCamera();
    } catch (err) {
      setMessage("Model loading failed!");
    }
  };

  const captureFace = async () => {
    if (!name.trim()) {
      setMessage("Enter a name first!");
      return;
    }

    const detection = await faceapi
      .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      setMessage("No face detected!");
      return;
    }

    const descriptorArray = Array.from(detection.descriptor);
    const descriptorString = JSON.stringify(descriptorArray);

    await fetch("http://localhost:4000/register-face", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, descriptor: descriptorString }),
    });

    setMessage("Face registered successfully!");
  };

  return (
    <div style={{ textAlign: "center", padding: "20px" }}>
      <h2>Face Registration</h2>

      <input
        type="text"
        placeholder="Enter Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        style={{ padding: "10px", marginBottom: "10px" }}
      />

      <br />

      <button onClick={loadModels}>Start Camera</button>

      <br /><br />

      <video ref={videoRef} autoPlay width="350" height="280" />

      <br /><br />

      <button onClick={captureFace}>Capture & Save</button>

      <p style={{ color: "green" }}>{message}</p>
    </div>
  );
}

export default RegisterFace;
