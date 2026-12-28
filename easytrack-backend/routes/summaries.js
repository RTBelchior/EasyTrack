
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// FUNÇÕES AUXILIARES
// ==========================================

// Verificar se o utilizador tem determinado papel no clube
async function verificarPapelClube(utilizadorId, clubeId, papeis) {
    if (!clubeId) return false;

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

// Obter informações de uma sessão
async function obterSessao(sessaoId) {
    const [rows] = await db.query(`
        SELECT
            s.*,
            e.clube_id
        FROM sessao s
        LEFT JOIN equipa e ON s.equipa_id = e.id
        WHERE s.id = ?
    `, [sessaoId]);

    return rows.length ? rows[0] : null;
}

// Verificar se o utilizador pode consultar uma sessão
async function podeConsultarSessao(sessao, utilizadorId) {
    if (!sessao) return false;

    // Sessão pessoal: apenas o proprietário
    if (sessao.tipo === "pessoal") {
        return Number(sessao.utilizador_id) === Number(utilizadorId);
    }

    // Sessão de equipa: admin, treinador ou staff médico
    const temPapel = await verificarPapelClube(
        utilizadorId,
        sessao.clube_id,
        ["admin", "treinador", "staff_medico"]
    );

    if (temPapel) return true;

    // Caso contrário, verificar se é participante
    const [participantes] = await db.query(`
        SELECT id
        FROM sessao_participante
        WHERE sessao_id = ?
          AND utilizador_id = ?
        LIMIT 1
    `, [sessao.id, utilizadorId]);

    return participantes.length > 0;
}

// ==========================================
// GET - Consultar todos os resumos acessíveis
// ==========================================

router.get("/", async (req, res) => {
    try {
        const utilizadorId = req.user.id;

        const [rows] = await db.query(`
            SELECT
                r.*,
                u.nome AS utilizador_nome
            FROM resumo_sessao r
            INNER JOIN utilizador u
                ON r.utilizador_id = u.id
            INNER JOIN sessao s
                ON r.sessao_id = s.id
            WHERE
                r.utilizador_id = ?
                OR EXISTS (
                    SELECT 1
                    FROM equipa e
                    INNER JOIN membro_clube mc
                        ON mc.clube_id = e.clube_id
                    WHERE e.id = s.equipa_id
                      AND mc.utilizador_id = ?
                      AND mc.ativo = TRUE
                      AND mc.papel IN (
                          'admin',
                          'treinador',
                          'staff_medico'
                      )
                )
            ORDER BY r.sessao_id DESC
        `, [utilizadorId, utilizadorId]);

        res.json(rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao consultar resumos."
        });
    }
});

// ==========================================
// GET - Consultar resumos de uma sessão
// ==========================================

router.get("/session/:sessionId", async (req, res) => {
    try {
        const { sessionId } = req.params;
        const utilizadorId = req.user.id;

        const sessao = await obterSessao(sessionId);

        if (!sessao) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        const autorizado = await podeConsultarSessao(
            sessao,
            utilizadorId
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar os resumos desta sessão."
            });
        }

        // Jogadores só podem consultar o seu próprio resumo
        let query = `
            SELECT
                r.*,
                u.nome AS utilizador_nome
            FROM resumo_sessao r
            INNER JOIN utilizador u
                ON r.utilizador_id = u.id
            WHERE r.sessao_id = ?
        `;

        const parametros = [sessionId];

        if (sessao.tipo === "pessoal") {
            query += " AND r.utilizador_id = ?";
            parametros.push(utilizadorId);
        } else {
            const temPapel = await verificarPapelClube(
                utilizadorId,
                sessao.clube_id,
                ["admin", "treinador", "staff_medico"]
            );

            if (!temPapel) {
                query += " AND r.utilizador_id = ?";
                parametros.push(utilizadorId);
            }
        }

        query += " ORDER BY r.utilizador_id";

        const [rows] = await db.query(query, parametros);

        res.json(rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao consultar resumos da sessão."
        });
    }
});

// ==========================================
// GET - Consultar resumos de um utilizador
// ==========================================

