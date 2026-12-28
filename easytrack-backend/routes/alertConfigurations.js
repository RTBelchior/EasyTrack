
const express = require("express");
const router = express.Router();
const db = require("../config/database");

const metricasPermitidas = ["fc", "spo2", "velocidade", "bateria"];
const operadoresPermitidos = ["maior_que", "menor_que"];
const papeisGestao = ["admin", "treinador", "staff_medico"];

// ==========================================
// Verificar acesso a uma equipa
// ==========================================
async function verificarAcessoEquipa(utilizadorId, equipaId, papeis) {
    const [rows] = await db.query(`
        SELECT mc.id
        FROM membro_clube mc
        INNER JOIN equipa e ON e.clube_id = mc.clube_id
        WHERE mc.utilizador_id = ?
          AND e.id = ?
          AND mc.ativo = TRUE
          AND mc.papel IN (?)
    `, [utilizadorId, equipaId, papeis]);

    return rows.length > 0;
}

// ==========================================
// Verificar acesso aos dados de um utilizador
// ==========================================
async function verificarAcessoUtilizador(
    utilizadorId,
    utilizadorAlvoId,
    papeis
) {
    // O próprio utilizador pode consultar os seus dados.
    if (Number(utilizadorId) === Number(utilizadorAlvoId)) {
        return true;
    }

    // Para consultar/gerir outra pessoa, é necessário
    // partilhar um clube com um dos papéis autorizados.
    const [rows] = await db.query(`
        SELECT mc.id
        FROM membro_clube mc
        INNER JOIN membro_clube alvo
            ON alvo.clube_id = mc.clube_id
        WHERE mc.utilizador_id = ?
          AND alvo.utilizador_id = ?
          AND mc.ativo = TRUE
          AND alvo.ativo = TRUE
          AND mc.papel IN (?)
        LIMIT 1
    `, [utilizadorId, utilizadorAlvoId, papeis]);

    return rows.length > 0;
}

// ==========================================
// Obter configuração por ID
// ==========================================
async function obterConfiguracao(id) {
    const [rows] = await db.query(`
        SELECT *
        FROM alerta_configuracao
        WHERE id = ?
    `, [id]);

    return rows.length > 0 ? rows[0] : null;
}

// ==========================================
// Verificar acesso a uma configuração
// ==========================================
async function verificarAcessoConfiguracao(
    utilizadorId,
    configuracao,
    apenasConsulta = false
) {
    if (configuracao.equipa_id !== null) {
        return verificarAcessoEquipa(
            utilizadorId,
            configuracao.equipa_id,
            papeisGestao
        );
    }

    if (configuracao.utilizador_id !== null) {
        if (Number(utilizadorId) === Number(configuracao.utilizador_id)) {
            return true;
        }

        return verificarAcessoUtilizador(
            utilizadorId,
            configuracao.utilizador_id,
            papeisGestao
        );
    }

    return false;
}

// ==========================================
// Validar configuração
// ==========================================
function validarConfiguracao(dados) {
    if (dados.metrica !== undefined &&
        !metricasPermitidas.includes(dados.metrica)) {
        return "Métrica inválida. Usa fc, spo2, velocidade ou bateria.";
    }

    if (dados.operador !== undefined &&
        !operadoresPermitidos.includes(dados.operador)) {
        return "Operador inválido. Usa maior_que ou menor_que.";
    }

    if (dados.valor_limite !== undefined &&
        (dados.valor_limite === null ||
         dados.valor_limite === "" ||
         !Number.isFinite(Number(dados.valor_limite)))) {
        return "O valor_limite tem de ser numérico.";
    }

    if (dados.ativo !== undefined &&
        typeof dados.ativo !== "boolean" &&
        dados.ativo !== 0 &&
        dados.ativo !== 1) {
        return "O campo ativo tem de ser verdadeiro ou falso.";
    }

    return null;
}

