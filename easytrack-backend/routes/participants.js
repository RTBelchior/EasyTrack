
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// FUNÇÃO AUXILIAR - Verificar acesso à sessão
// ==========================================
async function verificarAcessoSessao(sessaoId, utilizadorId) {
    const [sessoes] = await db.query(`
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

    if (sessoes.length === 0) {
        return { existe: false };
    }

    const sessao = sessoes[0];

    // Sessão pessoal: apenas o proprietário pode consultar
    if (sessao.tipo === "pessoal") {
        return {
            existe: true,
            permitido: Number(sessao.utilizador_id) === Number(utilizadorId),
            sessao,
            papeis: []
        };
    }

    // Verificar funções do utilizador no clube
    const [membros] = await db.query(`
        SELECT papel
        FROM membro_clube
        WHERE utilizador_id = ?
          AND clube_id = ?
          AND ativo = TRUE
    `, [utilizadorId, sessao.clube_id]);

    // Verificar se é participante da sessão
    const [participantes] = await db.query(`
        SELECT id
        FROM sessao_participante
        WHERE sessao_id = ?
          AND utilizador_id = ?
    `, [sessaoId, utilizadorId]);

    const papeis = membros.map(m => m.papel);

    const temAcesso =
        membros.length > 0 ||
        participantes.length > 0;

    return {
        existe: true,
        permitido: temAcesso,
        sessao,
        papeis
    };
}

// ==========================================
// FUNÇÃO AUXILIAR - Verificar permissões
// ==========================================
function podeGerirParticipantes(papeis) {
    return papeis.some(p =>
        ["admin", "treinador"].includes(p)
    );
}

// ==========================================
// GET - Listar participantes acessíveis
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT DISTINCT
                sp.*,
                u.nome AS utilizador_nome,
                s.tipo AS sessao_tipo,
                d.numero_serie AS dispositivo_serie
            FROM sessao_participante sp
            INNER JOIN utilizador u
                ON sp.utilizador_id = u.id
            INNER JOIN sessao s
                ON sp.sessao_id = s.id
            LEFT JOIN equipa e
                ON s.equipa_id = e.id
            LEFT JOIN dispositivo d
                ON sp.dispositivo_id = d.id
            LEFT JOIN membro_clube mc
                ON mc.clube_id = e.clube_id
                AND mc.utilizador_id = ?
                AND mc.ativo = TRUE
            WHERE
                (s.tipo = 'pessoal' AND s.utilizador_id = ?)
                OR mc.id IS NOT NULL
                OR sp.utilizador_id = ?
            ORDER BY sp.id DESC
        `, [
            req.user.id,
            req.user.id,
            req.user.id
        ]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar participantes:", error);
        res.status(500).json({
            erro: "Erro ao consultar participantes."
        });
    }
});

// ==========================================
// GET - Listar participantes de uma sessão
// IMPORTANTE: esta rota vem antes de /:id
// ==========================================
router.get("/session/:sessionId", async (req, res) => {
    try {
        const { sessionId } = req.params;

        const acesso = await verificarAcessoSessao(
            sessionId,
            req.user.id
        );

        if (!acesso.existe) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        if (!acesso.permitido) {
            return res.status(403).json({
                erro: "Não tens autorização para consultar os participantes desta sessão."
            });
        }

        const [rows] = await db.query(`
            SELECT
                sp.*,
                u.nome AS utilizador_nome,
                d.numero_serie AS dispositivo_serie
            FROM sessao_participante sp
            INNER JOIN utilizador u
                ON sp.utilizador_id = u.id
            LEFT JOIN dispositivo d
                ON sp.dispositivo_id = d.id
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
            INNER JOIN utilizador u
                ON sp.utilizador_id = u.id
            INNER JOIN sessao s
                ON sp.sessao_id = s.id
            LEFT JOIN dispositivo d
                ON sp.dispositivo_id = d.id
            WHERE sp.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Participante não encontrado."
            });
        }

        const acesso = await verificarAcessoSessao(
            rows[0].sessao_id,
            req.user.id
        );

        if (!acesso.permitido) {
            return res.status(403).json({
                erro: "Não tens autorização para consultar este participante."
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

        const [sessoes] = await db.query(`
            SELECT
                s.id,
                s.tipo,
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

        if (sessao.tipo === "pessoal") {
            return res.status(400).json({
                erro: "Não é possível adicionar participantes a uma sessão pessoal."
            });
        }

        const [membros] = await db.query(`
            SELECT papel
            FROM membro_clube
            WHERE utilizador_id = ?
              AND clube_id = ?
              AND ativo = TRUE
        `, [req.user.id, sessao.clube_id]);

        const autorizado = podeGerirParticipantes(
            membros.map(m => m.papel)
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Apenas administradores e treinadores podem adicionar participantes."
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

        const [participantes] = await db.query(`
            SELECT
                sp.id,
                sp.sessao_id,
                s.tipo,
                e.clube_id
            FROM sessao_participante sp
            INNER JOIN sessao s
                ON sp.sessao_id = s.id
            LEFT JOIN equipa e
                ON s.equipa_id = e.id
            WHERE sp.id = ?
        `, [id]);

        if (participantes.length === 0) {
            return res.status(404).json({
                erro: "Participante não encontrado."
            });
        }

        const participante = participantes[0];

        if (participante.tipo === "pessoal") {
            return res.status(403).json({
                erro: "Não é possível gerir participantes de sessões pessoais."
            });
        }

        const [membros] = await db.query(`
            SELECT papel
            FROM membro_clube
            WHERE utilizador_id = ?
              AND clube_id = ?
              AND ativo = TRUE
        `, [req.user.id, participante.clube_id]);

        if (!podeGerirParticipantes(membros.map(m => m.papel))) {
            return res.status(403).json({
                erro: "Apenas administradores e treinadores podem atualizar participantes."
            });
        }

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

        await db.query(`
            UPDATE sessao_participante
            SET ${campos.join(", ")}
            WHERE id = ?
        `, valores);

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

        const [participantes] = await db.query(`
            SELECT
                sp.id,
                s.tipo,
                e.clube_id
            FROM sessao_participante sp
            INNER JOIN sessao s
                ON sp.sessao_id = s.id
            LEFT JOIN equipa e
                ON s.equipa_id = e.id
            WHERE sp.id = ?
        `, [id]);

        if (participantes.length === 0) {
            return res.status(404).json({
                erro: "Participante não encontrado."
            });
        }

        const participante = participantes[0];

        if (participante.tipo === "pessoal") {
            return res.status(403).json({
                erro: "Não é possível gerir participantes de sessões pessoais."
            });
        }

        const [membros] = await db.query(`
            SELECT papel
            FROM membro_clube
            WHERE utilizador_id = ?
              AND clube_id = ?
              AND ativo = TRUE
        `, [req.user.id, participante.clube_id]);

        if (!podeGerirParticipantes(membros.map(m => m.papel))) {
            return res.status(403).json({
                erro: "Apenas administradores e treinadores podem remover participantes."
            });
        }

        await db.query(
            "DELETE FROM sessao_participante WHERE id = ?",
            [id]
        );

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
