
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// GET - Listar jogos
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                j.*,
                s.inicio,
                s.fim,
                e.nome AS equipa_nome
            FROM jogo j
            INNER JOIN sessao s ON j.sessao_id = s.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            ORDER BY s.inicio DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar jogos:", error);
        res.status(500).json({ erro: "Erro ao consultar jogos." });
    }
});

// GET - Consultar jogo por ID
router.get("/:id", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                j.*,
                s.inicio,
                s.fim,
                e.nome AS equipa_nome
            FROM jogo j
            INNER JOIN sessao s ON j.sessao_id = s.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            WHERE j.id = ?
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({ erro: "Jogo não encontrado." });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar jogo:", error);
        res.status(500).json({ erro: "Erro ao consultar jogo." });
    }
});

// POST - Criar jogo
router.post("/", async (req, res) => {
    try {
        const {
            sessao_id,
            adversario,
            competicao,
            local,
            em_casa,
            golos_marcados,
            golos_sofridos
        } = req.body;

        if (!sessao_id) {
            return res.status(400).json({
                erro: "O campo sessao_id é obrigatório."
            });
        }

        // Confirmar que a sessão existe e é do tipo jogo
        const [sessoes] = await db.query(
            "SELECT id, tipo FROM sessao WHERE id = ?",
            [sessao_id]
        );

        if (sessoes.length === 0) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        if (sessoes[0].tipo !== "jogo") {
            return res.status(400).json({
                erro: "A sessão indicada não é do tipo jogo."
            });
        }

        const [result] = await db.query(`
            INSERT INTO jogo
                (sessao_id, adversario, competicao, local,
                 em_casa, golos_marcados, golos_sofridos)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            sessao_id,
            adversario || null,
            competicao || null,
            local || null,
            em_casa !== undefined ? em_casa : true,
            golos_marcados ?? 0,
            golos_sofridos ?? 0
        ]);

        res.status(201).json({
            mensagem: "Jogo criado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao criar jogo:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe um jogo associado a esta sessão."
            });
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "A sessão indicada não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao criar jogo." });
    }
});

// PUT - Atualizar jogo
router.put("/:id", async (req, res) => {
    try {
        const camposPermitidos = [
            "adversario",
            "competicao",
            "local",
            "em_casa",
            "golos_marcados",
            "golos_sofridos"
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
            `UPDATE jogo SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM jogo WHERE id = ?",
                [req.params.id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Jogo não encontrado."
                });
            }
        }

        res.json({ mensagem: "Jogo atualizado com sucesso." });

    } catch (error) {
        console.error("Erro ao atualizar jogo:", error);
        res.status(500).json({ erro: "Erro ao atualizar jogo." });
    }
});

// DELETE - Eliminar jogo
router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.query(
            "DELETE FROM jogo WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ erro: "Jogo não encontrado." });
        }

        res.json({ mensagem: "Jogo eliminado com sucesso." });

    } catch (error) {
        console.error("Erro ao eliminar jogo:", error);
        res.status(500).json({ erro: "Erro ao eliminar jogo." });
    }
});

module.exports = router;
