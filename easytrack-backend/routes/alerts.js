
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Listar todos os alertas
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            ORDER BY a.timestamp DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas:", error);
        res.status(500).json({ erro: "Erro ao consultar alertas." });
    }
});

// ==========================================
// GET - Consultar alertas não lidos
// ==========================================
router.get("/unread", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            WHERE a.lido = FALSE
            ORDER BY a.timestamp DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas não lidos:", error);
        res.status(500).json({
            erro: "Erro ao consultar alertas não lidos."
        });
    }
});

// ==========================================
// GET - Alertas de um utilizador
// ==========================================
router.get("/user/:userId", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            WHERE a.utilizador_id = ?
            ORDER BY a.timestamp DESC
        `, [req.params.userId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas do utilizador:", error);
        res.status(500).json({
            erro: "Erro ao consultar alertas do utilizador."
        });
    }
});

// ==========================================
// GET - Alertas de uma sessão
// ==========================================
router.get("/session/:sessionId", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            WHERE a.sessao_id = ?
            ORDER BY a.timestamp DESC
        `, [req.params.sessionId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas da sessão:", error);
        res.status(500).json({
            erro: "Erro ao consultar alertas da sessão."
        });
    }
});

// ==========================================
// GET - Consultar alerta por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            WHERE a.id = ?
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Alerta não encontrado."
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar alerta:", error);
        res.status(500).json({ erro: "Erro ao consultar alerta." });
    }
});

// ==========================================
// POST - Registar alerta
// ==========================================
router.post("/", async (req, res) => {
    try {
        const {
            configuracao_id,
            sessao_id,
            utilizador_id,
            valor_medido,
            timestamp
        } = req.body;

        if (
            !configuracao_id ||
            !sessao_id ||
            !utilizador_id ||
            valor_medido === undefined
        ) {
            return res.status(400).json({
                erro: "Os campos configuracao_id, sessao_id, utilizador_id e valor_medido são obrigatórios."
            });
        }

        if (!Number.isFinite(Number(valor_medido))) {
            return res.status(400).json({
                erro: "O valor_medido tem de ser numérico."
            });
        }

        const [result] = await db.query(`
            INSERT INTO alerta
                (configuracao_id, sessao_id, utilizador_id,
                 valor_medido, timestamp)
            VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP(3)))
        `, [
            configuracao_id,
            sessao_id,
            utilizador_id,
            Number(valor_medido),
            timestamp || null
        ]);

        res.status(201).json({
            mensagem: "Alerta registado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao registar alerta:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "A configuração, sessão ou utilizador indicado não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao registar alerta." });
    }
});

// ==========================================
// PUT - Marcar alerta como lido
// ==========================================
router.put("/:id/read", async (req, res) => {
    try {
        const [result] = await db.query(`
            UPDATE alerta
            SET lido = TRUE
            WHERE id = ?
        `, [req.params.id]);

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM alerta WHERE id = ?",
                [req.params.id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Alerta não encontrado."
                });
            }
        }

        res.json({ mensagem: "Alerta marcado como lido." });

    } catch (error) {
        console.error("Erro ao atualizar alerta:", error);
        res.status(500).json({ erro: "Erro ao atualizar alerta." });
    }
});

module.exports = router;
