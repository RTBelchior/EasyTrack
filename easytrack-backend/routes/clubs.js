
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// GET - LISTAR CLUBES
router.get("/", async (req, res) => {
    try {
        const [clubes] = await db.execute(
            "SELECT * FROM clube ORDER BY id"
        );

        res.json({
            total: clubes.length,
            clubes
        });

    } catch (error) {
        console.error("Erro ao consultar clubes:", error.message);
        res.status(500).json({ erro: "Erro ao consultar clubes." });
    }
});

// GET - CONSULTAR UM CLUBE
router.get("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: "ID inválido." });
        }

        const [clubes] = await db.execute(
            "SELECT * FROM clube WHERE id = ?",
            [id]
        );

        if (clubes.length === 0) {
            return res.status(404).json({ erro: "Clube não encontrado." });
        }

        res.json(clubes[0]);

    } catch (error) {
        console.error("Erro ao consultar clube:", error.message);
        res.status(500).json({ erro: "Erro ao consultar clube." });
    }
});

// POST - CRIAR CLUBE
router.post("/", async (req, res) => {
    try {
        const { nome, logo_url, pais, cidade } = req.body;

        if (typeof nome !== "string" || !nome.trim()) {
            return res.status(400).json({
                erro: "O nome do clube é obrigatório."
            });
        }

        const [resultado] = await db.execute(
            `INSERT INTO clube (nome, logo_url, pais, cidade)
             VALUES (?, ?, ?, ?)`,
            [
                nome.trim(),
                logo_url ?? null,
                pais ?? null,
                cidade ?? null
            ]
        );

        res.status(201).json({
            mensagem: "Clube criado com sucesso!",
            clube_id: resultado.insertId
        });

    } catch (error) {
        console.error("Erro ao criar clube:", error.message);
        res.status(500).json({ erro: "Erro ao criar clube." });
    }
});

// PUT - ATUALIZAR CLUBE
router.put("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: "ID inválido." });
        }

        const camposPermitidos = ["nome", "logo_url", "pais", "cidade"];
        const atualizacoes = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                atualizacoes.push([campo, req.body[campo]]);
            }
        }

        if (atualizacoes.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        const [existente] = await db.execute(
            "SELECT id FROM clube WHERE id = ?",
            [id]
        );

        if (existente.length === 0) {
            return res.status(404).json({ erro: "Clube não encontrado." });
        }

        const setSQL = atualizacoes
            .map(([campo]) => `\`${campo}\` = ?`)
            .join(", ");

        await db.execute(
            `UPDATE clube SET ${setSQL} WHERE id = ?`,
            [...atualizacoes.map(([, valor]) => valor), id]
        );

        res.json({ mensagem: "Clube atualizado com sucesso!" });

    } catch (error) {
        console.error("Erro ao atualizar clube:", error.message);
        res.status(500).json({ erro: "Erro ao atualizar clube." });
    }
});

// DELETE - ELIMINAR CLUBE
router.delete("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: "ID inválido." });
        }

        const [resultado] = await db.execute(
            "DELETE FROM clube WHERE id = ?",
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ erro: "Clube não encontrado." });
        }

        res.json({ mensagem: "Clube eliminado com sucesso!" });

    } catch (error) {
        console.error("Erro ao eliminar clube:", error.message);
        res.status(500).json({ erro: "Erro ao eliminar clube." });
    }
});

module.exports = router;