router.get("/user/:userId", async (req, res) => {
    try {
        const { userId } = req.params;
        const utilizadorId = req.user.id;

        // O utilizador pode consultar sempre os seus próprios resumos
        if (Number(userId) === Number(utilizadorId)) {
            const [rows] = await db.query(`
                SELECT *
                FROM resumo_sessao
                WHERE utilizador_id = ?
                ORDER BY sessao_id DESC
            `, [userId]);

            return res.json(rows);
        }

        // Para consultar resumos de outra pessoa,
        // tem de ser admin, treinador ou staff médico
        // do clube associado à sessão.
        const [rows] = await db.query(`
            SELECT r.*
            FROM resumo_sessao r
            INNER JOIN sessao s
                ON r.sessao_id = s.id
            INNER JOIN equipa e
                ON s.equipa_id = e.id
            INNER JOIN membro_clube mc
                ON mc.clube_id = e.clube_id
            WHERE r.utilizador_id = ?
              AND mc.utilizador_id = ?
              AND mc.ativo = TRUE
              AND mc.papel IN (
                  'admin',
                  'treinador',
                  'staff_medico'
              )
            ORDER BY r.sessao_id DESC
        `, [userId, utilizadorId]);

        res.json(rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao consultar resumos do utilizador."
        });
    }
});

// ==========================================
// POST - Calcular resumo de uma sessão
// ==========================================

