
const express = require("express");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - Listar dispositivos
// ==========================================
router.get("/", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                d.*,
                c.nome AS clube_nome
            FROM dispositivo d
            LEFT JOIN clube c ON d.clube_id = c.id
            ORDER BY d.id DESC
        `);

        res.json(rows);

    } catch (error) {
        console.error("Erro ao consultar dispositivos:", error);
        res.status(500).json({ erro: "Erro ao consultar dispositivos." });
    }
});

// ==========================================
// GET - Consultar dispositivo por ID
// ==========================================
router.get("/:id", async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                d.*,
                c.nome AS clube_nome
            FROM dispositivo d
            LEFT JOIN clube c ON d.clube_id = c.id
            WHERE d.id = ?
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({ erro: "Dispositivo não encontrado." });
        }

        res.json(rows[0]);

    } catch (error) {
        console.error("Erro ao consultar dispositivo:", error);
        res.status(500).json({ erro: "Erro ao consultar dispositivo." });
    }
});

// ==========================================
// POST - Registar dispositivo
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

        const estadosPermitidos = ["ativo", "em_manutencao", "perdido"];

        if (estado && !estadosPermitidos.includes(estado)) {
            return res.status(400).json({
                erro: "Estado inválido."
            });
        }

        const [result] = await db.query(`
            INSERT INTO dispositivo
                (numero_serie, mac_ble, endereco_zigbee,
                 versao_firmware, clube_id, estado)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            numero_serie.trim(),
            mac_ble || null,
            endereco_zigbee || null,
            versao_firmware || null,
            clube_id || null,
            estado || "ativo"
        ]);

        res.status(201).json({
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

        res.status(500).json({ erro: "Erro ao registar dispositivo." });
    }
});

// ==========================================
// PUT - Atualizar dispositivo
// ==========================================
router.put("/:id", async (req, res) => {
    try {
        const camposPermitidos = [
            "numero_serie",
            "mac_ble",
            "endereco_zigbee",
            "versao_firmware",
            "clube_id",
            "estado"
        ];

        const estadosPermitidos = ["ativo", "em_manutencao", "perdido"];
        const campos = [];
        const valores = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                if (campo === "estado" &&
                    !estadosPermitidos.includes(req.body[campo])) {
                    return res.status(400).json({ erro: "Estado inválido." });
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
            `UPDATE dispositivo SET ${campos.join(", ")} WHERE id = ?`,
            valores
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT id FROM dispositivo WHERE id = ?",
                [req.params.id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    erro: "Dispositivo não encontrado."
                });
            }
        }

        res.json({ mensagem: "Dispositivo atualizado com sucesso." });

    } catch (error) {
        console.error("Erro ao atualizar dispositivo:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe um dispositivo com esse número de série."
            });
        }

        res.status(500).json({ erro: "Erro ao atualizar dispositivo." });
    }
});

// ==========================================
// DELETE - Eliminar dispositivo
// ==========================================
router.delete("/:id", async (req, res) => {
    try {
        const [result] = await db.query(
            "DELETE FROM dispositivo WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                erro: "Dispositivo não encontrado."
            });
        }

        res.json({ mensagem: "Dispositivo eliminado com sucesso." });

    } catch (error) {
        console.error("Erro ao eliminar dispositivo:", error);
        res.status(500).json({ erro: "Erro ao eliminar dispositivo." });
    }
});

module.exports = router;
