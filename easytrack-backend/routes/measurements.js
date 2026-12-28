
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// POST - Inserir medição e verificar alertas
// ==========================================

router.post("/", async (req, res) => {
    const {
        sessao_id,
        utilizador_id,
        dispositivo_id,
        fc_bpm,
        spo2,
        velocidade_kmh,
        latitude,
        longitude,
        qualidade_sinal,
        bateria_pct
    } = req.body;

    if (!sessao_id || !utilizador_id) {
        return res.status(400).json({
            erro: "sessao_id e utilizador_id são obrigatórios."
        });
    }

    // O utilizador autenticado só pode enviar medições em seu nome.
    if (Number(utilizador_id) !== Number(req.user.id)) {
        return res.status(403).json({
            erro: "Não tens permissão para inserir medições em nome de outro utilizador."
        });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Confirmar que a sessão existe e que o utilizador pertence à sessão.
        const [sessoes] = await connection.query(`
            SELECT id, tipo, utilizador_id, equipa_id
            FROM sessao
            WHERE id = ?
              AND (
                  (tipo = 'pessoal' AND utilizador_id = ?)
                  OR EXISTS (
                      SELECT 1
                      FROM sessao_participante sp
                      WHERE sp.sessao_id = sessao.id
                        AND sp.utilizador_id = ?
                  )
              )
        `, [sessao_id, req.user.id, req.user.id]);

        if (sessoes.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                erro: "O utilizador não pertence a esta sessão."
            });
        }

        const equipaId = sessoes[0].equipa_id;

        // 2. Se foi indicado um dispositivo, confirmar a atribuição.
        if (dispositivo_id) {
            const [atribuicoes] = await connection.query(`
                SELECT id
                FROM atribuicao_dispositivo
                WHERE dispositivo_id = ?
                  AND utilizador_id = ?
                  AND data_fim IS NULL
                LIMIT 1
            `, [dispositivo_id, req.user.id]);

            if (atribuicoes.length === 0) {
                await connection.rollback();

                return res.status(403).json({
                    erro: "Este dispositivo não está atribuído ao utilizador."
                });
            }
        }

        // 3. Inserir medição.
        const [result] = await connection.query(`
            INSERT INTO amostra (
                sessao_id,
                utilizador_id,
                dispositivo_id,
                timestamp,
                fc_bpm,
                spo2,
                velocidade_kmh,
                latitude,
                longitude,
                qualidade_sinal,
                bateria_pct
            )
            VALUES (?, ?, ?, CURRENT_TIMESTAMP(3), ?, ?, ?, ?, ?, ?, ?)
        `, [
            sessao_id,
            req.user.id,
            dispositivo_id || null,
            fc_bpm ?? null,
            spo2 ?? null,
            velocidade_kmh ?? null,
            latitude ?? null,
            longitude ?? null,
            qualidade_sinal ?? null,
            bateria_pct ?? null
        ]);

        // 4. Obter configurações de alertas ativas.
        const [configuracoes] = await connection.query(`
            SELECT *
            FROM alerta_configuracao
            WHERE ativo = TRUE
              AND (
                  utilizador_id = ?
                  OR (equipa_id IS NOT NULL AND equipa_id = ?)
              )
        `, [req.user.id, equipaId]);

        // 5. Valores recebidos.
        const valores = {
            fc: fc_bpm,
            spo2: spo2,
            velocidade: velocidade_kmh,
            bateria: bateria_pct
        };

        const alertasCriados = [];

        // 6. Verificar cada configuração de alerta.
        for (const config of configuracoes) {
            const valor = valores[config.metrica];

            if (valor === null || valor === undefined || valor === "") {
                continue;
            }

            const valorNumerico = Number(valor);
            const limite = Number(config.valor_limite);

            if (!Number.isFinite(valorNumerico)) {
                continue;
            }

            let condicao = false;

            if (config.operador === "maior_que") {
                condicao = valorNumerico > limite;
            } else if (config.operador === "menor_que") {
                condicao = valorNumerico < limite;
            }

            if (!condicao) {
                continue;
            }

            // 7. Evitar alertas repetidos nos últimos 60 segundos.
            const [alertasRecentes] = await connection.query(`
                SELECT id
                FROM alerta
                WHERE configuracao_id = ?
                  AND sessao_id = ?
                  AND utilizador_id = ?
                  AND timestamp >= DATE_SUB(
                      CURRENT_TIMESTAMP(3),
                      INTERVAL 60 SECOND
                  )
                LIMIT 1
            `, [config.id, sessao_id, req.user.id]);

            if (alertasRecentes.length > 0) {
                continue;
            }

            // 8. Criar alerta.
            const [alerta] = await connection.query(`
                INSERT INTO alerta (
                    configuracao_id,
                    sessao_id,
                    utilizador_id,
                    valor_medido,
                    timestamp,
                    lido
                )
                VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP(3), FALSE)
            `, [
                config.id,
                sessao_id,
                req.user.id,
                valorNumerico
            ]);

            alertasCriados.push({
                id: alerta.insertId,
                metrica: config.metrica,
                operador: config.operador,
                limite: limite,
                valor_medido: valorNumerico
            });
        }

        await connection.commit();

        return res.status(201).json({
            mensagem: "Medição registada com sucesso.",
            medicao_id: result.insertId,
            alertas_criados: alertasCriados
        });

    } catch (error) {
        await connection.rollback();
        console.error("Erro ao inserir medição:", error);

        return res.status(500).json({
            erro: "Erro ao registar medição."
        });

    } finally {
        connection.release();
    }
});

