
const express = require("express");
const router = express.Router();
const db = require("../config/database");

const metricasPermitidas = ["fc", "spo2", "velocidade", "bateria"];
const operadoresPermitidos = ["maior_que", "menor_que"];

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
            ORDER BY ac.id DESC
        `);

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

        if (rows.length === 0) {
            return res.status(404).json({
                erro: "Configuração de alerta não encontrada."
            });
        }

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

        if (!metricasPermitidas.includes(metrica)) {
            return res.status(400).json({
                erro: "Métrica inválida. Usa fc, spo2, velocidade ou bateria."
            });
        }

        if (!operadoresPermitidos.includes(operador)) {
            return res.status(400).json({
                erro: "Operador inválido. Usa maior_que ou menor_que."
            });
        }

        if (!Number.isFinite(Number(valor_limite))) {
            return res.status(400).json({
                erro: "O valor_limite tem de ser numérico."
            });
        }

        // Tem de existir exatamente um destinatário:
        // utilizador OU equipa.
        const temUtilizador = utilizador_id !== undefined &&
            utilizador_id !== null;
        const temEquipa = equipa_id !== undefined &&
            equipa_id !== null;

        if (temUtilizador === temEquipa) {
            return res.status(400).json({
                erro: "Indica apenas um utilizador_id ou um equipa_id."
            });
        }

        const [result] = await db.query(`
            INSERT INTO alerta_configuracao
                (equipa_id, utilizador_id, metrica,
                 operador, valor_limite, ativo)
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
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const camposPermitidos = [
            "equipa_id",
            "utilizador_id",
            "metrica",
            "operador",
            "valor_limite",
            "ativo"
        ];

        const campos = [];
        const valores = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                if (campo === "metrica" &&
                    !metricasPermitidas.includes(req.body[campo])) {
                    return res.status(400).json({
                        erro: "Métrica inválida."
                    });
                }

                if (campo === "operador" &&
                    !operadoresPermitidos.includes(req.body[campo])) {
                    return res.status(400).json({
                        erro: "Operador inválido."
                    });
                }

                if (campo === "valor_limite" &&
                    !Number.isFinite(Number(req.body[campo]))) {
                    return res.status(400).json({
                        erro: "O valor_limite tem de ser numérico."
                    });
                }

                campos.push(`${campo} = ?`);
                valores.push(req.body[campo]);
            }
        }

        if (campos.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        valores.push(req.params.id);

        const [result] = await db.query(
            `UPDATE alerta_configuracao
             SET ${campos.join(", ")}
             WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM alerta_configuracao WHERE id = ?",
                [req.params.id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Configuração de alerta não encontrada."
                });
            }
        }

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
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.query(
            "DELETE FROM alerta_configuracao WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Configuração não encontrada."
            });
        }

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
