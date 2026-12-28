
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// Verificar papel do utilizador no clube
// ==========================================
async function verificarPapelClube(utilizadorId, clubeId, papeis) {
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
// Obter jogo e respetivo clube
// ==========================================
async function obterJogo(jogoId) {
    const [rows] = await db.query(`
        SELECT
            j.id,
            j.sessao_id,
            s.equipa_id,
            e.clube_id
        FROM jogo j
        INNER JOIN sessao s ON j.sessao_id = s.id
        LEFT JOIN equipa e ON s.equipa_id = e.id
        WHERE j.id = ?
    `, [jogoId]);

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// Verificar se pode consultar um jogo
// ==========================================
async function podeConsultarJogo(utilizadorId, jogo) {
    if (!jogo) return false;

    const autorizado = await verificarPapelClube(
        utilizadorId,
        jogo.clube_id,
        ["admin", "treinador", "staff_medico"]
    );

    if (autorizado) return true;

    const [participantes] = await db.query(`
        SELECT id
        FROM sessao_participante
        WHERE sessao_id = ?
          AND utilizador_id = ?
    `, [jogo.sessao_id, utilizadorId]);

    return participantes.length > 0;
}

// ==========================================
// Verificar se o jogador pertence à sessão
// ==========================================
async function verificarParticipante(sessaoId, utilizadorId) {
    if (!utilizadorId) return true;

    const [rows] = await db.query(`
        SELECT id
        FROM sessao_participante
        WHERE sessao_id = ?
          AND utilizador_id = ?
    `, [sessaoId, utilizadorId]);

    return rows.length > 0;
}

// ==========================================
// Validar dados de um evento
// ==========================================
async function validarDadosEvento(dados, sessaoId) {
    const { tipo_evento_id, utilizador_id,
        utilizador_relacionado_id, minuto, segundo, parte } = dados;

    if (tipo_evento_id !== undefined) {
        const [tipos] = await db.query(
            "SELECT id FROM tipo_evento WHERE id = ?",
            [tipo_evento_id]
        );

        if (tipos.length === 0) {
            return "Tipo de evento não encontrado.";
        }
    }

    if (minuto !== undefined &&
        (!Number.isInteger(Number(minuto)) || Number(minuto) < 0)) {
        return "O minuto deve ser um número inteiro igual ou superior a zero.";
    }

    if (segundo !== undefined && segundo !== null &&
        (!Number.isInteger(Number(segundo)) ||
         Number(segundo) < 0 || Number(segundo) > 59)) {
        return "O segundo deve ser um número entre 0 e 59.";
    }

    const partesPermitidas = [
        "1a_parte",
        "2a_parte",
        "prolongamento"
    ];

    if (parte !== undefined && !partesPermitidas.includes(parte)) {
        return "Parte do jogo inválida.";
    }

    if (utilizador_id !== undefined && utilizador_id !== null) {
        const valido = await verificarParticipante(
            sessaoId,
            utilizador_id
        );

        if (!valido) {
            return "O jogador indicado não participa nesta sessão.";
        }
    }

    if (utilizador_relacionado_id !== undefined &&
        utilizador_relacionado_id !== null) {
        const valido = await verificarParticipante(
            sessaoId,
            utilizador_relacionado_id
        );

        if (!valido) {
            return "O jogador relacionado não participa nesta sessão.";
        }
    }

    return null;
}

// ==========================================
// GET - Consultar tipos de evento
// ==========================================
router.get("/types", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT id, nome
            FROM tipo_evento
            ORDER BY nome
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar tipos de evento:", error);
        res.status(500).json({
            erro: "Erro ao consultar tipos de evento."
        });
    }
});

