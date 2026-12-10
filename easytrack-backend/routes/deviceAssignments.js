
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Listar todas as atribuições
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                d.numero_serie,
                u.nome AS utilizador_nome
            FROM atribuicao_dispositivo a
            INNER JOIN dispositivo d ON a.dispositivo_id = d.id
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            ORDER BY a.data_inicio DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar atribuições:", error);
        res.status(500).json({ erro: "Erro ao consultar atribuições." });
    }
});

// ==========================================
// GET - Histórico de um dispositivo
// ==========================================
router.get("/device/:deviceId", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                d.numero_serie
            FROM atribuicao_dispositivo a
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            INNER JOIN dispositivo d ON a.dispositivo_id = d.id
            WHERE a.dispositivo_id = ?
            ORDER BY a.data_inicio DESC
        `, [req.params.deviceId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar histórico:", error);
        res.status(500).json({ erro: "Erro ao consultar histórico." });
    }
});

// ==========================================
// GET - Dispositivos de um utilizador
// ==========================================
router.get("/user/:userId", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                d.numero_serie,
                d.mac_ble,
                d.estado
            FROM atribuicao_dispositivo a
            INNER JOIN dispositivo d ON a.dispositivo_id = d.id
            WHERE a.utilizador_id = ?
            ORDER BY a.data_inicio DESC
        `, [req.params.userId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar dispositivos do utilizador:", error);
        res.status(500).json({
            erro: "Erro ao consultar dispositivos do utilizador."
        });
    }
});

// ==========================================
// POST - Atribuir dispositivo a utilizador
// ==========================================
router.post("/", async (req, res) => {
    try {
        const { dispositivo_id, utilizador_id, data_inicio } = req.body;

        if (!dispositivo_id || !utilizador_id) {
            return res.status(400).json({
                erro: "Os campos dispositivo_id e utilizador_id são obrigatórios."
            });
        }

        // Verificar se o dispositivo já tem uma atribuição ativa
        const [ativas] = await db.query(`
            SELECT id
            FROM atribuicao_dispositivo
            WHERE dispositivo_id = ?
              AND data_fim IS NULL
        `, [dispositivo_id]);

        if (ativas.length > 0) {
            return res.status(409).json({
                erro: "Este dispositivo já está atribuído a um utilizador."
            });
        }

        const [result] = await db.query(`
            INSERT INTO atribuicao_dispositivo
                (dispositivo_id, utilizador_id, data_inicio)
            VALUES (?, ?, ?)
        `, [
            dispositivo_id,
            utilizador_id,
            data_inicio || new Date()
        ]);

        res.status(201).json({
            mensagem: "Dispositivo atribuído com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao atribuir dispositivo:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O dispositivo ou utilizador indicado não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao atribuir dispositivo." });
    }
});

// ==========================================
// PUT - Terminar atribuição
// ==========================================
router.put("/:id/end", async (req, res) => {
    try {
        const data_fim = req.body.data_fim || new Date();

        const [result] = await db.query(`
            UPDATE atribuicao_dispositivo
            SET data_fim = ?
            WHERE id = ?
              AND data_fim IS NULL
        `, [data_fim, req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Atribuição não encontrada ou já terminada."
            });
        }

        res.json({
            mensagem: "Atribuição terminada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao terminar atribuição:", error);
        res.status(500).json({
            erro: "Erro ao terminar atribuição."
        });
    }
});

module.exports = router;
