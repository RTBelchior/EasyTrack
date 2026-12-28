
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// FUNÇÃO AUXILIAR - Verificar papel no clube
// ==========================================

async function verificarPapelClube(utilizadorId, clubeId, papeis) {
    const [rows] = await db.execute(`
        SELECT id
        FROM membro_clube
        WHERE utilizador_id = ?
          AND clube_id = ?
          AND ativo = TRUE
          AND papel IN (?)
        LIMIT 1
    `, [utilizadorId, clubeId, papeis]);

    return rows.length > 0;
}

// ==========================================
// GET - LISTAR CLUBES DO UTILIZADOR
// ==========================================

router.get("/", async (req, res) => {
    try {
        const utilizadorId = req.user.id;

        const [clubes] = await db.execute(`
            SELECT
                c.*,
                mc.papel
            FROM clube c
            INNER JOIN membro_clube mc
                ON mc.clube_id = c.id
            WHERE mc.utilizador_id = ?
              AND mc.ativo = TRUE
            ORDER BY c.id
        `, [utilizadorId]);

        res.json({
            total: clubes.length,
            clubes
        });

    } catch (error) {
        console.error("Erro ao consultar clubes:", error);

        res.status(500).json({
            erro: "Erro ao consultar clubes."
        });
    }
});

// ==========================================
// GET - CONSULTAR UM CLUBE
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        const [clubes] = await db.execute(`
            SELECT c.*, mc.papel
            FROM clube c
            INNER JOIN membro_clube mc
                ON mc.clube_id = c.id
            WHERE c.id = ?
              AND mc.utilizador_id = ?
              AND mc.ativo = TRUE
            LIMIT 1
        `, [id, utilizadorId]);

        if (clubes.length === 0) {
            return res.status(404).json({
                erro: "Clube não encontrado ou sem acesso."
            });
        }

        res.json(clubes[0]);

    } catch (error) {
        console.error("Erro ao consultar clube:", error);

        res.status(500).json({
            erro: "Erro ao consultar clube."
        });
    }
});

// ==========================================
// POST - CRIAR CLUBE
// O criador fica automaticamente como admin
// ==========================================

router.post("/", async (req, res) => {
    let connection;

    try {
        const utilizadorId = req.user.id;
        const { nome, logo_url, pais, cidade } = req.body;

        if (typeof nome !== "string" || !nome.trim()) {
            return res.status(400).json({
                erro: "O nome do clube é obrigatório."
            });
        }

        const camposOpcionais = [logo_url, pais, cidade];

        if (camposOpcionais.some(
            campo => campo !== undefined &&
                campo !== null &&
                typeof campo !== "string"
        )) {
            return res.status(400).json({
                erro: "Os campos logo_url, pais e cidade devem ser texto ou null."
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();

        const [resultado] = await connection.execute(`
            INSERT INTO clube (nome, logo_url, pais, cidade)
            VALUES (?, ?, ?, ?)
        `, [
            nome.trim(),
            logo_url ?? null,
            pais ?? null,
            cidade ?? null
        ]);

        const clubeId = resultado.insertId;

        // Associar automaticamente o criador como administrador
        await connection.execute(`
            INSERT INTO membro_clube (
                utilizador_id,
                clube_id,
                papel,
                ativo
            )
            VALUES (?, ?, 'admin', TRUE)
        `, [utilizadorId, clubeId]);

        await connection.commit();

        res.status(201).json({
            mensagem: "Clube criado com sucesso!",
            clube_id: clubeId,
            papel: "admin"
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error("Erro ao criar clube:", error);

        res.status(500).json({
            erro: "Erro ao criar clube."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// ==========================================
// PUT - ATUALIZAR CLUBE
// Apenas administradores
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        const autorizado = await verificarPapelClube(
            utilizadorId,
            id,
            ["admin"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Apenas administradores podem atualizar o clube."
            });
        }

        const camposPermitidos = [
            "nome",
            "logo_url",
            "pais",
            "cidade"
        ];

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

        for (const [campo, valor] of atualizacoes) {
            if (campo === "nome") {
                if (typeof valor !== "string" || !valor.trim()) {
                    return res.status(400).json({
                        erro: "O nome do clube deve ser um texto válido."
                    });
                }
            } else if (
                valor !== null &&
                typeof valor !== "string"
            ) {
                return res.status(400).json({
                    erro: `O campo ${campo} deve ser texto ou null.`
                });
            }
        }

        const setSQL = atualizacoes
            .map(([campo]) => `\`${campo}\` = ?`)
            .join(", ");

        await db.execute(
            `UPDATE clube SET ${setSQL} WHERE id = ?`,
            [
                ...atualizacoes.map(([campo, valor]) =>
                    campo === "nome" ? valor.trim() : valor
                ),
                id
            ]
        );

        res.json({
            mensagem: "Clube atualizado com sucesso!"
        });

    } catch (error) {
        console.error("Erro ao atualizar clube:", error);

        res.status(500).json({
            erro: "Erro ao atualizar clube."
        });
    }
});

// ==========================================
// DELETE - ELIMINAR CLUBE
// Apenas administradores
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        const autorizado = await verificarPapelClube(
            utilizadorId,
            id,
            ["admin"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Apenas administradores podem eliminar o clube."
            });
        }

        const [resultado] = await db.execute(
            "DELETE FROM clube WHERE id = ?",
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                erro: "Clube não encontrado."
            });
        }

        res.json({
            mensagem: "Clube eliminado com sucesso!"
        });

    } catch (error) {
        console.error("Erro ao eliminar clube:", error);

        res.status(500).json({
            erro: "Erro ao eliminar clube."
        });
    }
});

module.exports = router;
