
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const db = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

// Verificar papel do utilizador num clube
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

// Verificar se dois utilizadores pertencem
// ao mesmo clube com determinado papel
async function verificarAcessoUtilizador(
    utilizadorId,
    utilizadorAlvoId,
    papeis
) {
    const [rows] = await db.execute(`
        SELECT mc1.id
        FROM membro_clube mc1
        INNER JOIN membro_clube mc2
            ON mc1.clube_id = mc2.clube_id
        WHERE mc1.utilizador_id = ?
          AND mc2.utilizador_id = ?
          AND mc1.ativo = TRUE
          AND mc2.ativo = TRUE
          AND mc1.papel IN (?)
        LIMIT 1
    `, [utilizadorId, utilizadorAlvoId, papeis]);

    return rows.length > 0;
}

// ==========================================
// GET - CONSULTAR TODOS OS UTILIZADORES
// Apenas utilizadores autorizados
// ==========================================

router.get("/", authMiddleware, async (req, res) => {
    try {
        const utilizadorId = req.user.id;

        const [utilizadores] = await db.execute(`
            SELECT DISTINCT
                u.id,
                u.nome,
                u.email,
                u.data_nascimento,
                u.sexo,
                u.altura_cm,
                u.peso_kg,
                u.fc_max,
                u.criado_em
            FROM utilizador u
            INNER JOIN membro_clube mc
                ON mc.utilizador_id = u.id
            WHERE mc.clube_id IN (
                SELECT clube_id
                FROM membro_clube
                WHERE utilizador_id = ?
                  AND ativo = TRUE
                  AND papel IN (
                      'admin',
                      'treinador',
                      'staff_medico'
                  )
            )
            AND mc.ativo = TRUE
            ORDER BY u.id
        `, [utilizadorId]);

        res.json({
            total: utilizadores.length,
            utilizadores
        });

    } catch (error) {
        console.error("Erro ao consultar utilizadores:", error);

        res.status(500).json({
            erro: "Erro ao consultar utilizadores."
        });
    }
});

// ==========================================
// GET - CONSULTAR UM UTILIZADOR
// ==========================================

router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        // O utilizador pode consultar o próprio perfil
        if (id !== Number(utilizadorId)) {
            const autorizado = await verificarAcessoUtilizador(
                utilizadorId,
                id,
                ["admin", "treinador", "staff_medico"]
            );

            if (!autorizado) {
                return res.status(403).json({
                    erro: "Não tem permissão para consultar este utilizador."
                });
            }
        }

        const [resultados] = await db.execute(`
            SELECT
                id,
                nome,
                email,
                data_nascimento,
                sexo,
                altura_cm,
                peso_kg,
                fc_max,
                criado_em
            FROM utilizador
            WHERE id = ?
        `, [id]);

        if (resultados.length === 0) {
            return res.status(404).json({
                erro: "Utilizador não encontrado."
            });
        }

        res.json(resultados[0]);

    } catch (error) {
        console.error("Erro ao consultar utilizador:", error);

        res.status(500).json({
            erro: "Erro ao consultar utilizador."
        });
    }
});

// ==========================================
// POST - REGISTAR UTILIZADOR
// Público - Não necessita de autenticação
// ==========================================

