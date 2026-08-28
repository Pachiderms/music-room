import express from "express";

const app = express();
const port = 3000;

app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).json({
        status: "ok",
        service: "music-room-backend",
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString()
    });
});

app.listen(port, () => {
    console.log(`Backend running on port ${port}`);
});