// ==========================================
// GET - Listar configurações de alertas
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                ac.*,
                u.nome AS utilizador_nome,
                e.nome AS equipa_nome
            FROM alerta_configuracao ac
            LEFT JOIN utilizador u ON ac.utilizador_id = u.id
            LEFT JOIN equipa e ON ac.equipa_id = e.id
            WHERE
                (
                    ac.utilizador_id = ?
                )
                OR
                (
                    ac.equipa_id IS NOT NULL
                    AND EXISTS (
                        SELECT 1
                        FROM membro_clube mc
                        INNER JOIN equipa eq
                            ON eq.clube_id = mc.clube_id
                        WHERE mc.utilizador_id = ?
                          AND eq.id = ac.equipa_id
                          AND mc.ativo = TRUE
                          AND mc.papel IN (
                              'admin',
                              'treinador',
                              'staff_medico'
                          )
                    )
                )
                OR
                (
                    ac.utilizador_id IS NOT NULL
                    AND EXISTS (
                        SELECT 1
                        FROM membro_clube mc
                        INNER JOIN membro_clube alvo
                            ON alvo.clube_id = mc.clube_id
                        WHERE mc.utilizador_id = ?
                          AND alvo.utilizador_id = ac.utilizador_id
                          AND mc.ativo = TRUE
                          AND alvo.ativo = TRUE
                          AND mc.papel IN (
                              'admin',
                              'treinador',
                              'staff_medico'
                          )
                    )
                )
            ORDER BY ac.id DESC
        `, [req.user.id, req.user.id, req.user.id]);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar configurações:", error);
        res.status(500).json({
            erro: "Erro ao consultar configurações de alertas."
        });
    }
});

// ==========================================
// GET - Consultar configuração por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const configuracao = await obterConfiguracao(req.params.id);

        if (!configuracao) {
            return res.status(404).json({
                erro: "Configuração de alerta não encontrada."
            });
        }

        const autorizado = await verificarAcessoConfiguracao(
            req.user.id,
            configuracao
        );

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para consultar esta configuração."
            });
        }

        const [rows] = await db.query(`
            SELECT
                ac.*,
                u.nome AS utilizador_nome,
                e.nome AS equipa_nome
            FROM alerta_configuracao ac
            LEFT JOIN utilizador u ON ac.utilizador_id = u.id
            LEFT JOIN equipa e ON ac.equipa_id = e.id
            WHERE ac.id = ?
        `, [req.params.id]);

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar configuração:", error);
        res.status(500).json({
            erro: "Erro ao consultar configuração."
        });
    }
});

// ==========================================
// POST - Criar configuração de alerta
// Admin, treinador e staff médico
// ==========================================
router.post("/", async (req, res) => {
    try {
        const {
            equipa_id,
            utilizador_id,
            metrica,
            operador,
            valor_limite,
            ativo
        } = req.body;

        if (!metrica || !operador || valor_limite === undefined) {
            return res.status(400).json({
                erro: "Os campos metrica, operador e valor_limite são obrigatórios."
            });
        }

        const erroValidacao = validarConfiguracao({
            metrica,
            operador,
            valor_limite,
            ativo
        });

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        const temUtilizador = utilizador_id !== undefined &&
            utilizador_id !== null;

        const temEquipa = equipa_id !== undefined &&
            equipa_id !== null;

        if (temUtilizador === temEquipa) {
            return res.status(400).json({
                erro: "Indica apenas um utilizador_id ou um equipa_id."
            });
        }

        let autorizado = false;

        if (temEquipa) {
            autorizado = await verificarAcessoEquipa(
                req.user.id,
                equipa_id,
                papeisGestao
            );
        } else {
            autorizado = await verificarAcessoUtilizador(
                req.user.id,
                utilizador_id,
                papeisGestao
            );
        }

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para criar uma configuração para este destinatário."
            });
        }

        const [result] = await db.query(`
            INSERT INTO alerta_configuracao (
                equipa_id,
                utilizador_id,
                metrica,
                operador,
                valor_limite,
                ativo
            )
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            temEquipa ? equipa_id : null,
            temUtilizador ? utilizador_id : null,
            metrica,
            operador,
            Number(valor_limite),
            ativo !== undefined ? ativo : true
        ]);

        res.status(201).json({
            mensagem: "Configuração de alerta criada com sucesso.",
            id: result.insertId
        });

    } catch (error) {
        console.error("Erro ao criar configuração:", error);

        if (error.code === "ER_NO_REFERENCED_ROW_2") {
            return res.status(400).json({
                erro: "O utilizador ou equipa indicado não existe."
            });
        }

        res.status(500).json({
            erro: "Erro ao criar configuração de alerta."
        });
    }
});

