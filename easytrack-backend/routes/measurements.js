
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

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Inserir medição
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
            utilizador_id,
            dispositivo_id || null,
            fc_bpm ?? null,
            spo2 ?? null,
            velocidade_kmh ?? null,
            latitude ?? null,
            longitude ?? null,
            qualidade_sinal ?? null,
            bateria_pct ?? null
        ]);

        // 2. Obter a equipa do utilizador na sessão
        const [participantes] = await connection.query(`
            SELECT s.equipa_id
            FROM sessao s
            WHERE s.id = ?
              AND (
                  s.utilizador_id = ?
                  OR EXISTS (
                      SELECT 1
                      FROM sessao_participante sp
                      WHERE sp.sessao_id = s.id
                        AND sp.utilizador_id = ?
                  )
              )
        `, [sessao_id, utilizador_id, utilizador_id]);

        if (participantes.length === 0) {
            throw new Error("O utilizador não pertence à sessão.");
        }

        const equipaId = participantes[0].equipa_id;

        // 3. Obter configurações de alertas ativas
        const [configuracoes] = await connection.query(`
            SELECT *
            FROM alerta_configuracao
            WHERE ativo = TRUE
              AND (
                  utilizador_id = ?
                  OR (equipa_id IS NOT NULL AND equipa_id = ?)
              )
        `, [utilizador_id, equipaId]);

        // 4. Valores recebidos
        const valores = {
            fc: fc_bpm,
            spo2: spo2,
            velocidade: velocidade_kmh,
            bateria: bateria_pct
        };

        const alertasCriados = [];

        // 5. Verificar cada configuração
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

            // 6. Evitar alertas repetidos:
            // não criar outro alerta da mesma configuração
            // para o mesmo utilizador nos últimos 60 segundos.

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
            `, [config.id, sessao_id, utilizador_id]);

            if (alertasRecentes.length > 0) {
                continue;
            }

            // 7. Criar alerta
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
                utilizador_id,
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

        res.status(201).json({
            mensagem: "Medição registada com sucesso.",
            medicao_id: result.insertId,
            alertas_criados: alertasCriados
        });

    } catch (error) {
        await connection.rollback();
        console.error(error);

        res.status(500).json({
            erro: error.message || "Erro ao registar medição."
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
        const { userId } = req.params;

        const [rows] = await db.query(`
            SELECT *
            FROM amostra
            WHERE utilizador_id = ?
            ORDER BY timestamp DESC
            LIMIT 100
        `, [userId]);

        res.json(rows);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            erro: "Erro ao consultar medições."
        });
    }
});

module.exports = router;
