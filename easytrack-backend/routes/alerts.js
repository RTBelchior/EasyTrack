
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// Verificar papel do utilizador no clube
// ==========================================
async function verificarPapelClube(utilizadorId, clubeId, papeis) {
    if (!clubeId) return false;

    const [rows] = await db.query(`
        SELECT id
        FROM membro_clube
        WHERE utilizador_id = ?
          AND clube_id = ?
          AND ativo = TRUE
          AND papel IN (?)
    `, [utilizadorId, clubeId, papeis]);

    return rows.length > 0;
}

// ==========================================
// Obter sessão e respetivo clube
// ==========================================
async function obterSessao(sessaoId) {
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

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// Verificar acesso a uma sessão
// ==========================================
async function podeConsultarSessao(utilizadorId, sessao) {
    if (!sessao) return false;

    // Sessão pessoal: apenas o proprietário.
    if (sessao.tipo === "pessoal") {
        return Number(sessao.utilizador_id) === Number(utilizadorId);
    }

    // Sessão de equipa: membros autorizados do clube.
    const autorizado = await verificarPapelClube(
        utilizadorId,
        sessao.clube_id,
        ["admin", "treinador", "staff_medico"]
    );

    if (autorizado) return true;

    // Jogadores participantes podem consultar os seus alertas.
    const [rows] = await db.query(`
        SELECT id
        FROM sessao_participante
        WHERE sessao_id = ?
          AND utilizador_id = ?
    `, [sessao.id, utilizadorId]);

    return rows.length > 0;
}

// ==========================================
// Obter alerta
// ==========================================
async function obterAlerta(alertaId) {
    const [rows] = await db.query(`
        SELECT
            a.*,
            s.tipo AS sessao_tipo,
            s.utilizador_id AS dono_sessao,
            s.equipa_id,
            e.clube_id
        FROM alerta a
        INNER JOIN sessao s ON a.sessao_id = s.id
        LEFT JOIN equipa e ON s.equipa_id = e.id
        WHERE a.id = ?
    `, [alertaId]);

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// Verificar acesso a um alerta
// ==========================================
async function podeConsultarAlerta(utilizadorId, alerta) {
    if (!alerta) return false;

    // O próprio jogador pode consultar o seu alerta.
    if (Number(alerta.utilizador_id) === Number(utilizadorId)) {
        return true;
    }

    // Apenas admin, treinador e staff médico
    // podem consultar alertas de outros utilizadores.
    return verificarPapelClube(
        utilizadorId,
        alerta.clube_id,
        ["admin", "treinador", "staff_medico"]
    );
}

// ==========================================
// GET - Listar alertas acessíveis
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u
                ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            INNER JOIN sessao s
                ON a.sessao_id = s.id
            LEFT JOIN equipa e
                ON s.equipa_id = e.id
            WHERE
                a.utilizador_id = ?
                OR EXISTS (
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
            ORDER BY a.timestamp DESC
        `, [req.user.id, req.user.id]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas:", error);
        res.status(500).json({
            erro: "Erro ao consultar alertas."
        });
    }
});

// ==========================================
// GET - Consultar alertas não lidos
// ==========================================
router.get("/unread", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u
                ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            INNER JOIN sessao s
                ON a.sessao_id = s.id
            LEFT JOIN equipa e
                ON s.equipa_id = e.id
            WHERE a.lido = FALSE
              AND (
                    a.utilizador_id = ?
                    OR EXISTS (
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
              )
            ORDER BY a.timestamp DESC
        `, [req.user.id, req.user.id]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas não lidos:", error);
        res.status(500).json({
            erro: "Erro ao consultar alertas não lidos."
        });
    }
});

// ==========================================
// GET - Alertas de um utilizador
// ==========================================

router.get("/user/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);
        const utilizadorId = req.user.id;

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                erro: "ID de utilizador inválido."
            });
        }

        // O utilizador pode consultar os seus próprios alertas.
        if (Number(utilizadorId) === userId) {
            const [rows] = await db.query(`
                SELECT
                    a.*,
                    ac.metrica,
                    ac.operador,
                    ac.valor_limite
                FROM alerta a
                INNER JOIN alerta_configuracao ac
                    ON a.configuracao_id = ac.id
                WHERE a.utilizador_id = ?
                ORDER BY a.timestamp DESC
            `, [userId]);

            return res.json(rows);
        }

        // Consultar apenas alertas de clubes
        // onde o utilizador tem permissões.
        const [rows] = await db.query(`
            SELECT
                a.*,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            INNER JOIN sessao s
                ON a.sessao_id = s.id
            INNER JOIN equipa e
                ON s.equipa_id = e.id
            INNER JOIN membro_clube mc
                ON mc.clube_id = e.clube_id
            WHERE a.utilizador_id = ?
              AND mc.utilizador_id = ?
              AND mc.ativo = TRUE
              AND mc.papel IN (
                  'admin',
                  'treinador',
                  'staff_medico'
              )
            ORDER BY a.timestamp DESC
        `, [userId, utilizadorId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas do utilizador:", error);

        res.status(500).json({
            erro: "Erro ao consultar alertas do utilizador."
        });
    }
});


// ==========================================
// GET - Alertas de uma sessão
// ==========================================
router.get("/session/:sessionId", async (req, res) => {
    try {
        const sessao = await obterSessao(req.params.sessionId);

        if (!sessao) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        const autorizado = await podeConsultarSessao(
            req.user.id,
            sessao
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar os alertas desta sessão."
            });
        }

        const papelPrivilegiado = await verificarPapelClube(
            req.user.id,
            sessao.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        let sql = `
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u
                ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            WHERE a.sessao_id = ?
        `;

        const valores = [req.params.sessionId];

        // Jogadores apenas veem os seus próprios alertas.
        if (!papelPrivilegiado) {
            sql += " AND a.utilizador_id = ?";
            valores.push(req.user.id);
        }

        sql += " ORDER BY a.timestamp DESC";

        const [rows] = await db.query(sql, valores);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar alertas da sessão:", error);
        res.status(500).json({
            erro: "Erro ao consultar alertas da sessão."
        });
    }
});