// ==========================================
// GET - Listar eventos acessíveis
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                ev.*,
                te.nome AS tipo_evento,
                u.nome AS jogador_nome,
                ur.nome AS jogador_relacionado_nome
            FROM evento_jogo ev
            INNER JOIN tipo_evento te ON ev.tipo_evento_id = te.id
            INNER JOIN jogo j ON ev.jogo_id = j.id
            INNER JOIN sessao s ON j.sessao_id = s.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            LEFT JOIN utilizador u ON ev.utilizador_id = u.id
            LEFT JOIN utilizador ur ON ev.utilizador_relacionado_id = ur.id
            WHERE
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
            ORDER BY ev.jogo_id, ev.minuto, ev.segundo
        `, [req.user.id, req.user.id]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar eventos:", error);
        res.status(500).json({
            erro: "Erro ao consultar eventos."
        });
    }
});

// ==========================================
// GET - Consultar eventos de um jogo
// ==========================================
router.get("/game/:gameId", async (req, res) => {
    try {
        const jogo = await obterJogo(req.params.gameId);

        if (!jogo) {
            return res.status(404).json({
                erro: "Jogo não encontrado."
            });
        }

        const autorizado = await podeConsultarJogo(req.user.id, jogo);

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar os eventos deste jogo."
            });
        }

        const [rows] = await db.query(`
            SELECT
                ev.*,
                te.nome AS tipo_evento,
                u.nome AS jogador_nome,
                ur.nome AS jogador_relacionado_nome
            FROM evento_jogo ev
            INNER JOIN tipo_evento te ON ev.tipo_evento_id = te.id
            LEFT JOIN utilizador u ON ev.utilizador_id = u.id
            LEFT JOIN utilizador ur ON ev.utilizador_relacionado_id = ur.id
            WHERE ev.jogo_id = ?
            ORDER BY ev.minuto, ev.segundo
        `, [req.params.gameId]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar eventos do jogo:", error);
        res.status(500).json({
            erro: "Erro ao consultar eventos do jogo."
        });
    }
});

// ==========================================
// GET - Consultar evento por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const [eventos] = await db.query(`
            SELECT
                ev.*,
                j.sessao_id,
                e.clube_id
            FROM evento_jogo ev
            INNER JOIN jogo j ON ev.jogo_id = j.id
            INNER JOIN sessao s ON j.sessao_id = s.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            WHERE ev.id = ?
        `, [req.params.id]);

        if (eventos.length === 0) {
            return res.status(404).json({
                erro: "Evento não encontrado."
            });
        }

        const evento = eventos[0];

        const jogo = {
            id: evento.jogo_id,
            sessao_id: evento.sessao_id,
            clube_id: evento.clube_id
        };

        const autorizado = await podeConsultarJogo(req.user.id, jogo);

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar este evento."
            });
        }

        const [rows] = await db.query(`
            SELECT
                ev.*,
                te.nome AS tipo_evento,
                u.nome AS jogador_nome,
                ur.nome AS jogador_relacionado_nome
            FROM evento_jogo ev
            INNER JOIN tipo_evento te ON ev.tipo_evento_id = te.id
            LEFT JOIN utilizador u ON ev.utilizador_id = u.id
            LEFT JOIN utilizador ur ON ev.utilizador_relacionado_id = ur.id
            WHERE ev.id = ?
        `, [req.params.id]);

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar evento:", error);
        res.status(500).json({
            erro: "Erro ao consultar evento."
        });
    }
});

// ==========================================
// POST - Registar evento
// Apenas admin e treinador
// ==========================================
router.post("/", async (req, res) => {
    try {
        const {
            jogo_id,
            tipo_evento_id,
            utilizador_id,
            utilizador_relacionado_id,
            minuto,
            segundo,
            parte,
            timestamp
        } = req.body;

        if (!jogo_id || !tipo_evento_id || minuto === undefined) {
            return res.status(400).json({
                erro: "Os campos jogo_id, tipo_evento_id e minuto são obrigatórios."
            });
        }

        const jogo = await obterJogo(jogo_id);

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
                erro: "Não tem permissão para registar eventos neste jogo."
            });
        }

        const erroValidacao = await validarDadosEvento({
            tipo_evento_id,
            utilizador_id,
            utilizador_relacionado_id,
            minuto,
            segundo,
            parte
        }, jogo.sessao_id);

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        const [result] = await db.query(`
            INSERT INTO evento_jogo (
                jogo_id,
                tipo_evento_id,
                utilizador_id,
                utilizador_relacionado_id,
                minuto,
                segundo,
                parte,
                timestamp
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            jogo_id,
            tipo_evento_id,
            utilizador_id || null,
            utilizador_relacionado_id || null,
            Number(minuto),
            segundo ?? null,
            parte || "1a_parte",
            timestamp || null
        ]);

        res.status(201).json({
            mensagem: "Evento registado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao registar evento:", error);
        res.status(500).json({
            erro: "Erro ao registar evento."
        });
    }
});

// ==========================================
// PUT - Atualizar evento
// Apenas admin e treinador
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const [eventos] = await db.query(`
            SELECT
                ev.id,
                j.sessao_id,
                e.clube_id
            FROM evento_jogo ev
            INNER JOIN jogo j ON ev.jogo_id = j.id
            INNER JOIN sessao s ON j.sessao_id = s.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            WHERE ev.id = ?
        `, [req.params.id]);

        if (eventos.length === 0) {
            return res.status(404).json({
                erro: "Evento não encontrado."
            });
        }

        const evento = eventos[0];

        const autorizado = await verificarPapelClube(
            req.user.id,
            evento.clube_id,
            ["admin", "treinador"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para atualizar este evento."
            });
        }

        const camposPermitidos = [
            "tipo_evento_id",
            "utilizador_id",
            "utilizador_relacionado_id",
            "minuto",
            "segundo",
            "parte",
            "timestamp"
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

        const erroValidacao = await validarDadosEvento(
            req.body,
            evento.sessao_id
        );

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        valores.push(req.params.id);

        await db.query(
            `UPDATE evento_jogo SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        res.json({
            mensagem: "Evento atualizado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar evento:", error);
        res.status(500).json({
            erro: "Erro ao atualizar evento."
        });
    }
});

// ==========================================
// DELETE - Eliminar evento
// Apenas admin
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const [eventos] = await db.query(`
            SELECT
                ev.id,
                e.clube_id
            FROM evento_jogo ev
            INNER JOIN jogo j ON ev.jogo_id = j.id
            INNER JOIN sessao s ON j.sessao_id = s.id
            LEFT JOIN equipa e ON s.equipa_id = e.id
            WHERE ev.id = ?
        `, [req.params.id]);

        if (eventos.length === 0) {
            return res.status(404).json({
                erro: "Evento não encontrado."
            });
        }

        const autorizado = await verificarPapelClube(
            req.user.id,
            eventos[0].clube_id,
            ["admin"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para eliminar este evento."
            });
        }

        await db.query(
            "DELETE FROM evento_jogo WHERE id = ?",
            [req.params.id]
        );

        res.json({
            mensagem: "Evento eliminado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao eliminar evento:", error);
        res.status(500).json({
            erro: "Erro ao eliminar evento."
        });
    }
});

module.exports = router;