// ==========================================
// GET - Consultar medições de um utilizador
// ==========================================

router.get("/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);
        const utilizadorAutenticado = Number(req.user.id);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                erro: "ID de utilizador inválido."
            });
        }

        // O próprio utilizador pode consultar os seus dados.
        if (userId === utilizadorAutenticado) {
            const [rows] = await db.query(`
                SELECT *
                FROM amostra
                WHERE utilizador_id = ?
                ORDER BY timestamp DESC
                LIMIT 100
            `, [userId]);

            return res.json(rows);
        }

        // Para consultar outro utilizador, é necessário ter
        // uma função autorizada no clube da sessão.
        const [rows] = await db.query(`
            SELECT a.*
            FROM amostra a
            INNER JOIN sessao s
                ON s.id = a.sessao_id
            INNER JOIN equipa e
                ON e.id = s.equipa_id
            WHERE a.utilizador_id = ?
              AND (
                  -- Admin e staff médico podem consultar
                  -- medições dos utilizadores do seu clube.
                  EXISTS (
                      SELECT 1
                      FROM membro_clube mc
                      WHERE mc.clube_id = e.clube_id
                        AND mc.utilizador_id = ?
                        AND mc.ativo = TRUE
                        AND mc.papel IN ('admin', 'staff_medico')
                  )

                  OR

                  -- Treinador só pode consultar jogadores
                  -- das equipas a que estes pertencem.
                  EXISTS (
                      SELECT 1
                      FROM membro_clube mc
                      INNER JOIN equipa_jogador ej
                          ON ej.equipa_id = e.id
                      WHERE mc.clube_id = e.clube_id
                        AND mc.utilizador_id = ?
                        AND mc.ativo = TRUE
                        AND mc.papel = 'treinador'
                        AND ej.utilizador_id = a.utilizador_id
                        AND (ej.data_saida IS NULL OR ej.data_saida >= DATE(s.inicio))
                  )
              )
            ORDER BY a.timestamp DESC
            LIMIT 100
        `, [
            userId,
            utilizadorAutenticado,
            utilizadorAutenticado
        ]);

        return res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar medições:", error);

        return res.status(500).json({
            erro: "Erro ao consultar medições."
        });
    }
});

module.exports = router;