router.post("/session/:sessionId/calculate", async (req, res) => {
    let connection;

    try {
        const { sessionId } = req.params;
        const utilizadorId = req.user.id;

        const sessao = await obterSessao(sessionId);

        if (!sessao) {
            return res.status(404).json({
                erro: "Sessão não encontrada."
            });
        }

        // Sessão pessoal: apenas o proprietário pode calcular
        if (sessao.tipo === "pessoal") {
            if (Number(sessao.utilizador_id) !== Number(utilizadorId)) {
                return res.status(403).json({
                    erro: "Não tem permissão para calcular este resumo."
                });
            }
        } else {
            // Sessão de equipa: apenas admin ou treinador
            const podeCalcular = await verificarPapelClube(
                utilizadorId,
                sessao.clube_id,
                ["admin", "treinador"]
            );

            if (!podeCalcular) {
                return res.status(403).json({
                    erro: "Apenas administradores e treinadores podem calcular os resumos desta sessão."
                });
            }
        }

        connection = await db.getConnection();

        const [measurements] = await connection.query(`
            SELECT
                a.utilizador_id,
                a.timestamp,
                a.fc_bpm,
                a.spo2,
                a.velocidade_kmh,
                u.fc_max
            FROM amostra a
            INNER JOIN utilizador u
                ON a.utilizador_id = u.id
            WHERE a.sessao_id = ?
            ORDER BY a.utilizador_id, a.timestamp
        `, [sessionId]);

        if (measurements.length === 0) {
            return res.status(400).json({
                erro: "Esta sessão ainda não tem medições."
            });
        }

        // Agrupar medições por utilizador
        const utilizadores = {};

        for (const m of measurements) {
            if (!utilizadores[m.utilizador_id]) {
                utilizadores[m.utilizador_id] = [];
            }

            utilizadores[m.utilizador_id].push(m);
        }

        const resultados = [];

        await connection.beginTransaction();

        for (const [userId, amostras] of Object.entries(utilizadores)) {
            const fc = amostras
                .map(a => Number(a.fc_bpm))
                .filter(v => Number.isFinite(v) && v > 0);

            const spo2 = amostras
                .filter(a => a.spo2 !== null)
                .map(a => Number(a.spo2))
                .filter(v => Number.isFinite(v));

            const velocidades = amostras
                .filter(a => a.velocidade_kmh !== null)
                .map(a => Number(a.velocidade_kmh))
                .filter(v => Number.isFinite(v) && v >= 0);

            const fcMedia = fc.length
                ? fc.reduce((a, b) => a + b, 0) / fc.length
                : null;

            const fcMax = fc.length ? Math.max(...fc) : null;
            const fcMin = fc.length ? Math.min(...fc) : null;

            const spo2Media = spo2.length
                ? spo2.reduce((a, b) => a + b, 0) / spo2.length
                : null;

            const spo2Min = spo2.length ? Math.min(...spo2) : null;

            const velocidadeMedia = velocidades.length
                ? velocidades.reduce((a, b) => a + b, 0) / velocidades.length
                : null;

            const velocidadeMax = velocidades.length
                ? Math.max(...velocidades)
                : null;

            // Calcular distância e tempo em zonas cardíacas
            const zonas = [0, 0, 0, 0, 0];
            let distancia = 0;

            for (let i = 0; i < amostras.length - 1; i++) {
                const atual = amostras[i];
                const seguinte = amostras[i + 1];

                const tempoAtual = new Date(atual.timestamp).getTime();
                const tempoSeguinte = new Date(seguinte.timestamp).getTime();

                const segundos = (tempoSeguinte - tempoAtual) / 1000;

                // Ignorar intervalos superiores a 10 segundos
                if (
                    !Number.isFinite(segundos) ||
                    segundos <= 0 ||
                    segundos > 10
                ) {
                    continue;
                }

                const velocidade = Number(atual.velocidade_kmh);

                if (
                    atual.velocidade_kmh !== null &&
                    Number.isFinite(velocidade) &&
                    velocidade >= 0
                ) {
                    distancia += (velocidade * 1000 / 3600) * segundos;
                }

                const fcAtual = Number(atual.fc_bpm);
                const fcMaxima = Number(atual.fc_max);

                if (
                    atual.fc_bpm !== null &&
                    Number.isFinite(fcAtual) &&
                    Number.isFinite(fcMaxima) &&
                    fcMaxima > 0
                ) {
                    const percentagem = fcAtual / fcMaxima;

                    if (percentagem < 0.60) zonas[0] += segundos;
                    else if (percentagem < 0.70) zonas[1] += segundos;
                    else if (percentagem < 0.80) zonas[2] += segundos;
                    else if (percentagem < 0.90) zonas[3] += segundos;
                    else zonas[4] += segundos;
                }
            }

            // Guardar ou atualizar o resumo
            await connection.query(`
                INSERT INTO resumo_sessao (
                    sessao_id,
                    utilizador_id,
                    fc_media,
                    fc_max,
                    fc_min,
                    spo2_media,
                    spo2_min,
                    velocidade_max,
                    velocidade_media,
                    distancia_m,
                    tempo_zona_1,
                    tempo_zona_2,
                    tempo_zona_3,
                    tempo_zona_4,
                    tempo_zona_5
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    fc_media = VALUES(fc_media),
                    fc_max = VALUES(fc_max),
                    fc_min = VALUES(fc_min),
                    spo2_media = VALUES(spo2_media),
                    spo2_min = VALUES(spo2_min),
                    velocidade_max = VALUES(velocidade_max),
                    velocidade_media = VALUES(velocidade_media),
                    distancia_m = VALUES(distancia_m),
                    tempo_zona_1 = VALUES(tempo_zona_1),
                    tempo_zona_2 = VALUES(tempo_zona_2),
                    tempo_zona_3 = VALUES(tempo_zona_3),
                    tempo_zona_4 = VALUES(tempo_zona_4),
                    tempo_zona_5 = VALUES(tempo_zona_5)
            `, [
                sessionId,
                userId,
                fcMedia,
                fcMax,
                fcMin,
                spo2Media,
                spo2Min,
                velocidadeMax,
                velocidadeMedia,
                Math.round(distancia),
                ...zonas.map(z => Math.round(z))
            ]);

            resultados.push({
                utilizador_id: Number(userId),
                fc_media: fcMedia,
                fc_max: fcMax,
                fc_min: fcMin,
                spo2_media: spo2Media,
                spo2_min: spo2Min,
                velocidade_media: velocidadeMedia,
                velocidade_max: velocidadeMax,
                distancia_m: Math.round(distancia),
                tempo_zona_1: Math.round(zonas[0]),
                tempo_zona_2: Math.round(zonas[1]),
                tempo_zona_3: Math.round(zonas[2]),
                tempo_zona_4: Math.round(zonas[3]),
                tempo_zona_5: Math.round(zonas[4])
            });
        }

        await connection.commit();

        res.status(200).json({
            mensagem: "Resumos calculados e guardados com sucesso.",
            sessao_id: Number(sessionId),
            resumos: resultados
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error(error);

        res.status(500).json({
            erro: "Erro ao calcular os resumos da sessão."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// ==========================================
// GET - Consultar resumo por ID
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const utilizadorId = req.user.id;

        const [rows] = await db.query(`
            SELECT
                r.*,
                s.tipo AS sessao_tipo,
                s.utilizador_id AS dono_sessao_id,
                e.clube_id
            FROM resumo_sessao r
            INNER JOIN sessao s
                ON r.sessao_id = s.id
            LEFT JOIN equipa e
                ON s.equipa_id = e.id
            WHERE r.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Resumo não encontrado."
            });
        }

        const resumo = rows[0];

        // O próprio utilizador pode consultar o seu resumo
        if (Number(resumo.utilizador_id) === Number(utilizadorId)) {
            return res.json(resumo);
        }

        // Para consultar o resumo de outro jogador,
        // é necessário ter um papel autorizado no clube
        const autorizado = await verificarPapelClube(
            utilizadorId,
            resumo.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar este resumo."
            });
        }

        res.json(resumo);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            erro: "Erro ao consultar resumo."
        });
    }
});

module.exports = router;