// ==========================================
// GET - Consultar alerta por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const alerta = await obterAlerta(req.params.id);

        if (!alerta) {
            return res.status(404).json({
                erro: "Alerta não encontrado."
            });
        }

        const autorizado = await podeConsultarAlerta(
            req.user.id,
            alerta
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar este alerta."
            });
        }

        const [rows] = await db.query(`
            SELECT
                a.*,
                u.nome AS utilizador_nome,
                ac.metrica,
                ac.operador,
                ac.valor_limite
            FROM alerta a
            INNER JOIN utilizador u
                ON a.utilizador_id = u.id
            INNER JOIN alerta_configuracao ac
                ON a.configuracao_id = ac.id
            WHERE a.id = ?
        `, [req.params.id]);

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar alerta:", error);
        res.status(500).json({
            erro: "Erro ao consultar alerta."
        });
    }
});

// ==========================================
// POST - Registar alerta manualmente
// Admin, treinador e staff médico
// ==========================================
router.post("/", async (req, res) => {
    try {
        const {
            configuracao_id,
            sessao_id,
            utilizador_id,
            valor_medido,
            timestamp
        } = req.body;

        if (
            !configuracao_id ||
            !sessao_id ||
            !utilizador_id ||
            valor_medido === undefined
        ) {
            return res.status(400).json({
                erro: "Os campos configuracao_id, sessao_id, utilizador_id e valor_medido são obrigatórios."
            });
        }

        if (!Number.isFinite(Number(valor_medido))) {
            return res.status(400).json({
                erro: "O valor_medido tem de ser numérico."
            });
        }

        const [configuracoes] = await db.query(`
            SELECT *
            FROM alerta_configuracao
            WHERE id = ?
        `, [configuracao_id]);

        if (configuracoes.length === 0) {
            return res.status(404).json({
                erro: "Configuração de alerta não encontrada."
            });
        }

        const configuracao = configuracoes[0];

        if (!configuracao.ativo) {
            return res.status(400).json({
                erro: "Não é possível registar alertas com uma configuração inativa."
            });
        }

        const sessao = await obterSessao(sessao_id);

        if (!sessao) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        // A configuração individual tem de pertencer
        // ao utilizador que vai receber o alerta.
        if (
            configuracao.utilizador_id !== null &&
            Number(configuracao.utilizador_id) !== Number(utilizador_id)
        ) {
            return res.status(400).json({
                erro: "A configuração não pertence ao utilizador indicado."
            });
        }

        // A configuração de equipa tem de corresponder
        // à equipa da sessão.
        if (
            configuracao.equipa_id !== null &&
            Number(configuracao.equipa_id) !== Number(sessao.equipa_id)
        ) {
            return res.status(400).json({
                erro: "A configuração não pertence à equipa desta sessão."
            });
        }

        // O utilizador indicado tem de pertencer à sessão.
        let utilizadorNaSessao = false;

        if (sessao.tipo === "pessoal") {
            utilizadorNaSessao =
                Number(sessao.utilizador_id) === Number(utilizador_id);
        } else {
            const [participantes] = await db.query(`
                SELECT id
                FROM sessao_participante
                WHERE sessao_id = ?
                  AND utilizador_id = ?
            `, [sessao_id, utilizador_id]);

            utilizadorNaSessao = participantes.length > 0;
        }

        if (!utilizadorNaSessao) {
            return res.status(400).json({
                erro: "O utilizador indicado não pertence a esta sessão."
            });
        }

        const autorizado = await verificarPapelClube(
            req.user.id,
            sessao.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        // Em sessões pessoais, apenas o próprio utilizador
        // pode registar um alerta.
        const autorizadoPessoal =
            sessao.tipo === "pessoal" &&
            Number(req.user.id) === Number(sessao.utilizador_id);

        if (!autorizado && !autorizadoPessoal) {
            return res.status(403).json({
                erro: "Não tem permissão para registar este alerta."
            });
        }

        const [result] = await db.query(`
            INSERT INTO alerta (
                configuracao_id,
                sessao_id,
                utilizador_id,
                valor_medido,
                timestamp
            )
            VALUES (?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP(3)))
        `, [
            configuracao_id,
            sessao_id,
            utilizador_id,
            Number(valor_medido),
            timestamp || null
        ]);

        res.status(201).json({
            mensagem: "Alerta registado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao registar alerta:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "A configuração, sessão ou utilizador indicado não existe."
            });
        }

        res.status(500).json({
            erro: "Erro ao registar alerta."
        });
    }
});

// ==========================================
// PUT - Marcar alerta como lido
// O próprio utilizador ou pessoal autorizado
// ==========================================
router.put("/:id/read", async (req, res) => {
    try {
        const alerta = await obterAlerta(req.params.id);

        if (!alerta) {
            return res.status(404).json({
                erro: "Alerta não encontrado."
            });
        }

        const autorizado = await podeConsultarAlerta(
            req.user.id,
            alerta
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para atualizar este alerta."
            });
        }

        await db.query(`
            UPDATE alerta
            SET lido = TRUE
            WHERE id = ?
        `, [req.params.id]);

        res.json({
            mensagem: "Alerta marcado como lido."
        });

    } catch (error) {
        console.error("Erro ao atualizar alerta:", error);
        res.status(500).json({
            erro: "Erro ao atualizar alerta."
        });
    }
});

module.exports = router;
