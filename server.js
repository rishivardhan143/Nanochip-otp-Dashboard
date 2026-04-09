const express = require('express');
const cors = require('cors');

const app = express();

// ✅ Middleware
app.use(express.json());
app.use(cors()); // allow dashboard access
app.use(express.static('.')); // serve static files

// ✅ Store latest data
let latestData = {
    rpm: 0,
    voltage: 0,
    temperature: 0,
    current: 0,
    timestamp: new Date()
};

let throttle = 2000;
let isThrottleControlled = false;

function normalizeThrottle(rawThrottle) {
    return Math.max(0, Math.min(4095, Number(rawThrottle) || 0));
}

// Function to simulate sensor data based on throttle
function simulateDataFromThrottle(rawThrottle) {
    const throttleRaw = normalizeThrottle(rawThrottle);
    if (throttleRaw === 0) {
        return {
            rpm: 0,
            voltage: 0,
            current: 0,
            temperature: 0
        };
    }

    const throttleNormalized = throttleRaw / 4095;
    const baseRpm = throttleNormalized * 5000;
    const voltage = 42 + (throttleNormalized * 6);
    const current = Math.max(0, (throttleNormalized * 15));
    const temperature = 30 + (throttleNormalized * 35);

    return {
        rpm: baseRpm,
        voltage: parseFloat(voltage.toFixed(2)),
        current: parseFloat(current.toFixed(2)),
        temperature: parseFloat(temperature.toFixed(1))
    };
}

// ================= THROTTLE CONTROL =================
app.post('/setThrottle', (req, res) => {
    throttle = normalizeThrottle(req.body.throttle);
    isThrottleControlled = true;

    console.log(`Throttle: ${throttle}`);
    
    const simulated = simulateDataFromThrottle(throttle);
    latestData = {
        ...simulated,
        timestamp: new Date()
    };

    res.status(200).json({ throttle, data: latestData });
});

app.get('/getThrottle', (req, res) => {
    res.json({ throttle });
});

// ================= RECEIVE DATA FROM ESP32 =================
app.post('/data', (req, res) => {
    if (isThrottleControlled) {
        return res.status(200).json({ message: "ESP32 data ignored while web throttle is active" });
    }

    latestData = {
        ...req.body,
        timestamp: new Date()
    };

    console.log("📡 Data Received from ESP32:");
    console.log(latestData);

    res.status(200).json({ message: "Data received successfully" });
});

// ================= SEND DATA TO DASHBOARD =================
app.get('/data', (req, res) => {
    if (isThrottleControlled) {
        const simulated = simulateDataFromThrottle(throttle);
        latestData = {
            ...simulated,
            timestamp: new Date()
        };
    }
    res.json(latestData);
});

// ================= HEALTH CHECK =================
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/dashboard.html');
});

// ================= START SERVER =================
// 🔥 IMPORTANT: 0.0.0.0 allows hotspot / external devices
const PORT = 3000;
app.listen(PORT, '0.0.0.0', async () => {
    console.log(`🚀 Server running on port ${PORT}`);
    const open = await import('open');
    open.default(`http://10.109.105.240:${PORT}`);
});