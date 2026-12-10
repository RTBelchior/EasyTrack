
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// POST - RECEBER E GUARDAR UMA MEDIÇÃO
// ==========================================

router.post("/", async (req, res) => {
    try {
        const {
            sessao_id,
            utilizador_id,
            dispositivo_id,
            fc_bpm,
            spo2,
            velocidade_kmh,
            latitude,
            longitude,
            qualidade_sinal,
            bateria_pct
        } = req.body;

        // Validar campos obrigatórios
        if (
            !sessao_id ||
            !utilizador_id ||
            !dispositivo_id ||
            fc_bpm == null ||
            spo2 == null ||
            velocidade_kmh == null
        ) {
            return res.status(400).json({
                erro: "Faltam campos obrigatórios."
            });
        }

        // Validar valores
        if (
            !Number.isInteger(Number(sessao_id)) ||
            !Number.isInteger(Number(utilizador_id)) ||
            !Number.isInteger(Number(dispositivo_id)) ||
            !Number.isFinite(Number(fc_bpm)) ||
            !Number.isFinite(Number(spo2)) ||
            !Number.isFinite(Number(velocidade_kmh)) ||
            Number(fc_bpm) < 0 ||
            Number(spo2) < 0 ||
            Number(spo2) > 100 ||
            Number(velocidade_kmh) < 0
        ) {
            return res.status(400).json({
                erro: "Os valores enviados são inválidos."
            });
        }

        const sql = `
            INSERT INTO amostra (
                sessao_id,
                utilizador_id,
                dispositivo_id,
                timestamp,
                fc_bpm,
                spo2,
                velocidade_kmh,
                latitude,
                longitude,
                qualidade_sinal,
                bateria_pct
            )
            VALUES (?, ?, ?, CURRENT_TIMESTAMP(3), ?, ?, ?, ?, ?, ?, ?)
        `;

        const valores = [
            sessao_id,
            utilizador_id,
            dispositivo_id,
            fc_bpm,
            spo2,
            velocidade_kmh,
            latitude ?? null,
            longitude ?? null,
            qualidade_sinal ?? null,
            bateria_pct ?? null
        ];

        const [resultado] = await db.execute(sql, valores);

        res.status(201).json({
            mensagem: "Medição guardada com sucesso!",
            amostra_id: resultado.insertId
        });

    } catch (error) {
        console.error("========== ERRO AO GUARDAR MEDIÇÃO ==========");
        console.error("Mensagem:", error.message);
        console.error("Código:", error.code);
        console.error("SQL Message:", error.sqlMessage);
        console.error("SQL State:", error.sqlState);
        console.error("=============================================");

        res.status(500).json({
            erro: "Não foi possível guardar a medição."
        });
    }
});

// ==========================================
// GET - CONSULTAR MEDIÇÕES DE UM UTILIZADOR
// ==========================================

router.get("/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                erro: "ID de utilizador inválido."
            });
        }

        const sql = `
            SELECT *
            FROM amostra
            WHERE utilizador_id = ?
            ORDER BY timestamp DESC
            LIMIT 100
        `;

        const [resultados] = await db.execute(sql, [userId]);

        res.json({
            total: resultados.length,
            medicoes: resultados
        });

    } catch (error) {
        console.error("Erro ao consultar medições:", error.message);

        res.status(500).json({
            erro: "Não foi possível consultar as medições."
        });
    }
});

module.exports = router;
