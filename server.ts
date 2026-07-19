import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // API Route for AI code generation
  app.post("/api/generate-code", async (req, res) => {
    try {
      const { 
        pid, 
        keywords, 
        modelType, 
        wifiSsid, 
        wifiPassword, 
        mqttBroker, 
        mqttTopic,
        customApiKey 
      } = req.body;

      // Use user-provided API key from body, or fallback to environment variable
      const apiKey = customApiKey || process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return res.status(400).json({ 
          error: "API Key Gemini tidak ditemukan. Harap masukkan API Key di pengaturan atau pastikan environment variable GEMINI_API_KEY terkonfigurasi di panel Settings > Secrets." 
        });
      }

      // Initialize Gemini AI using official @google/genai
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const prompt = `
Anda adalah pakar sistem tertanam (embedded systems), khususnya pemrograman drone flight controller menggunakan ESP32 dan MPU6050.
Buatlah kode Arduino C++ (.ino) yang fungsional, terstruktur, dan siap dikompilasi (compile-ready) untuk ESP32 Flight Controller berdasarkan spesifikasi konfigurasi berikut:

1. KONFIGURASI DRONE:
   - Tipe Frame Drone: ${modelType || 'X'}-config (X-configuration atau Plus-configuration)
   - Sensor IMU: MPU6050 (menggunakan library Wire.h dan MPU6050_light.h atau perhitungan manual filter komplementer)
   - Output Motor: 4 pin PWM ESP32 yang terhubung ke ESC (Pin Motor 1, 2, 3, dan 4)

2. KONFIGURASI WIFI & MQTT:
   - WiFi SSID: "${wifiSsid || 'Drone_AP'}"
   - WiFi Password: "${wifiPassword || '12345678'}"
   - MQTT Broker: "${mqttBroker || 'broker.hivemq.com'}"
   - MQTT Topic Base: "${mqttTopic || 'drone/esp32'}"
   - Gunakan MQTT PubSubClient untuk menerima perintah manuver dan mempublikasikan data sensor (Roll, Pitch, Yaw, Kecepatan Motor).

3. NILAI PID SENSOR (DIKALIBRASI):
   - Roll PID: Kp=${pid?.roll?.kp || 1.5}, Ki=${pid?.roll?.ki || 0.1}, Kd=${pid?.roll?.kd || 0.4}
   - Pitch PID: Kp=${pid?.pitch?.kp || 1.5}, Ki=${pid?.pitch?.ki || 0.1}, Kd=${pid?.pitch?.kd || 0.4}
   - Yaw PID: Kp=${pid?.yaw?.kp || 2.0}, Ki=${pid?.yaw?.ki || 0.05}, Kd=${pid?.yaw?.kd || 0.2}

4. DEKODER PERINTAH SUARA (VOICE COMMANDS):
   Gunakan pemetaan kata kunci perintah suara berikut untuk memproses input teks perintah suara yang dikirimkan via MQTT (topic: "${mqttTopic || 'drone/esp32'}/voice") atau Serial Monitor:
   - ARM SYSTEM: ${JSON.stringify(keywords?.arm || [])}
   - DISARM SYSTEM: ${JSON.stringify(keywords?.disarm || [])}
   - TAKEOFF: ${JSON.stringify(keywords?.takeoff || [])}
   - LANDING: ${JSON.stringify(keywords?.land || [])}
   - HOVER / STABILIZE: ${JSON.stringify(keywords?.hover || [])}
   - FORWARD: ${JSON.stringify(keywords?.forward || [])}
   - BACKWARD: ${JSON.stringify(keywords?.backward || [])}
   - BANK LEFT: ${JSON.stringify(keywords?.left || [])}
   - BANK RIGHT: ${JSON.stringify(keywords?.right || [])}
   - ROTATE LEFT: ${JSON.stringify(keywords?.rotateLeft || [])}
   - ROTATE RIGHT: ${JSON.stringify(keywords?.rotateRight || [])}

Kode harus mencakup:
- Inisialisasi MPU6050 dan kalibrasi gyro otomatis pada saat setup().
- Koneksi ke WiFi dan MQTT Broker dengan fungsi reconnect() jika terputus.
- Loop kontrol PID berkecepatan tinggi (misalnya delta time dt konstan sekitar 4ms atau 250Hz).
- Algoritma pencampuran motor (Motor Mixing) yang tepat untuk konfigurasi ${modelType || 'X'} (misalnya Motor1=FR, Motor2=FL, Motor3=RL, Motor4=RR).
- Handler Callback MQTT untuk memproses kata kunci di atas dan menyesuaikan attitude targets (targetRoll, targetPitch, targetYaw) atau throttle.
- Dukungan parsing numerik "throttle [nilai]" (misal "throttle 50" diatur ke 50%).
- Serial print telemetri yang rapi agar kompatibel dengan Arduino Serial Plotter atau Serial Monitor.

Format keluaran harus berupa markdown berisi:
- Penjelasan singkat tentang koneksi pin (Wiring Diagram) dari ESP32 ke MPU6050 (SDA, SCL) dan ESC motor.
- Kode Arduino C++ (.ino) yang lengkap, bersih, dengan komentar mendalam berbahasa Indonesia.
- Langkah-langkah instalasi library yang dibutuhkan di Arduino IDE (misal MPU6050_light dan PubSubClient).
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({ result: response.text });
    } catch (err: any) {
      console.error("AI Generation error:", err);
      res.status(500).json({ error: err.message || "Gagal melakukan generate kode menggunakan AI." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
