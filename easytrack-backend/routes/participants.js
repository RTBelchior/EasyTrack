
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Listar todos os participantes
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                sp.*,
                u.nome AS utilizador_nome,
                s.tipo AS sessao_tipo,
                d.numero_serie AS dispositivo_serie
            FROM sessao_participante sp
            INNER JOIN utilizador u ON sp.utilizador_id = u.id
            INNER JOIN sessao s ON sp.sessao_id = s.id
            LEFT JOIN dispositivo d ON sp.dispositivo_id = d.id
            ORDER BY sp.id DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar participantes:", error);
        res.status(500).json({
            erro: "Erro ao consultar participantes."
        });
    }
});

// ==========================================
// GET - Consultar participante por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await db.query(`
            SELECT
                sp.*,
                u.nome AS utilizador_nome,
                s.tipo AS sessao_tipo,
                d.numero_serie AS dispositivo_serie
            FROM sessao_participante sp
            INNER JOIN utilizador u ON sp.utilizador_id = u.id
            INNER JOIN sessao s ON sp.sessao_id = s.id
            LEFT JOIN dispositivo d ON sp.dispositivo_id = d.id
            WHERE sp.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Participante não encontrado."
            });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar participante:", error);
        res.status(500).json({
            erro: "Erro ao consultar participante."
        });
    }
});

// ==========================================
// GET - Listar participantes de uma sessão
// ==========================================
router.get("/session/:sessionId", async (req, res) => {
    try {
        const { sessionId } = req.params;

        const [rows] = await db.query(`
            SELECT
                sp.*,
                u.nome AS utilizador_nome,
                d.numero_serie AS dispositivo_serie
            FROM sessao_participante sp
            INNER JOIN utilizador u ON sp.utilizador_id = u.id
            LEFT JOIN dispositivo d ON sp.dispositivo_id = d.id
            WHERE sp.sessao_id = ?
            ORDER BY u.nome ASC
        `, [sessionId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar participantes da sessão:", error);
        res.status(500).json({
            erro: "Erro ao consultar participantes da sessão."
        });
    }
});

// ==========================================
// POST - Adicionar participante
// ==========================================
router.post("/", async (req, res) => {
    try {
        const {
            sessao_id,
            utilizador_id,
            dispositivo_id,
            titular,
            minuto_entrada,
            minuto_saida
        } = req.body;

        if (!sessao_id || !utilizador_id) {
            return res.status(400).json({
                erro: "Os campos sessao_id e utilizador_id são obrigatórios."
            });
        }

        const [result] = await db.query(`
            INSERT INTO sessao_participante
                (sessao_id, utilizador_id, dispositivo_id,
                 titular, minuto_entrada, minuto_saida)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            sessao_id,
            utilizador_id,
            dispositivo_id || null,
            titular !== undefined ? titular : true,
            minuto_entrada ?? null,
            minuto_saida ?? null
        ]);

        res.status(201).json({
            mensagem: "Participante adicionado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao adicionar participante:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "A sessão, o utilizador ou o dispositivo indicado não existe."
            });
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Este utilizador já está associado a esta sessão."
            });
        }

        res.status(500).json({
            erro: "Erro ao adicionar participante."
        });
    }
});

// ==========================================
// PUT - Atualizar participante
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const camposPermitidos = [
            "dispositivo_id",
            "titular",
            "minuto_entrada",
            "minuto_saida"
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
            `UPDATE sessao_participante
             SET ${campos.join(", ")}
             WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM sessao_participante WHERE id = ?",
                [id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Participante não encontrado."
                });
            }
        }

        res.json({
            mensagem: "Participante atualizado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar participante:", error);
        res.status(500).json({
            erro: "Erro ao atualizar participante."
        });
    }
});

// ==========================================
// DELETE - Remover participante
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query(
            "DELETE FROM sessao_participante WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Participante não encontrado."
            });
        }

        res.json({
            mensagem: "Participante removido com sucesso."
        });

    } catch (error) {
        console.error("Erro ao remover participante:", error);
        res.status(500).json({
            erro: "Erro ao remover participante."
        });
    }
});

module.exports = router;
