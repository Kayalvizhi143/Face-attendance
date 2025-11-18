import React, { useRef, useEffect } from "react";

function TestCamera() {
  const videoRef = useRef();

  useEffect(() => {
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((stream) => {
        videoRef.current.srcObject = stream;
      })
      .catch((err) => {
        console.error("Camera access denied:", err);
        alert("❌ Please allow camera access in browser settings.");
      });
  }, []);

  return (
    <div style={{ textAlign: "center", padding: "2rem" }}>
      <h2>🎥 Testing Camera</h2>
      <video
        ref={videoRef}
        autoPlay
        width="500"
        height="400"
        style={{ border: "2px solid blue", borderRadius: "10px" }}
      />
    </div>
  );
}

export default TestCamera;