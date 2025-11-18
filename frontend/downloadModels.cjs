const fs = require("fs");
const https = require("https");
const path = require("path");

const modelsDir = path.join(__dirname, "public", "models");
if (!fs.existsSync(modelsDir)) {
  fs.mkdirSync(modelsDir, { recursive: true });
}

const files = [
  "tiny_face_detector_model-weights_manifest.json",
  "tiny_face_detector_model-shard1",
  "ssd_mobilenetv1_model-weights_manifest.json",
  "ssd_mobilenetv1_model-shard1",
  "ssd_mobilenetv1_model-shard2",
  "face_landmark_68_model-weights_manifest.json",
  "face_landmark_68_model-shard1",
  "face_recognition_model-weights_manifest.json",
  "face_recognition_model-shard1",
  "face_recognition_model-shard2",
];

const baseUrl = "https://cdn.jsdelivr.net/gh/cgarciagl/face-api.js@0.22.2/weights/";

function downloadFile(file) {
  const url = baseUrl + file;
  const dest = path.join(modelsDir, file);

  return new Promise((resolve, reject) => {
    const fileStream = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(`Failed to download ${file}: ${res.statusCode}`);
        return;
      }
      res.pipe(fileStream);
      fileStream.on("finish", () => {
        fileStream.close();
        console.log(`✅ Downloaded: ${file}`);
        resolve();
      });
    }).on("error", (err) => {
      reject(err.message);
    });
  });
}

(async () => {
  for (const file of files) {
    try {
      await downloadFile(file);
    } catch (err) {
      console.error(err);
    }
  }
  console.log("🎉 All files downloaded to /public/models/");
})();