// ==========================================
// PUT - Atualizar configuração
// Admin, treinador e staff médico
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const configuracao = await obterConfiguracao(req.params.id);

        if (!configuracao) {
            return res.status(404).json({
                erro: "Configuração de alerta não encontrada."
            });
        }

        const camposPermitidos = [
            "equipa_id",
            "utilizador_id",
            "metrica",
            "operador",
            "valor_limite",
            "ativo"
        ];

        const dados = {};

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                dados[campo] = req.body[campo];
            }
        }

        if (Object.keys(dados).length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        const erroValidacao = validarConfiguracao(dados);

        if (erroValidacao) {
            return res.status(400).json({
                erro: erroValidacao
            });
        }

        // Determinar o destinatário final da configuração.
        const novoEquipaId = dados.equipa_id !== undefined
            ? dados.equipa_id
            : configuracao.equipa_id;

        const novoUtilizadorId = dados.utilizador_id !== undefined
            ? dados.utilizador_id
            : configuracao.utilizador_id;

        if ((novoEquipaId !== null && novoEquipaId !== undefined) ===
            (novoUtilizadorId !== null && novoUtilizadorId !== undefined)) {
            return res.status(400).json({
                erro: "A configuração deve estar associada a uma equipa OU a um utilizador."
            });
        }

        let autorizado = false;

        if (novoEquipaId !== null && novoEquipaId !== undefined) {
            autorizado = await verificarAcessoEquipa(
                req.user.id,
                novoEquipaId,
                papeisGestao
            );
        } else {
            autorizado = await verificarAcessoUtilizador(
                req.user.id,
                novoUtilizadorId,
                papeisGestao
            );
        }

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para atualizar esta configuração ou alterar o seu destinatário."
            });
        }

        const campos = [];
        const valores = [];

        for (const campo of camposPermitidos) {
            if (dados[campo] !== undefined) {
                campos.push(`${campo} = ?`);
                valores.push(
                    campo === "valor_limite"
                        ? Number(dados[campo])
                        : dados[campo]
                );
            }
        }

        valores.push(req.params.id);

        await db.query(`
            UPDATE alerta_configuracao
            SET ${campos.join(", ")}
            WHERE id = ?
        `, valores);

        res.json({
            mensagem: "Configuração atualizada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao atualizar configuração:", error);
        res.status(500).json({
            erro: "Erro ao atualizar configuração."
        });
    }
});

// ==========================================
// DELETE - Eliminar configuração
// Apenas admin
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const configuracao = await obterConfiguracao(req.params.id);

        if (!configuracao) {
            return res.status(404).json({
                erro: "Configuração de alerta não encontrada."
            });
        }

        let autorizado = false;

        if (configuracao.equipa_id !== null) {
            autorizado = await verificarAcessoEquipa(
                req.user.id,
                configuracao.equipa_id,
                ["admin"]
            );
        } else {
            autorizado = await verificarAcessoUtilizador(
                req.user.id,
                configuracao.utilizador_id,
                ["admin"]
            );
        }

        if (!autorizado) {
            return res.status(403).json({
                erro: "Não tem permissão para eliminar esta configuração."
            });
        }

        await db.query(
            "DELETE FROM alerta_configuracao WHERE id = ?",
            [req.params.id]
        );

        res.json({
            mensagem: "Configuração eliminada com sucesso."
        });

    } catch (error) {
        console.error("Erro ao eliminar configuração:", error);
        res.status(500).json({
            erro: "Erro ao eliminar configuração."
        });
    }
});

module.exports = router;
