
const express = require("express");
const router = express.Router();
const db = require("../config/database");
const consoleAuthMiddleware = require("../middleware/consoleAuthMiddleware");

// Todas as rotas exigem autenticação da consola
router.use(consoleAuthMiddleware);

// ==========================================
// POST - Receber medição da consola
// ==========================================

router.post("/", async (req, res) => {
    const {
        sessao_id,
        dispositivo_id,
        fc_bpm,
        spo2,
        velocidade_kmh,
        latitude,
        longitude,
        qualidade_sinal,
        bateria_pct
    } = req.body;

    const consolaId = req.consola.id;
    const clubeId = req.consola.clube_id;

    if (!sessao_id || !dispositivo_id) {
        return res.status(400).json({
            erro: "sessao_id e dispositivo_id são obrigatórios."
        });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Confirmar sessão ativa e associação à consola
        const [sessoes] = await connection.query(`
            SELECT
                s.id,
                s.equipa_id,
                e.clube_id
            FROM sessao s
            INNER JOIN equipa e ON e.id = s.equipa_id
            WHERE s.id = ?
              AND s.consola_id = ?
              AND s.fim IS NULL
              AND e.clube_id = ?
              AND s.tipo IN ('treino', 'jogo')
            LIMIT 1
        `, [sessao_id, consolaId, clubeId]);

        if (sessoes.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                erro: "Sessão inválida, inativa ou não associada a esta consola."
            });
        }

        // 2. Confirmar jogador, dispositivo e participação na sessão
        const [participantes] = await connection.query(`
            SELECT
                sp.utilizador_id,
                sp.dispositivo_id
            FROM sessao_participante sp
            INNER JOIN atribuicao_dispositivo ad
                ON ad.dispositivo_id = sp.dispositivo_id
               AND ad.utilizador_id = sp.utilizador_id
               AND ad.data_fim IS NULL
            INNER JOIN dispositivo d
                ON d.id = sp.dispositivo_id
            WHERE sp.sessao_id = ?
              AND sp.dispositivo_id = ?
              AND sp.minuto_saida IS NULL
              AND d.clube_id = ?
            LIMIT 1
        `, [sessao_id, dispositivo_id, clubeId]);

        if (participantes.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                erro: "Dispositivo não atribuído a um participante ativo desta sessão."
            });
        }

        const utilizadorId = participantes[0].utilizador_id;

        // 3. Inserir medição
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
            VALUES (
                ?, ?, ?, CURRENT_TIMESTAMP(3),
                ?, ?, ?, ?, ?, ?, ?
            )
        `, [
            sessao_id,
            utilizadorId,
            dispositivo_id,
            fc_bpm ?? null,
            spo2 ?? null,
            velocidade_kmh ?? null,
            latitude ?? null,
            longitude ?? null,
            qualidade_sinal ?? null,
            bateria_pct ?? null
        ]);

        // 4. Atualizar comunicação da consola
        await connection.query(`
            UPDATE consola
            SET ultima_comunicacao = NOW()
            WHERE id = ?
        `, [consolaId]);

        await connection.commit();

        return res.status(201).json({
            mensagem: "Medição registada com sucesso.",
            medicao_id: result.insertId,
            sessao_id: Number(sessao_id),
            utilizador_id: utilizadorId,
            dispositivo_id: Number(dispositivo_id)
        });

    } catch (error) {
        await connection.rollback();

        console.error("Erro ao receber medição da consola:", error);

        return res.status(500).json({
            erro: "Erro ao registar medição."
        });

    } finally {
        connection.release();
    }
});

module.exports = router;
