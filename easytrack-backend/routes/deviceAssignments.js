
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// FUNÇÃO - Verificar papel no clube
// ==========================================

async function verificarPapelClube(utilizadorId, clubeId, papeis) {
    if (!clubeId) {
        return false;
    }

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

// ==========================================
// GET - Listar atribuições autorizadas
// ==========================================

router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                a.*,
                d.numero_serie,
                d.clube_id,
                u.nome AS utilizador_nome
            FROM atribuicao_dispositivo a
            INNER JOIN dispositivo d
                ON a.dispositivo_id = d.id
            INNER JOIN utilizador u
                ON a.utilizador_id = u.id
            WHERE
                a.utilizador_id = ?
                OR EXISTS (
                    SELECT 1
                    FROM membro_clube mc
                    WHERE mc.clube_id = d.clube_id
                      AND mc.utilizador_id = ?
                      AND mc.ativo = TRUE
                      AND mc.papel IN ('admin', 'treinador', 'staff_medico')
                )
            ORDER BY a.data_inicio DESC
        `, [req.user.id, req.user.id]);

        return res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar atribuições:", error);

        return res.status(500).json({
            erro: "Erro ao consultar atribuições."
        });
    }
});

// ==========================================
// GET - Histórico de um dispositivo
// ==========================================

router.get("/device/:deviceId", async (req, res) => {
    try {
        const [dispositivos] = await db.query(`
            SELECT id, clube_id
            FROM dispositivo
            WHERE id = ?
        `, [req.params.deviceId]);

        if (dispositivos.length === 0) {
            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        const dispositivo = dispositivos[0];

        const podeConsultarClube = await verificarPapelClube(
            req.user.id,
            dispositivo.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        let rows;

        if (podeConsultarClube) {
            [rows] = await db.query(`
                SELECT
                    a.*,
                    u.nome AS utilizador_nome,
                    d.numero_serie
                FROM atribuicao_dispositivo a
                INNER JOIN utilizador u
                    ON a.utilizador_id = u.id
                INNER JOIN dispositivo d
                    ON a.dispositivo_id = d.id
                WHERE a.dispositivo_id = ?
                ORDER BY a.data_inicio DESC
            `, [req.params.deviceId]);

        } else {
            // O jogador só pode ver o seu próprio histórico.
            [rows] = await db.query(`
                SELECT
                    a.*,
                    u.nome AS utilizador_nome,
                    d.numero_serie
                FROM atribuicao_dispositivo a
                INNER JOIN utilizador u
                    ON a.utilizador_id = u.id
                INNER JOIN dispositivo d
                    ON a.dispositivo_id = d.id
                WHERE a.dispositivo_id = ?
                  AND a.utilizador_id = ?
                ORDER BY a.data_inicio DESC
            `, [req.params.deviceId, req.user.id]);
        }

        return res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar histórico:", error);

        return res.status(500).json({
            erro: "Erro ao consultar histórico."
        });
    }
});

// ==========================================
// GET - Atribuições de um utilizador
// ==========================================

router.get("/user/:userId", async (req, res) => {
    try {
        const userId = Number(req.params.userId);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                erro: "ID de utilizador inválido."
            });
        }

        const [rows] = await db.query(`
            SELECT
                a.*,
                d.numero_serie,
                d.mac_ble,
                d.estado,
                d.clube_id
            FROM atribuicao_dispositivo a
            INNER JOIN dispositivo d
                ON a.dispositivo_id = d.id
            WHERE a.utilizador_id = ?
              AND (
                  a.utilizador_id = ?
                  OR EXISTS (
                      SELECT 1
                      FROM membro_clube mc
                      WHERE mc.clube_id = d.clube_id
                        AND mc.utilizador_id = ?
                        AND mc.ativo = TRUE
                        AND mc.papel IN ('admin', 'treinador', 'staff_medico')
                  )
              )
            ORDER BY a.data_inicio DESC
        `, [userId, req.user.id, req.user.id]);

        return res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar dispositivos do utilizador:", error);

        return res.status(500).json({
            erro: "Erro ao consultar dispositivos do utilizador."
        });
    }
});

// ==========================================
// POST - Atribuir dispositivo a utilizador
// Apenas administradores
// ==========================================

router.post("/", async (req, res) => {
    const { dispositivo_id, utilizador_id, data_inicio } = req.body;

    if (!dispositivo_id || !utilizador_id) {
        return res.status(400).json({
            erro: "Os campos dispositivo_id e utilizador_id são obrigatórios."
        });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Bloquear o dispositivo durante a operação.
        // Evita duas atribuições simultâneas do mesmo dispositivo.
        const [dispositivos] = await connection.query(`
            SELECT id, clube_id
            FROM dispositivo
            WHERE id = ?
            FOR UPDATE
        `, [dispositivo_id]);

        if (dispositivos.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        const dispositivo = dispositivos[0];

        // 2. Confirmar que o utilizador é administrador do clube.
        const [admins] = await connection.query(`
            SELECT id
            FROM membro_clube
            WHERE utilizador_id = ?
              AND clube_id = ?
              AND papel = 'admin'
              AND ativo = TRUE
            LIMIT 1
        `, [req.user.id, dispositivo.clube_id]);

        if (admins.length === 0) {
            await connection.rollback();

            return res.status(403).json({
                erro: "Apenas um administrador do clube pode atribuir dispositivos."
            });
        }

        // 3. Confirmar que o destinatário pertence ao clube
        // e tem o papel de jogador.
        const [jogadores] = await connection.query(`
            SELECT id
            FROM membro_clube
            WHERE utilizador_id = ?
              AND clube_id = ?
              AND papel = 'jogador'
              AND ativo = TRUE
            LIMIT 1
        `, [utilizador_id, dispositivo.clube_id]);

        if (jogadores.length === 0) {
            await connection.rollback();

            return res.status(400).json({
                erro: "O utilizador não é um jogador ativo deste clube."
            });
        }

        // 4. Confirmar que o dispositivo não tem uma atribuição ativa.
        const [ativas] = await connection.query(`
            SELECT id
            FROM atribuicao_dispositivo
            WHERE dispositivo_id = ?
              AND data_fim IS NULL
            LIMIT 1
        `, [dispositivo_id]);

        if (ativas.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                erro: "Este dispositivo já está atribuído a um utilizador."
            });
        }

        // 5. Criar atribuição.
        const [result] = await connection.query(`
            INSERT INTO atribuicao_dispositivo (
                dispositivo_id,
                utilizador_id,
                data_inicio
            )
            VALUES (?, ?, ?)
        `, [
            dispositivo_id,
            utilizador_id,
            data_inicio || new Date()
        ]);

        await connection.commit();

        return res.status(201).json({
            mensagem: "Dispositivo atribuído com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        await connection.rollback();

        console.error("Erro ao atribuir dispositivo:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O dispositivo ou utilizador indicado não existe."
            });
        }

        return res.status(500).json({
            erro: "Erro ao atribuir dispositivo."
        });

    } finally {
        connection.release();
    }
});

// ==========================================
// PUT - Terminar atribuição
// Apenas administradores
// ==========================================

router.put("/:id/end", async (req, res) => {
    try {
        // 1. Obter atribuição e clube do dispositivo.
        const [atribuicoes] = await db.query(`
            SELECT
                a.id,
                a.data_fim,
                d.clube_id
            FROM atribuicao_dispositivo a
            INNER JOIN dispositivo d
                ON a.dispositivo_id = d.id
            WHERE a.id = ?
        `, [req.params.id]);

        if (atribuicoes.length === 0) {
            return res.status(404).json({
                erro: "Atribuição não encontrada."
            });
        }

        const atribuicao = atribuicoes[0];

        if (atribuicao.data_fim !== null) {
            return res.status(404).json({
                erro: "Esta atribuição já foi terminada."
            });
        }

        // 2. Confirmar que é administrador do clube.
        const podeTerminar = await verificarPapelClube(
            req.user.id,
            atribuicao.clube_id,
            ["admin"]
        );

        if (!podeTerminar) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode terminar atribuições."
            });
        }

        // 3. Terminar atribuição.
        const dataFim = req.body.data_fim || new Date();

        const [result] = await db.query(`
            UPDATE atribuicao_dispositivo
            SET data_fim = ?
            WHERE id = ?
              AND data_fim IS NULL
        `, [dataFim, req.params.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Atribuição não encontrada ou já terminada."
            });
        }

        return res.json({
            mensagem: "Atribuição terminada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao terminar atribuição:", error);

        return res.status(500).json({
            erro: "Erro ao terminar atribuição."
        });
    }
});

module.exports = router;
