
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Listar todas as equipas
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                e.*,
                c.nome AS clube_nome
            FROM equipa e
            INNER JOIN clube c ON e.clube_id = c.id
            ORDER BY e.id DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar equipas:", error);
        res.status(500).json({ erro: "Erro ao consultar equipas." });
    }
});

// ==========================================
// GET - Consultar equipa por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await db.query(`
            SELECT
                e.*,
                c.nome AS clube_nome
            FROM equipa e
            INNER JOIN clube c ON e.clube_id = c.id
            WHERE e.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({ erro: "Equipa não encontrada." });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar equipa:", error);
        res.status(500).json({ erro: "Erro ao consultar equipa." });
    }
});

// ==========================================
// POST - Criar equipa
// ==========================================
router.post("/", async (req, res) => {
    try {
        const { clube_id, nome, escalao, modalidade } = req.body;

        if (!clube_id || !nome) {
            return res.status(400).json({
                erro: "Os campos clube_id e nome são obrigatórios."
            });
        }

        if (!Number.isInteger(Number(clube_id)) || Number(clube_id) <= 0) {
            return res.status(400).json({
                erro: "O clube_id tem de ser um número inteiro positivo."
            });
        }

        const [result] = await db.query(`
            INSERT INTO equipa
                (clube_id, nome, escalao, modalidade)
            VALUES (?, ?, ?, ?)
        `, [
            Number(clube_id),
            nome,
            escalao || null,
            modalidade || "futebol"
        ]);

        res.status(201).json({
            mensagem: "Equipa criada com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao criar equipa:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O clube indicado não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao criar equipa." });
    }
});

// ==========================================
// PUT - Atualizar equipa
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const camposPermitidos = [
            "clube_id",
            "nome",
            "escalao",
            "modalidade"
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

        valores.push(id);

        const [result] = await db.query(
            `UPDATE equipa SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Equipa não encontrada."
            });
        }

        res.json({ mensagem: "Equipa atualizada com sucesso." });

    } catch (error) {
        console.error("Erro ao atualizar equipa:", error);
        res.status(500).json({ erro: "Erro ao atualizar equipa." });
    }
});

// ==========================================
// DELETE - Eliminar equipa
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query(
            "DELETE FROM equipa WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Equipa não encontrada."
            });
        }

        res.json({ mensagem: "Equipa eliminada com sucesso." });

    } catch (error) {
        console.error("Erro ao eliminar equipa:", error);
        res.status(500).json({ erro: "Erro ao eliminar equipa." });
    }
});

module.exports = router;
