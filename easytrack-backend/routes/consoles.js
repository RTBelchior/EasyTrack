
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// GET - Listar consolas
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT c.*, cl.nome AS clube_nome
            FROM consola c
            INNER JOIN clube cl ON c.clube_id = cl.id
            ORDER BY c.id DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar consolas:", error);
        res.status(500).json({ erro: "Erro ao consultar consolas." });
    }
});

// GET - Consultar consola por ID
router.get("/:id", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT c.*, cl.nome AS clube_nome
            FROM consola c
            INNER JOIN clube cl ON c.clube_id = cl.id
            WHERE c.id = ?
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({ erro: "Consola não encontrada." });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar consola:", error);
        res.status(500).json({ erro: "Erro ao consultar consola." });
    }
});

// POST - Registar consola
router.post("/", async (req, res) => {
    try {
        const { clube_id, numero_serie, nome } = req.body;

        if (!clube_id || !numero_serie || !numero_serie.trim()) {
            return res.status(400).json({
                erro: "Os campos clube_id e numero_serie são obrigatórios."
            });
        }

        const [result] = await db.query(`
            INSERT INTO consola (clube_id, numero_serie, nome)
            VALUES (?, ?, ?)
        `, [clube_id, numero_serie.trim(), nome || null]);

        res.status(201).json({
            mensagem: "Consola registada com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao registar consola:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe uma consola com esse número de série."
            });
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O clube indicado não existe."
            });
        }

        res.status(500).json({ erro: "Erro ao registar consola." });
    }
});

// PUT - Atualizar consola
router.put("/:id", async (req, res) => {
    try {
        const camposPermitidos = [
            "clube_id",
            "numero_serie",
            "nome",
            "ultima_comunicacao"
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
            `UPDATE consola SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM consola WHERE id = ?",
                [req.params.id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Consola não encontrada."
                });
            }
        }

        res.json({ mensagem: "Consola atualizada com sucesso." });

    } catch (error) {
        console.error("Erro ao atualizar consola:", error);
        res.status(500).json({ erro: "Erro ao atualizar consola." });
    }
});

// DELETE - Eliminar consola
router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.query(
            "DELETE FROM consola WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Consola não encontrada."
            });
        }

        res.json({ mensagem: "Consola eliminada com sucesso." });

    } catch (error) {
        console.error("Erro ao eliminar consola:", error);
        res.status(500).json({ erro: "Erro ao eliminar consola." });
    }
});

module.exports = router;
