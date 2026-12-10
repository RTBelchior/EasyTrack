
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Listar todas as sessões
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                s.*,
                u.nome AS utilizador_nome,
                e.nome AS equipa_nome,
                c.nome AS consola_nome
            FROM sessao s
            LEFT JOIN utilizador u ON s.utilizador_id = u.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            LEFT JOIN consola c ON s.consola_id = c.id
            ORDER BY s.inicio DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar sessões:", error);
        res.status(500).json({ erro: "Erro ao consultar sessões." });
    }
});

// ==========================================
// GET - Consultar sessão por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await db.query(`
            SELECT
                s.*,
                u.nome AS utilizador_nome,
                e.nome AS equipa_nome,
                c.nome AS consola_nome
            FROM sessao s
            LEFT JOIN utilizador u ON s.utilizador_id = u.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            LEFT JOIN consola c ON s.consola_id = c.id
            WHERE s.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar sessão:", error);
        res.status(500).json({ erro: "Erro ao consultar sessão." });
    }
});

// ==========================================
// POST - Criar sessão
// ==========================================
router.post("/", async (req, res) => {
    try {
        const {
            tipo,
            utilizador_id,
            equipa_id,
            consola_id,
            inicio,
            notas
        } = req.body;

        if (!["pessoal", "treino", "jogo"].includes(tipo)) {
            return res.status(400).json({
                erro: "O tipo deve ser pessoal, treino ou jogo."
            });
        }

        if (!inicio) {
            return res.status(400).json({
                erro: "O campo inicio é obrigatório."
            });
        }

        if (tipo === "pessoal" && (!utilizador_id || equipa_id)) {
            return res.status(400).json({
                erro: "Uma sessão pessoal exige utilizador_id e não pode ter equipa_id."
            });
        }

        if (tipo !== "pessoal" && (!equipa_id || utilizador_id)) {
            return res.status(400).json({
                erro: "Uma sessão de treino ou jogo exige equipa_id e não pode ter utilizador_id."
            });
        }

        const [result] = await db.query(`
            INSERT INTO sessao
                (tipo, utilizador_id, equipa_id, consola_id, inicio, notas)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            tipo,
            utilizador_id || null,
            equipa_id || null,
            consola_id || null,
            inicio,
            notas || null
        ]);

        res.status(201).json({
            mensagem: "Sessão criada com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao criar sessão:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O utilizador, equipa ou consola indicada não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao criar sessão." });
    }
});

// ==========================================
// PUT - Atualizar sessão
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const { fim, notas, consola_id } = req.body;

        const campos = [];
        const valores = [];

        if (fim !== undefined) {
            campos.push("fim = ?");
            valores.push(fim);
        }

        if (notas !== undefined) {
            campos.push("notas = ?");
            valores.push(notas);
        }

        if (consola_id !== undefined) {
            campos.push("consola_id = ?");
            valores.push(consola_id);
        }

        if (campos.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        valores.push(id);

        const [result] = await db.query(
            `UPDATE sessao SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM sessao WHERE id = ?",
                [id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Sessão não encontrada."
                });
            }
        }

        res.json({ mensagem: "Sessão atualizada com sucesso." });

    } catch (error) {
        console.error("Erro ao atualizar sessão:", error);
        res.status(500).json({ erro: "Erro ao atualizar sessão." });
    }
});

module.exports = router;
