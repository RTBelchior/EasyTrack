
const express = require("express");
const router = express.Router();
const db = require("../config/database");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

// ==========================================
// FUNÇÃO - Verificar papel no clube
// ==========================================

async function verificarPapelClube(utilizadorId, clubeId, papeis) {
    if (!clubeId) {
        return false;
    }

    const [rows] = await db.query(`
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
// FUNÇÃO - Obter consola
// ==========================================

async function obterConsola(id) {
    const [rows] = await db.query(`
        SELECT *
        FROM consola
        WHERE id = ?
    `, [id]);

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// GET - Listar consolas autorizadas
// ==========================================

router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                c.*,
                cl.nome AS clube_nome
            FROM consola c
            INNER JOIN clube cl
                ON c.clube_id = cl.id
            INNER JOIN membro_clube mc
                ON mc.clube_id = c.clube_id
            WHERE mc.utilizador_id = ?
              AND mc.ativo = TRUE
              AND mc.papel IN ('admin', 'treinador', 'staff_medico')
            ORDER BY c.id DESC
        `, [req.user.id]);

        return res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar consolas:", error);

        return res.status(500).json({
            erro: "Erro ao consultar consolas."
        });
    }
});

// ==========================================
// GET - Consultar consola por ID
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const consola = await obterConsola(req.params.id);

        if (!consola) {
            return res.status(404).json({
                erro: "Consola não encontrada."
            });
        }

        const podeConsultar = await verificarPapelClube(
            req.user.id,
            consola.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        if (!podeConsultar) {
            return res.status(403).json({
                erro: "Não tens permissão para consultar esta consola."
            });
        }

        const [rows] = await db.query(`
            SELECT
                c.*,
                cl.nome AS clube_nome
            FROM consola c
            INNER JOIN clube cl
                ON c.clube_id = cl.id
            WHERE c.id = ?
        `, [req.params.id]);

        return res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar consola:", error);

        return res.status(500).json({
            erro: "Erro ao consultar consola."
        });
    }
});

// ==========================================
// POST - Registar consola
// Apenas administradores
// ==========================================


router.post("/", async (req, res) => {
    try {
        const { clube_id, numero_serie, nome } = req.body;

        if (
            !clube_id ||
            !numero_serie ||
            typeof numero_serie !== "string" ||
            !numero_serie.trim()
        ) {
            return res.status(400).json({
                erro: "Os campos clube_id e numero_serie são obrigatórios."
            });
        }

        const podeGerir = await verificarPapelClube(
            req.user.id,
            clube_id,
            ["admin"]
        );

        if (!podeGerir) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode registar consolas."
            });
        }

        // Gerar token secreto exclusivo para esta consola
        const token = crypto.randomBytes(32).toString("hex");

        // Guardar apenas o hash do token
        const tokenHash = await bcrypt.hash(token, 12);

        const [result] = await db.query(`
            INSERT INTO consola (
                clube_id,
                numero_serie,
                nome,
                token_hash
            )
            VALUES (?, ?, ?, ?)
        `, [
            clube_id,
            numero_serie.trim(),
            nome || null,
            tokenHash
        ]);

        return res.status(201).json({
            mensagem: "Consola registada com sucesso.",
            id: result.insertId,

            // Mostrar apenas nesta resposta
            token: token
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

        return res.status(500).json({
            erro: "Erro ao registar consola."
        });
    }
});


// ==========================================
// PUT - Atualizar consola
// Apenas administradores
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const consola = await obterConsola(req.params.id);

        if (!consola) {
            return res.status(404).json({
                erro: "Consola não encontrada."
            });
        }

        const podeGerirAtual = await verificarPapelClube(
            req.user.id,
            consola.clube_id,
            ["admin"]
        );

        if (!podeGerirAtual) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode atualizar esta consola."
            });
        }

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

                if (
                    campo === "numero_serie" &&
                    (
                        typeof req.body[campo] !== "string" ||
                        !req.body[campo].trim()
                    )
                ) {
                    return res.status(400).json({
                        erro: "O número de série é inválido."
                    });
                }

                campos.push(`${campo} = ?`);

                valores.push(
                    campo === "numero_serie"
                        ? req.body[campo].trim()
                        : req.body[campo]
                );
            }
        }

        if (campos.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        // Se mudar a consola de clube, confirmar
        // que o administrador também pertence ao clube de destino.
        if (req.body.clube_id !== undefined) {
            const podeGerirDestino = await verificarPapelClube(
                req.user.id,
                req.body.clube_id,
                ["admin"]
            );

            if (!podeGerirDestino) {
                return res.status(403).json({
                    erro: "Não tens permissão para transferir a consola para esse clube."
                });
            }
        }

        valores.push(req.params.id);

        const [result] = await db.query(
            `UPDATE consola
             SET ${campos.join(", ")}
             WHERE id = ?`,
            valores
        );

        return res.json({
            mensagem: "Consola atualizada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar consola:", error);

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

        return res.status(500).json({
            erro: "Erro ao atualizar consola."
        });
    }
});

// ==========================================
// DELETE - Eliminar consola
// Apenas administradores
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        const consola = await obterConsola(req.params.id);

        if (!consola) {
            return res.status(404).json({
                erro: "Consola não encontrada."
            });
        }

        const podeEliminar = await verificarPapelClube(
            req.user.id,
            consola.clube_id,
            ["admin"]
        );

        if (!podeEliminar) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode eliminar consolas."
            });
        }

        const [result] = await db.query(
            "DELETE FROM consola WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Consola não encontrada."
            });
        }

        return res.json({
            mensagem: "Consola eliminada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao eliminar consola:", error);

        return res.status(500).json({
            erro: "Erro ao eliminar consola."
        });
    }
});

module.exports = router;
