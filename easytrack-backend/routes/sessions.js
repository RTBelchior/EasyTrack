
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// FUNÇÃO AUXILIAR - Verificar acesso à sessão
// ==========================================
async function verificarAcessoSessao(sessaoId, utilizadorId) {
    const [rows] = await db.query(`
        SELECT
            s.id,
            s.tipo,
            s.utilizador_id,
            s.equipa_id,
            e.clube_id
        FROM sessao s
        LEFT JOIN equipa e ON s.equipa_id = e.id
        WHERE s.id = ?
    `, [sessaoId]);

    if (rows.length === 0) {
        return { existe: false };
    }

    const sessao = rows[0];

    // Sessão pessoal: apenas o proprietário pode consultar
    if (sessao.tipo === "pessoal") {
        return {
            existe: true,
            permitido: Number(sessao.utilizador_id) === Number(utilizadorId),
            sessao
        };
    }

    // Verificar se pertence à sessão
    const [participantes] = await db.query(`
        SELECT id
        FROM sessao_participante
        WHERE sessao_id = ?
          AND utilizador_id = ?
    `, [sessaoId, utilizadorId]);

    // Verificar função do utilizador no clube
    const [membros] = await db.query(`
        SELECT papel
        FROM membro_clube
        WHERE utilizador_id = ?
          AND clube_id = ?
          AND ativo = TRUE
    `, [utilizadorId, sessao.clube_id]);

    const papeisPermitidos = [
        "admin",
        "treinador",
        "staff_medico"
    ];

    const temPapelPermitido = membros.some(m =>
        papeisPermitidos.includes(m.papel)
    );

    const eParticipante = participantes.length > 0;

    return {
        existe: true,
        permitido: temPapelPermitido || eParticipante,
        sessao,
        papeis: membros.map(m => m.papel)
    };
}

// ==========================================
// GET - Listar sessões acessíveis
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT DISTINCT
                s.*,
                u.nome AS utilizador_nome,
                e.nome AS equipa_nome,
                c.nome AS consola_nome
            FROM sessao s
            LEFT JOIN utilizador u ON s.utilizador_id = u.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            LEFT JOIN consola c ON s.consola_id = c.id
            LEFT JOIN membro_clube mc
                ON mc.clube_id = e.clube_id
                AND mc.utilizador_id = ?
                AND mc.ativo = TRUE
            LEFT JOIN sessao_participante sp
                ON sp.sessao_id = s.id
                AND sp.utilizador_id = ?
            WHERE
                (s.tipo = 'pessoal' AND s.utilizador_id = ?)
                OR
                (s.tipo IN ('treino', 'jogo')
                    AND (mc.id IS NOT NULL OR sp.id IS NOT NULL))
            ORDER BY s.inicio DESC
        `, [
            req.user.id,
            req.user.id,
            req.user.id
        ]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar sessões:", error);
        res.status(500).json({
            erro: "Erro ao consultar sessões."
        });
    }
});

// ==========================================
// GET - Consultar sessão por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const acesso = await verificarAcessoSessao(id, req.user.id);

        if (!acesso.existe) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        if (!acesso.permitido) {
            return res.status(403).json({
                erro: "Não tens autorização para consultar esta sessão."
            });
        }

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

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar sessão:", error);
        res.status(500).json({
            erro: "Erro ao consultar sessão."
        });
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

        // Sessão pessoal: só pode ser criada pelo próprio utilizador
        if (tipo === "pessoal") {
            if (
                !utilizador_id ||
                equipa_id ||
                Number(utilizador_id) !== Number(req.user.id)
            ) {
                return res.status(403).json({
                    erro: "Só podes criar sessões pessoais para ti próprio."
                });
            }
        }

        // Sessão de treino ou jogo
        if (tipo !== "pessoal") {
            if (!equipa_id || utilizador_id) {
                return res.status(400).json({
                    erro: "Uma sessão de treino ou jogo exige equipa_id e não pode ter utilizador_id."
                });
            }

            const [equipas] = await db.query(`
                SELECT clube_id
                FROM equipa
                WHERE id = ?
            `, [equipa_id]);

            if (equipas.length === 0) {
                return res.status(404).json({
                    erro: "Equipa não encontrada."
                });
            }

            const [membros] = await db.query(`
                SELECT papel
                FROM membro_clube
                WHERE utilizador_id = ?
                  AND clube_id = ?
                  AND ativo = TRUE
            `, [req.user.id, equipas[0].clube_id]);

            // Verificar se a consola pertence ao clube da equipa
            if (consola_id) {
                const [consolas] = await db.query(`
                     SELECT id
                    FROM consola
                    WHERE id = ?
                    AND clube_id = ?
            `, [consola_id, equipas[0].clube_id]);

                if (consolas.length === 0) {
                    return res.status(400).json({
                        erro: "A consola selecionada não pertence ao clube desta equipa."
                    });
                }
            }

            const autorizado = membros.some(m =>
                ["admin", "treinador"].includes(m.papel)
            );

            if (!autorizado) {
                return res.status(403).json({
                    erro: "Apenas administradores e treinadores podem criar sessões para esta equipa."
                });
            }
        }

        const [result] = await db.query(`
            INSERT INTO sessao
                (tipo, utilizador_id, equipa_id, consola_id, inicio, notas)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            tipo,
            tipo === "pessoal" ? req.user.id : null,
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

        res.status(500).json({
            erro: "Erro ao criar sessão."
        });
    }
});

// ==========================================
// PUT - Atualizar sessão
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const acesso = await verificarAcessoSessao(id, req.user.id);

        if (!acesso.existe) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        // Sessões pessoais só podem ser alteradas pelo proprietário
        if (acesso.sessao.tipo === "pessoal") {
            if (Number(acesso.sessao.utilizador_id) !== Number(req.user.id)) {
                return res.status(403).json({
                    erro: "Não podes alterar esta sessão pessoal."
                });
            }
        } else {
            const autorizado = acesso.papeis.some(p =>
                ["admin", "treinador"].includes(p)
            );

            if (!autorizado) {
                return res.status(403).json({
                    erro: "Apenas administradores e treinadores podem alterar sessões de equipa."
                });
            }
        }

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

        await db.query(
            `UPDATE sessao SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        res.json({
            mensagem: "Sessão atualizada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar sessão:", error);
        res.status(500).json({
            erro: "Erro ao atualizar sessão."
        });
    }
});

// ==========================================
// DELETE - Eliminar sessão
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const acesso = await verificarAcessoSessao(id, req.user.id);

        if (!acesso.existe) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        if (acesso.sessao.tipo === "pessoal") {
            if (Number(acesso.sessao.utilizador_id) !== Number(req.user.id)) {
                return res.status(403).json({
                    erro: "Não podes eliminar esta sessão pessoal."
                });
            }
        } else {
            const eAdmin = acesso.papeis.includes("admin");

            if (!eAdmin) {
                return res.status(403).json({
                    erro: "Apenas administradores podem eliminar sessões de equipa."
                });
            }
        }

        await db.query(
            "DELETE FROM sessao WHERE id = ?",
            [id]
        );

        res.json({
            mensagem: "Sessão eliminada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao eliminar sessão:", error);
        res.status(500).json({
            erro: "Erro ao eliminar sessão."
        });
    }
});

module.exports = router;
