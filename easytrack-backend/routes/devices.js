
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
// FUNÇÃO - Obter dispositivo
// ==========================================

async function obterDispositivo(id) {
    const [rows] = await db.query(`
        SELECT *
        FROM dispositivo
        WHERE id = ?
    `, [id]);

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// GET - Listar dispositivos
// ==========================================

router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT DISTINCT
                d.*,
                c.nome AS clube_nome
            FROM dispositivo d
            LEFT JOIN clube c
                ON d.clube_id = c.id
            LEFT JOIN membro_clube mc
                ON mc.clube_id = d.clube_id
               AND mc.utilizador_id = ?
               AND mc.ativo = TRUE
            LEFT JOIN atribuicao_dispositivo ad
                ON ad.dispositivo_id = d.id
               AND ad.utilizador_id = ?
               AND ad.data_fim IS NULL
            WHERE
                mc.papel IN ('admin', 'treinador', 'staff_medico')
                OR ad.id IS NOT NULL
            ORDER BY d.id DESC
        `, [req.user.id, req.user.id]);

        return res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar dispositivos:", error);

        return res.status(500).json({
            erro: "Erro ao consultar dispositivos."
        });
    }
});

// ==========================================
// GET - Consultar dispositivo por ID
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const dispositivo = await obterDispositivo(req.params.id);

        if (!dispositivo) {
            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        // Admin, treinador e staff médico podem consultar
        // dispositivos do seu clube.
        const podeConsultarClube = await verificarPapelClube(
            req.user.id,
            dispositivo.clube_id,
            ["admin", "treinador", "staff_medico"]
        );

        // O jogador só pode consultar um dispositivo
        // que lhe esteja atualmente atribuído.
        const [atribuicoes] = await db.query(`
            SELECT id
            FROM atribuicao_dispositivo
            WHERE dispositivo_id = ?
              AND utilizador_id = ?
              AND data_fim IS NULL
            LIMIT 1
        `, [dispositivo.id, req.user.id]);

        if (!podeConsultarClube && atribuicoes.length === 0) {
            return res.status(403).json({
                erro: "Não tens permissão para consultar este dispositivo."
            });
        }

        const [rows] = await db.query(`
            SELECT
                d.*,
                c.nome AS clube_nome
            FROM dispositivo d
            LEFT JOIN clube c ON d.clube_id = c.id
            WHERE d.id = ?
        `, [req.params.id]);

        return res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar dispositivo:", error);

        return res.status(500).json({
            erro: "Erro ao consultar dispositivo."
        });
    }
});

// ==========================================
// POST - Registar dispositivo
// Apenas administradores
// ==========================================

router.post("/", async (req, res) => {
    try {
        const {
            numero_serie,
            mac_ble,
            endereco_zigbee,
            versao_firmware,
            clube_id,
            estado
        } = req.body;

        if (!numero_serie || !numero_serie.trim()) {
            return res.status(400).json({
                erro: "O número de série é obrigatório."
            });
        }

        if (!clube_id) {
            return res.status(400).json({
                erro: "O clube_id é obrigatório."
            });
        }

        const podeGerir = await verificarPapelClube(
            req.user.id,
            clube_id,
            ["admin"]
        );

        if (!podeGerir) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode registar dispositivos."
            });
        }

        const estadosPermitidos = [
            "ativo",
            "em_manutencao",
            "perdido"
        ];

        if (estado && !estadosPermitidos.includes(estado)) {
            return res.status(400).json({
                erro: "Estado inválido."
            });
        }

        const [result] = await db.query(`
            INSERT INTO dispositivo (
                numero_serie,
                mac_ble,
                endereco_zigbee,
                versao_firmware,
                clube_id,
                estado
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            numero_serie.trim(),
            mac_ble || null,
            endereco_zigbee || null,
            versao_firmware || null,
            clube_id,
            estado || "ativo"
        ]);

        return res.status(201).json({
            mensagem: "Dispositivo registado com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao registar dispositivo:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe um dispositivo com esse número de série."
            });
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O clube indicado não existe."
            });
        }

        return res.status(500).json({
            erro: "Erro ao registar dispositivo."
        });
    }
});

// ==========================================
// PUT - Atualizar dispositivo
// Apenas administradores
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const dispositivo = await obterDispositivo(req.params.id);

        if (!dispositivo) {
            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        const podeGerirAtual = await verificarPapelClube(
            req.user.id,
            dispositivo.clube_id,
            ["admin"]
        );

        if (!podeGerirAtual) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode atualizar este dispositivo."
            });
        }

        const camposPermitidos = [
            "numero_serie",
            "mac_ble",
            "endereco_zigbee",
            "versao_firmware",
            "clube_id",
            "estado"
        ];

        const estadosPermitidos = [
            "ativo",
            "em_manutencao",
            "perdido"
        ];

        const campos = [];
        const valores = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                if (
                    campo === "estado" &&
                    !estadosPermitidos.includes(req.body[campo])
                ) {
                    return res.status(400).json({
                        erro: "Estado inválido."
                    });
                }

                if (
                    campo === "numero_serie" &&
                    (
                        typeof req.body[campo] !== "string" ||
                        !req.body[campo].trim()
                    )
                ) {
                    return res.status(400).json({
                        erro: "O número de série é inválido."
                    });
                }

                campos.push(`${campo} = ?`);

                valores.push(
                    campo === "numero_serie"
                        ? req.body[campo].trim()
                        : req.body[campo]
                );
            }
        }

        if (campos.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        // Se o dispositivo mudar de clube, o administrador
        // também tem de pertencer ao clube de destino.
        if (req.body.clube_id !== undefined) {
            if (!req.body.clube_id) {
                return res.status(400).json({
                    erro: "O dispositivo tem de estar associado a um clube."
                });
            }

            const podeGerirDestino = await verificarPapelClube(
                req.user.id,
                req.body.clube_id,
                ["admin"]
            );

            if (!podeGerirDestino) {
                return res.status(403).json({
                    erro: "Não tens permissão para transferir o dispositivo para esse clube."
                });
            }
        }

        valores.push(req.params.id);

        const [result] = await db.query(
            `UPDATE dispositivo
             SET ${campos.join(", ")}
             WHERE id = ?`,
            valores
        );

        return res.json({
            mensagem: "Dispositivo atualizado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar dispositivo:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe um dispositivo com esse número de série."
            });
        }

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O clube indicado não existe."
            });
        }

        return res.status(500).json({
            erro: "Erro ao atualizar dispositivo."
        });
    }
});

// ==========================================
// DELETE - Eliminar dispositivo
// Apenas administradores
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        const dispositivo = await obterDispositivo(req.params.id);

        if (!dispositivo) {
            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        const podeEliminar = await verificarPapelClube(
            req.user.id,
            dispositivo.clube_id,
            ["admin"]
        );

        if (!podeEliminar) {
            return res.status(403).json({
                erro: "Apenas um administrador do clube pode eliminar dispositivos."
            });
        }

        const [result] = await db.query(
            "DELETE FROM dispositivo WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        return res.json({
            mensagem: "Dispositivo eliminado com sucesso."
        });

    } catch (error) {
        console.error("Erro ao eliminar dispositivo:", error);

        return res.status(500).json({
            erro: "Erro ao eliminar dispositivo."
        });
    }
});

module.exports = router;
