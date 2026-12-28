
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// Verificar papel do utilizador no clube
// ==========================================
async function verificarPapelClube(utilizadorId, clubeId, papeis) {
    const [rows] = await db.query(`
        SELECT papel
        FROM membro_clube
        WHERE utilizador_id = ?
          AND clube_id = ?
          AND ativo = TRUE
          AND papel IN (?)
    `, [utilizadorId, clubeId, papeis]);

    return rows.length > 0;
}

// ==========================================
// Obter jogo, sessão e clube associado
// ==========================================
async function obterJogo(jogoId) {
    const [rows] = await db.query(`
        SELECT
            j.*,
            s.tipo,
            s.equipa_id,
            s.utilizador_id AS dono_sessao,
            e.clube_id
        FROM jogo j
        INNER JOIN sessao s ON j.sessao_id = s.id
        LEFT JOIN equipa e ON s.equipa_id = e.id
        WHERE j.id = ?
    `, [jogoId]);

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// GET - Listar jogos
// ==========================================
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
            WHERE
                (
                    EXISTS (
                        SELECT 1
                        FROM membro_clube mc
                        WHERE mc.utilizador_id = ?
                          AND mc.clube_id = e.clube_id
                          AND mc.ativo = TRUE
                          AND mc.papel IN (
                              'admin',
                              'treinador',
                              'staff_medico'
                          )
                    )
                    OR EXISTS (
                        SELECT 1
                        FROM sessao_participante sp
                        WHERE sp.sessao_id = s.id
                          AND sp.utilizador_id = ?
                    )
                )
            ORDER BY s.inicio DESC
        `, [req.user.id, req.user.id]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar jogos:", error);
        res.status(500).json({
            erro: "Erro ao consultar jogos."
        });
    }
});

// ==========================================
// GET - Consultar jogo por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const jogo = await obterJogo(req.params.id);

        if (!jogo) {
            return res.status(404).json({
                erro: "Jogo não encontrado."
            });
        }

        const temAcesso = await verificarPapelClube(
            req.user.id,
            jogo.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        const [participantes] = await db.query(`
            SELECT id
            FROM sessao_participante
            WHERE sessao_id = ?
              AND utilizador_id = ?
        `, [jogo.sessao_id, req.user.id]);

        if (!temAcesso && participantes.length === 0) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar este jogo."
            });
        }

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

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar jogo:", error);
        res.status(500).json({
            erro: "Erro ao consultar jogo."
        });
    }
});

// ==========================================
// POST - Criar jogo
// Apenas admin e treinador
// ==========================================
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

        const [sessoes] = await db.query(`
            SELECT
                s.id,
                s.tipo,
                s.equipa_id,
                e.clube_id
            FROM sessao s
            LEFT JOIN equipa e ON s.equipa_id = e.id
            WHERE s.id = ?
        `, [sessao_id]);

        if (sessoes.length === 0) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        const sessao = sessoes[0];

        if (sessao.tipo !== "jogo") {
            return res.status(400).json({
                erro: "A sessão indicada não é do tipo jogo."
            });
        }

        if (!sessao.equipa_id || !sessao.clube_id) {
            return res.status(400).json({
                erro: "A sessão não está associada a uma equipa válida."
            });
        }

        const autorizado = await verificarPapelClube(
            req.user.id,
            sessao.clube_id,
            ["admin", "treinador"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para criar jogos neste clube."
            });
        }

        const [result] = await db.query(`
            INSERT INTO jogo (
                sessao_id,
                adversario,
                competicao,
                local,
                em_casa,
                golos_marcados,
                golos_sofridos
            )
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

        res.status(500).json({
            erro: "Erro ao criar jogo."
        });
    }
});

// ==========================================
// PUT - Atualizar jogo
// Apenas admin e treinador
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const jogo = await obterJogo(req.params.id);

        if (!jogo) {
            return res.status(404).json({
                erro: "Jogo não encontrado."
            });
        }

        const autorizado = await verificarPapelClube(
            req.user.id,
            jogo.clube_id,
            ["admin", "treinador"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para atualizar este jogo."
            });
        }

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

        await db.query(
            `UPDATE jogo SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        res.json({
            mensagem: "Jogo atualizado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar jogo:", error);
        res.status(500).json({
            erro: "Erro ao atualizar jogo."
        });
    }
});

// ==========================================
// DELETE - Eliminar jogo
// Apenas admin
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const jogo = await obterJogo(req.params.id);

        if (!jogo) {
            return res.status(404).json({
                erro: "Jogo não encontrado."
            });
        }

        const autorizado = await verificarPapelClube(
            req.user.id,
            jogo.clube_id,
            ["admin"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para eliminar este jogo."
            });
        }

        await db.query(
            "DELETE FROM jogo WHERE id = ?",
            [req.params.id]
        );

        res.json({
            mensagem: "Jogo eliminado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao eliminar jogo:", error);
        res.status(500).json({
            erro: "Erro ao eliminar jogo."
        });
    }
});

module.exports = router;
