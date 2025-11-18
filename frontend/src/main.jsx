import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import AdminLogin from "./AdminLogin";
import AdminDashboard from "./AdminDashboard";
import AddMember from "./AddMember";
import FaceRecognition from "./FaceRecognition";

ReactDOM.createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<AdminLogin />} />
      <Route path="/dashboard" element={<AdminDashboard />} />
      <Route path="/add-member" element={<AddMember />} />
      <Route path="/face" element={<FaceRecognition />} />
    </Routes>
  </BrowserRouter>
);
