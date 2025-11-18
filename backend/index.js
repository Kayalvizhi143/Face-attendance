// backend/index.js
const express = require("express");
const { Pool } = require("pg");
const cors = require("cors");
require("dotenv").config();

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// PostgreSQL pool
const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "face_attendance",
  password: process.env.DB_PASS || "postgres",
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
});

// Test DB connection
pool
  .connect()
  .then((client) => {
    console.log("✅ PostgreSQL Connected");
    client.release();
  })
  .catch((err) => console.error("❌ DB Error:", err.message || err));


// ==============================
// ADMIN LOGIN
// ==============================
app.post("/admin/login", async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ success: false, message: "Missing credentials" });

  try {
    const result = await pool.query(
      "SELECT * FROM admins WHERE username = $1 AND password = $2",
      [username, password]
    );
    if (result.rows.length > 0)
      return res.json({ success: true, message: "Login successful" });

    return res.status(401).json({ success: false, message: "Invalid credentials" });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});


// ==============================
// 🔥 NEW IN/OUT TOGGLE ATTENDANCE
// ==============================
app.post("/attendance", async (req, res) => {
  const { name } = req.body;

  if (!name)
    return res.status(400).json({ success: false, message: "Name required" });

  try {
    // 1) Check if user exists
    const userQ = await pool.query("SELECT id FROM users WHERE name = $1", [name]);
    let userId;

    // Create new user if not exists
    if (userQ.rows.length === 0) {
      const newUser = await pool.query(
        "INSERT INTO users (name) VALUES ($1) RETURNING id",
        [name]
      );
      userId = newUser.rows[0].id;
    } else {
      userId = userQ.rows[0].id;
    }

    const today = new Date().toISOString().split("T")[0];

    // 2) Get last attendance for today
    const lastQ = await pool.query(
      `SELECT type, detected_at
       FROM attendance
       WHERE user_id = $1 AND DATE(detected_at) = $2
       ORDER BY detected_at DESC
       LIMIT 1`,
      [userId, today]
    );

    let nextType = "IN";

    if (lastQ.rows.length !== 0) {
      const last = lastQ.rows[0];
      if (last.type && last.type.toUpperCase() === "IN")
        nextType = "OUT";
      else
        nextType = "IN";
    }

    // 3) Save new attendance entry
    const insertQ = await pool.query(
      `INSERT INTO attendance (user_id, type, confidence, device_info, ip)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, detected_at`,
      [
        userId,
        nextType,
        0.95,
        "browser",
        req.ip || req.headers["x-forwarded-for"] || null,
      ]
    );

    return res.json({
      success: true,
      message: `Attendance marked ${nextType}`,
      type: nextType,
      attendance_id: insertQ.rows[0].id,
      detected_at: insertQ.rows[0].detected_at,
      userId,
      name,
    });

  } catch (err) {
    console.error("Attendance error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});


// ==============================
// GET ATTENDANCE LIST
// ==============================
app.get("/attendance", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT attendance.*, users.name 
       FROM attendance 
       LEFT JOIN users ON attendance.user_id = users.id 
       ORDER BY attendance.detected_at DESC`
    );
    return res.json(result.rows);
  } catch (err) {
    console.error("Fetch error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});


// ==============================
// FACE REGISTRATION
// ==============================
app.post("/register-face", async (req, res) => {
  const { name, descriptor } = req.body;
  if (!name || !descriptor)
    return res.status(400).json({ error: "Missing name or descriptor" });

  try {
    const userResult = await pool.query(
      `INSERT INTO users (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name]
    );
    const userId = userResult.rows[0].id;

    await pool.query(
      `INSERT INTO face_data (user_id, descriptor)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET descriptor = EXCLUDED.descriptor`,
      [userId, descriptor]
    );

    return res.json({ success: true, message: "Face registered successfully" });
  } catch (err) {
    console.error("Face registration error:", err);
    return res.status(500).json({ error: "Server error while saving face data" });
  }
});


// ==============================
// FACE MATCHING
// ==============================
app.post("/match-face", async (req, res) => {
  const { descriptor } = req.body;
  if (!descriptor)
    return res.status(400).json({ error: "Descriptor missing" });

  try {
    const savedFaces = await pool.query(
      `SELECT face_data.*, users.name 
       FROM face_data 
       JOIN users ON users.id = face_data.user_id`
    );

    if (savedFaces.rows.length === 0)
      return res.json({ success: false, message: "No faces registered yet" });

    let bestMatch = null;
    let bestDistance = Infinity;

    const inputVector = JSON.parse(descriptor);

    for (const row of savedFaces.rows) {
      let savedVector;
      try {
        savedVector = JSON.parse(row.descriptor);
      } catch (e) {
        continue;
      }
      if (!Array.isArray(savedVector) || savedVector.length !== inputVector.length)
        continue;

      let sum = 0;
      for (let i = 0; i < savedVector.length; i++) {
        const diff = savedVector[i] - inputVector[i];
        sum += diff * diff;
      }

      const distance = Math.sqrt(sum);

      if (distance < bestDistance) {
        bestDistance = distance;
        bestMatch = row;
      }
    }

    const threshold = 0.55;

    if (bestMatch && bestDistance < threshold) {
      return res.json({
        success: true,
        name: bestMatch.name,
        distance: bestDistance,
      });
    } else {
      return res.json({
        success: false,
        message: "No matching face found",
        distance: bestDistance === Infinity ? null : bestDistance,
      });
    }
  } catch (err) {
    console.error("Face match error:", err);
    return res.status(500).json({ error: "Server error while matching face" });
  }
});


// ==============================
// GET USERS
// ==============================
app.get("/users", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, fd.descriptor
       FROM users u
       LEFT JOIN face_data fd ON fd.user_id = u.id
       ORDER BY u.id DESC`
    );
    return res.json(result.rows);
  } catch (err) {
    console.error("Fetch users error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});


// ==============================
// ADD MEMBER (face + name)
// ==============================
app.post("/add-member", async (req, res) => {
  const { name, descriptor } = req.body;

  if (!name || !descriptor)
    return res.status(400).json({ success: false, message: "Missing name or descriptor" });

  try {
    const userResult = await pool.query(
      `INSERT INTO users (name) VALUES ($1)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name]
    );

    const userId = userResult.rows[0].id;

    await pool.query(
      `INSERT INTO face_data (user_id, descriptor)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET descriptor = EXCLUDED.descriptor`,
      [userId, descriptor]
    );

    return res.json({ success: true, message: "Member added and face saved", userId });
  } catch (err) {
    console.error("Add member error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});


// ==============================
// GET ALL FACES
// ==============================
app.get("/faces", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, fd.descriptor
       FROM users u
       JOIN face_data fd ON fd.user_id = u.id`
    );

    const faces = result.rows.map((r) => ({
      id: r.id,
      name: r.name,
      descriptor: r.descriptor,
    }));

    return res.json({ success: true, faces });
  } catch (err) {
    console.error("Fetch faces error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});


// ==============================
// START SERVER
// ==============================
app.listen(port, () => {
  console.log(`🚀 Server running on port ${port}`);
});