router.post("/", async (req, res) => {
    try {
        const {
            nome,
            email,
            password,
            data_nascimento,
            sexo,
            altura_cm,
            peso_kg,
            fc_max
        } = req.body || {};

        if (
            typeof nome !== "string" ||
            !nome.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            password.length < 8
        ) {
            return res.status(400).json({
                erro: "Nome, email e palavra-passe (mínimo 8 caracteres) são obrigatórios."
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)) {
            return res.status(400).json({
                erro: "Email inválido."
            });
        }

        if (
            sexo !== undefined &&
            sexo !== null &&
            !["M", "F", "outro"].includes(sexo)
        ) {
            return res.status(400).json({
                erro: "Sexo inválido."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const [resultado] = await db.execute(`
            INSERT INTO utilizador (
                nome,
                email,
                password_hash,
                data_nascimento,
                sexo,
                altura_cm,
                peso_kg,
                fc_max
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            nome.trim(),
            emailNormalizado,
            passwordHash,
            data_nascimento || null,
            sexo || null,
            altura_cm ?? null,
            peso_kg ?? null,
            fc_max ?? null
        ]);

        res.status(201).json({
            mensagem: "Utilizador registado com sucesso!",
            utilizador_id: resultado.insertId
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe um utilizador com este email."
            });
        }

        console.error("Erro ao registar utilizador:", error);

        res.status(500).json({
            erro: "Erro ao registar utilizador."
        });
    }
});

// ==========================================
// PUT - ATUALIZAR UTILIZADOR
// ==========================================

router.put("/:id", authMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        // Verificar se o utilizador existe
        const [existente] = await db.execute(
            "SELECT id FROM utilizador WHERE id = ?",
            [id]
        );

        if (existente.length === 0) {
            return res.status(404).json({
                erro: "Utilizador não encontrado."
            });
        }

        // Se estiver a alterar outro utilizador,
        // tem de ser administrador de um clube partilhado
        if (id !== Number(utilizadorId)) {
            const autorizado = await verificarAcessoUtilizador(
                utilizadorId,
                id,
                ["admin"]
            );

            if (!autorizado) {
                return res.status(403).json({
                    erro: "Não tem permissão para atualizar este utilizador."
                });
            }
        }

        const camposPermitidos = [
            "nome",
            "email",
            "data_nascimento",
            "sexo",
            "altura_cm",
            "peso_kg",
            "fc_max"
        ];

        const atualizacoes = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                let valor = req.body[campo];

                if (campo === "nome") {
                    if (typeof valor !== "string" || !valor.trim()) {
                        return res.status(400).json({
                            erro: "Nome inválido."
                        });
                    }

                    valor = valor.trim();
                }

                if (campo === "email") {
                    if (typeof valor !== "string" || !valor.trim()) {
                        return res.status(400).json({
                            erro: "Email inválido."
                        });
                    }

                    valor = valor.trim().toLowerCase();
                }

                if (
                    campo === "sexo" &&
                    valor !== null &&
                    !["M", "F", "outro"].includes(valor)
                ) {
                    return res.status(400).json({
                        erro: "Sexo inválido."
                    });
                }

                atualizacoes.push([campo, valor]);
            }
        }

        // Atualizar palavra-passe, se enviada
        if (req.body.password !== undefined) {
            if (
                typeof req.body.password !== "string" ||
                req.body.password.length < 8
            ) {
                return res.status(400).json({
                    erro: "A nova palavra-passe deve ter pelo menos 8 caracteres."
                });
            }

            const hash = await bcrypt.hash(req.body.password, 12);

            atualizacoes.push(["password_hash", hash]);
        }

        if (atualizacoes.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        const setSQL = atualizacoes
            .map(([campo]) => `\`${campo}\` = ?`)
            .join(", ");

        const valores = atualizacoes.map(([, valor]) => valor);

        await db.execute(
            `UPDATE utilizador SET ${setSQL} WHERE id = ?`,
            [...valores, id]
        );

        res.json({
            mensagem: "Utilizador atualizado com sucesso!"
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Este email já está a ser utilizado."
            });
        }

        console.error("Erro ao atualizar utilizador:", error);

        res.status(500).json({
            erro: "Erro ao atualizar utilizador."
        });
    }
});

// ==========================================
// DELETE - ELIMINAR UTILIZADOR
// Apenas administrador
// ==========================================

router.delete("/:id", authMiddleware, async (req, res) => {
    try {
        const id = Number(req.params.id);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        // Não permitir eliminar a própria conta por esta rota
        if (id === Number(utilizadorId)) {
            return res.status(403).json({
                erro: "Não pode eliminar a sua própria conta através desta rota."
            });
        }

        const autorizado = await verificarAcessoUtilizador(
            utilizadorId,
            id,
            ["admin"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Apenas administradores podem eliminar utilizadores do seu clube."
            });
        }

        const [resultado] = await db.execute(
            "DELETE FROM utilizador WHERE id = ?",
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                erro: "Utilizador não encontrado."
            });
        }

        res.json({
            mensagem: "Utilizador eliminado com sucesso!"
        });

    } catch (error) {
        console.error("Erro ao eliminar utilizador:", error);

        res.status(500).json({
            erro: "Erro ao eliminar utilizador."
        });
    }
});

module.exports = router;
