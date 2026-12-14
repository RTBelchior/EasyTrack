
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Consultar todos os resumos
// ==========================================

router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                r.*,
                u.nome AS utilizador_nome
            FROM resumo_sessao r
            INNER JOIN utilizador u ON r.utilizador_id = u.id
            ORDER BY r.sessao_id DESC
        `);

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ erro: "Erro ao consultar resumos." });
    }
});

// ==========================================
// GET - Consultar resumos de uma sessão
// ==========================================

router.get("/session/:sessionId", async (req, res) => {
    try {
        const { sessionId } = req.params;

        const [rows] = await db.query(`
            SELECT
                r.*,
                u.nome AS utilizador_nome
            FROM resumo_sessao r
            INNER JOIN utilizador u ON r.utilizador_id = u.id
            WHERE r.sessao_id = ?
        `, [sessionId]);

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ erro: "Erro ao consultar resumos da sessão." });
    }
});

// ==========================================
// GET - Consultar resumos de um utilizador
// ==========================================

router.get("/user/:userId", async (req, res) => {
    try {
        const { userId } = req.params;

        const [rows] = await db.query(`
            SELECT *
            FROM resumo_sessao
            WHERE utilizador_id = ?
            ORDER BY sessao_id DESC
        `, [userId]);

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ erro: "Erro ao consultar resumos do utilizador." });
    }
});

// ==========================================
// POST - Calcular resumo de uma sessão
// ==========================================

router.post("/session/:sessionId/calculate", async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { sessionId } = req.params;

        const [sessions] = await connection.query(
            "SELECT id FROM sessao WHERE id = ?",
            [sessionId]
        );

        if (sessions.length === 0) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        const [measurements] = await connection.query(`
            SELECT
                a.utilizador_id,
                a.timestamp,
                a.fc_bpm,
                a.spo2,
                a.velocidade_kmh,
                u.fc_max
            FROM amostra a
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            WHERE a.sessao_id = ?
            ORDER BY a.utilizador_id, a.timestamp
        `, [sessionId]);

        if (measurements.length === 0) {
            return res.status(400).json({
                erro: "Esta sessão ainda não tem medições."
            });
        }

        // Agrupar medições por utilizador
        const utilizadores = {};

        for (const m of measurements) {
            if (!utilizadores[m.utilizador_id]) {
                utilizadores[m.utilizador_id] = [];
            }

            utilizadores[m.utilizador_id].push(m);
        }

        const resultados = [];

        for (const [userId, amostras] of Object.entries(utilizadores)) {
            const fc = amostras
                .map(a => Number(a.fc_bpm))
                .filter(v => Number.isFinite(v) && v > 0);

            const spo2 = amostras
                .map(a => Number(a.spo2))
                .filter(v => Number.isFinite(v));

            const velocidades = amostras
                .map(a => Number(a.velocidade_kmh))
                .filter(v => Number.isFinite(v) && v >= 0);

            const fcMedia = fc.length
                ? fc.reduce((a, b) => a + b, 0) / fc.length
                : null;

            const fcMax = fc.length ? Math.max(...fc) : null;
            const fcMin = fc.length ? Math.min(...fc) : null;

            const spo2Media = spo2.length
                ? spo2.reduce((a, b) => a + b, 0) / spo2.length
                : null;

            const spo2Min = spo2.length ? Math.min(...spo2) : null;

            const velocidadeMedia = velocidades.length
                ? velocidades.reduce((a, b) => a + b, 0) / velocidades.length
                : null;

            const velocidadeMax = velocidades.length
                ? Math.max(...velocidades)
                : null;

            // Calcular distância e tempo em zonas cardíacas
            const zonas = [0, 0, 0, 0, 0];
            let distancia = 0;

            for (let i = 0; i < amostras.length - 1; i++) {
                const atual = amostras[i];
                const seguinte = amostras[i + 1];

                const tempoAtual = new Date(atual.timestamp).getTime();
                const tempoSeguinte = new Date(seguinte.timestamp).getTime();

                let segundos = (tempoSeguinte - tempoAtual) / 1000;

                // Ignorar intervalos superiores a 10 segundos
                if (!Number.isFinite(segundos) || segundos <= 0 || segundos > 10) {
                    continue;
                }

                const velocidade = Number(atual.velocidade_kmh);

                if (Number.isFinite(velocidade) && velocidade >= 0) {
                    distancia += (velocidade * 1000 / 3600) * segundos;
                }

                const fcAtual = Number(atual.fc_bpm);
                const fcMaxima = Number(atual.fc_max);

                if (
                    Number.isFinite(fcAtual) &&
                    Number.isFinite(fcMaxima) &&
                    fcMaxima > 0
                ) {
                    const percentagem = fcAtual / fcMaxima;

                    if (percentagem < 0.60) zonas[0] += segundos;
                    else if (percentagem < 0.70) zonas[1] += segundos;
                    else if (percentagem < 0.80) zonas[2] += segundos;
                    else if (percentagem < 0.90) zonas[3] += segundos;
                    else zonas[4] += segundos;
                }
            }

            // Guardar ou atualizar o resumo
            await connection.query(`
                INSERT INTO resumo_sessao (
                    sessao_id,
                    utilizador_id,
                    fc_media,
                    fc_max,
                    fc_min,
                    spo2_media,
                    spo2_min,
                    velocidade_max,
                    velocidade_media,
                    distancia_m,
                    tempo_zona_1,
                    tempo_zona_2,
                    tempo_zona_3,
                    tempo_zona_4,
                    tempo_zona_5
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    fc_media = VALUES(fc_media),
                    fc_max = VALUES(fc_max),
                    fc_min = VALUES(fc_min),
                    spo2_media = VALUES(spo2_media),
                    spo2_min = VALUES(spo2_min),
                    velocidade_max = VALUES(velocidade_max),
                    velocidade_media = VALUES(velocidade_media),
                    distancia_m = VALUES(distancia_m),
                    tempo_zona_1 = VALUES(tempo_zona_1),
                    tempo_zona_2 = VALUES(tempo_zona_2),
                    tempo_zona_3 = VALUES(tempo_zona_3),
                    tempo_zona_4 = VALUES(tempo_zona_4),
                    tempo_zona_5 = VALUES(tempo_zona_5)
            `, [
                sessionId,
                userId,
                fcMedia,
                fcMax,
                fcMin,
                spo2Media,
                spo2Min,
                velocidadeMax,
                velocidadeMedia,
                Math.round(distancia),
                ...zonas.map(z => Math.round(z))
            ]);

            resultados.push({
                utilizador_id: Number(userId),
                fc_media: fcMedia,
                fc_max: fcMax,
                fc_min: fcMin,
                spo2_media: spo2Media,
                spo2_min: spo2Min,
                velocidade_media: velocidadeMedia,
                velocidade_max: velocidadeMax,
                distancia_m: Math.round(distancia),
                tempo_zona_1: Math.round(zonas[0]),
                tempo_zona_2: Math.round(zonas[1]),
                tempo_zona_3: Math.round(zonas[2]),
                tempo_zona_4: Math.round(zonas[3]),
                tempo_zona_5: Math.round(zonas[4])
            });
        }

        res.status(200).json({
            mensagem: "Resumos calculados e guardados com sucesso.",
            sessao_id: Number(sessionId),
            resumos: resultados
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao calcular os resumos da sessão."
        });
    } finally {
        connection.release();
    }
});

// ==========================================
// GET - Consultar resumo por ID
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await db.query(
            "SELECT * FROM resumo_sessao WHERE id = ?",
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Resumo não encontrado."
            });
        }

        res.json(rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ erro: "Erro ao consultar resumo." });
    }
});

module.exports = router;
