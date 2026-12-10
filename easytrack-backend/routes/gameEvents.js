
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// GET - Consultar tipos de evento
router.get("/types", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT id, nome
            FROM tipo_evento
            ORDER BY nome
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar tipos de evento:", error);
        res.status(500).json({
            erro: "Erro ao consultar tipos de evento."
        });
    }
});

// GET - Listar todos os eventos
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                ev.*,
                te.nome AS tipo_evento,
                u.nome AS jogador_nome,
                ur.nome AS jogador_relacionado_nome
            FROM evento_jogo ev
            INNER JOIN tipo_evento te ON ev.tipo_evento_id = te.id
            LEFT JOIN utilizador u ON ev.utilizador_id = u.id
            LEFT JOIN utilizador ur ON ev.utilizador_relacionado_id = ur.id
            ORDER BY ev.jogo_id, ev.minuto, ev.segundo
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar eventos:", error);
        res.status(500).json({ erro: "Erro ao consultar eventos." });
    }
});

// GET - Consultar eventos de um jogo
router.get("/game/:gameId", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                ev.*,
                te.nome AS tipo_evento,
                u.nome AS jogador_nome,
                ur.nome AS jogador_relacionado_nome
            FROM evento_jogo ev
            INNER JOIN tipo_evento te ON ev.tipo_evento_id = te.id
            LEFT JOIN utilizador u ON ev.utilizador_id = u.id
            LEFT JOIN utilizador ur ON ev.utilizador_relacionado_id = ur.id
            WHERE ev.jogo_id = ?
            ORDER BY ev.minuto, ev.segundo
        `, [req.params.gameId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar eventos do jogo:", error);
        res.status(500).json({
            erro: "Erro ao consultar eventos do jogo."
        });
    }
});

// GET - Consultar evento por ID
router.get("/:id", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                ev.*,
                te.nome AS tipo_evento,
                u.nome AS jogador_nome,
                ur.nome AS jogador_relacionado_nome
            FROM evento_jogo ev
            INNER JOIN tipo_evento te ON ev.tipo_evento_id = te.id
            LEFT JOIN utilizador u ON ev.utilizador_id = u.id
            LEFT JOIN utilizador ur ON ev.utilizador_relacionado_id = ur.id
            WHERE ev.id = ?
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({ erro: "Evento não encontrado." });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar evento:", error);
        res.status(500).json({ erro: "Erro ao consultar evento." });
    }
});

// POST - Registar evento
router.post("/", async (req, res) => {
    try {
        const {
            jogo_id,
            tipo_evento_id,
            utilizador_id,
            utilizador_relacionado_id,
            minuto,
            segundo,
            parte,
            timestamp
        } = req.body;

        if (!jogo_id || !tipo_evento_id || minuto === undefined) {
            return res.status(400).json({
                erro: "Os campos jogo_id, tipo_evento_id e minuto são obrigatórios."
            });
        }

        if (!Number.isInteger(Number(minuto)) || Number(minuto) < 0) {
            return res.status(400).json({
                erro: "O minuto deve ser um número inteiro igual ou superior a zero."
            });
        }

        if (segundo !== undefined && segundo !== null &&
            (!Number.isInteger(Number(segundo)) ||
             Number(segundo) < 0 || Number(segundo) > 59)) {
            return res.status(400).json({
                erro: "O segundo deve ser um número entre 0 e 59."
            });
        }

        const partesPermitidas = [
            "1a_parte",
            "2a_parte",
            "prolongamento"
        ];

        if (parte && !partesPermitidas.includes(parte)) {
            return res.status(400).json({
                erro: "Parte do jogo inválida."
            });
        }

        const [result] = await db.query(`
            INSERT INTO evento_jogo
                (jogo_id, tipo_evento_id, utilizador_id,
                 utilizador_relacionado_id, minuto, segundo,
                 parte, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            jogo_id,
            tipo_evento_id,
            utilizador_id || null,
            utilizador_relacionado_id || null,
            Number(minuto),
            segundo ?? null,
            parte || "1a_parte",
            timestamp || null
        ]);

        res.status(201).json({
            mensagem: "Evento registado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao registar evento:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O jogo, tipo de evento ou utilizador indicado não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao registar evento." });
    }
});

// PUT - Atualizar evento
router.put("/:id", async (req, res) => {
    try {
        const camposPermitidos = [
            "tipo_evento_id",
            "utilizador_id",
            "utilizador_relacionado_id",
            "minuto",
            "segundo",
            "parte",
            "timestamp"
        ];

        const campos = [];
        const valores = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                campos.push(`${campo} = ?`);
                valores.push(req.body[campo]);
            }
        }

        if (campos.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        valores.push(req.params.id);

        const [result] = await db.query(
            `UPDATE evento_jogo SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM evento_jogo WHERE id = ?",
                [req.params.id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Evento não encontrado."
                });
            }
        }

        res.json({ mensagem: "Evento atualizado com sucesso." });

    } catch (error) {
        console.error("Erro ao atualizar evento:", error);
        res.status(500).json({ erro: "Erro ao atualizar evento." });
    }
});

// DELETE - Eliminar evento
router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.query(
            "DELETE FROM evento_jogo WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ erro: "Evento não encontrado." });
        }

        res.json({ mensagem: "Evento eliminado com sucesso." });

    } catch (error) {
        console.error("Erro ao eliminar evento:", error);
        res.status(500).json({ erro: "Erro ao eliminar evento." });
    }
});

module.exports = router;
