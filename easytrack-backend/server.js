
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./config/database");

const authRoutes = require("./routes/auth");
const authMiddleware = require("./middleware/authMiddleware");

const measurementsRoutes = require("./routes/measurements");
const participantsRoutes = require("./routes/participants");
const sessionsRoutes = require("./routes/sessions");
const usersRoutes = require("./routes/users");
const deviceAssignmentsRoutes = require("./routes/deviceAssignments");
const alertConfigurationsRoutes = require("./routes/alertConfigurations");
const clubsRoutes = require("./routes/clubs");
const teamsRoutes = require("./routes/teams");
const consolesRoutes = require("./routes/consoles");
const gamesRoutes = require("./routes/games");
const gameEventsRoutes = require("./routes/gameEvents");
const devicesRoutes = require("./routes/devices");
const summariesRoutes = require("./routes/summaries");
const alertsRoutes = require("./routes/alerts");

const app = express();

app.use(cors());
app.use(express.json());

// ==========================================
// ROTAS PÚBLICAS
// ==========================================

app.get("/", (req, res) => {
    res.json({
        message: "EasyTrack API está a funcionar!"
    });
});

app.get("/api/health", async (req, res) => {
    try {
        const [rows] = await db.query("SELECT 1 AS resultado");

        res.json({
            server: "Online",
            database: "Connected",
            test: rows[0].resultado
        });

    } catch (error) {
        console.error("Erro MySQL:", error.message);

        res.status(500).json({
            server: "Online",
            database: "Disconnected",
            error: "Não foi possível ligar à base de dados."
        });
    }
});

// Login público
app.use("/api/auth", authRoutes);

// ==========================================
// MIDDLEWARE JWT
// ==========================================

app.use("/api", authMiddleware);

// ==========================================
// ROTAS PROTEGIDAS
// ==========================================

app.use("/api/measurements", measurementsRoutes);
app.use("/api/participants", participantsRoutes);
app.use("/api/sessions", sessionsRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/alerts", alertsRoutes);
app.use("/api/alert-configurations", alertConfigurationsRoutes);
app.use("/api/clubs", clubsRoutes);
app.use("/api/teams", teamsRoutes);
app.use("/api/consoles", consolesRoutes);
app.use("/api/games", gamesRoutes);
app.use("/api/game-events", gameEventsRoutes);
app.use("/api/devices", devicesRoutes);
app.use("/api/device-assignments", deviceAssignmentsRoutes);
app.use("/api/summaries", summariesRoutes);

// ==========================================
// INICIAR SERVIDOR
// ==========================================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`EasyTrack API disponível na porta ${PORT}`);
});
