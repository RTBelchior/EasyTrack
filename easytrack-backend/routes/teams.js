
const express = require("express");
const router = express.Router();
const db = require("../config/database");

const {
    authorizeTeamRoles,
    authorizeClubRoles
} = require("../middleware/roleMiddleware");

// ==========================================
// GET - Listar equipas
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT DISTINCT
                e.*,
                c.nome AS clube_nome
            FROM equipa e
            INNER JOIN clube c ON e.clube_id = c.id
            INNER JOIN membro_clube mc ON mc.clube_id = e.clube_id
            WHERE mc.utilizador_id = ?
              AND mc.ativo = TRUE
            ORDER BY e.id DESC
        `, [req.user.id]);

        res.json(rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao consultar equipas."
        });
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
            INNER JOIN membro_clube mc ON mc.clube_id = e.clube_id
            WHERE e.id = ?
              AND mc.utilizador_id = ?
              AND mc.ativo = TRUE
        `, [id, req.user.id]);

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Equipa não encontrada ou sem acesso."
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao consultar equipa."
        });
    }
});

// ==========================================
// POST - Criar equipa
// Admin e treinador
// ==========================================
router.post(
    "/",
    authorizeClubRoles("admin", "treinador"),
    async (req, res) => {
        try {
            const { clube_id, nome, escalao, modalidade } = req.body;

            if (!clube_id || !nome) {
                return res.status(400).json({
                    erro: "clube_id e nome são obrigatórios."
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
            console.error(error);
            res.status(500).json({
                erro: "Erro ao criar equipa."
            });
        }
    }
);

// ==========================================
// PUT - Atualizar equipa
// Admin e treinador
// ==========================================
router.put("/:id", authorizeTeamRoles("admin", "treinador"), async (req, res) => {
        try {
            const { id } = req.params;

            const camposPermitidos = [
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
                    erro: "Equipa não encontrada ou sem alterações."
                });
            }

            res.json({
                mensagem: "Equipa atualizada com sucesso."
            });

        } catch (error) {
            console.error(error);
            res.status(500).json({
                erro: "Erro ao atualizar equipa."
            });
        }
    }
);

// ==========================================
// DELETE - Eliminar equipa
// Apenas admin
// ==========================================
router.delete("/:id", authorizeTeamRoles("admin"), async (req, res) => {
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

            res.json({
                mensagem: "Equipa eliminada com sucesso."
            });

        } catch (error) {
            console.error(error);
            res.status(500).json({
                erro: "Erro ao eliminar equipa."
            });
        }
    }
);

module.exports = router;
