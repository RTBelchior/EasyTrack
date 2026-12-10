
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const db = require("../config/database");

// ==========================================
// GET - CONSULTAR TODOS OS UTILIZADORES
// ==========================================

router.get("/", async (req, res) => {
    try {
        const [utilizadores] = await db.execute(`
            SELECT
                id,
                nome,
                email,
                data_nascimento,
                sexo,
                altura_cm,
                peso_kg,
                fc_max,
                criado_em
            FROM utilizador
            ORDER BY id
        `);

        res.json({
            total: utilizadores.length,
            utilizadores
        });

    } catch (error) {
        console.error("Erro ao consultar utilizadores:", error.message);
        res.status(500).json({ erro: "Erro ao consultar utilizadores." });
    }
});

// ==========================================
// GET - CONSULTAR UM UTILIZADOR
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                erro: "ID inválido."
            });
        }

        const [resultados] = await db.execute(`
            SELECT
                id,
                nome,
                email,
                data_nascimento,
                sexo,
                altura_cm,
                peso_kg,
                fc_max,
                criado_em
            FROM utilizador
            WHERE id = ?
        `, [id]);

        if (resultados.length === 0) {
            return res.status(404).json({
                erro: "Utilizador não encontrado."
            });
        }

        res.json(resultados[0]);

    } catch (error) {
        console.error("Erro ao consultar utilizador:", error.message);
        res.status(500).json({ erro: "Erro ao consultar utilizador." });
    }
});

// ==========================================
// POST - REGISTAR UTILIZADOR
// ==========================================

router.post("/", async (req, res) => {
    try {
        const {
            nome,
            email,
            password,
            data_nascimento,
            sexo,
            altura_cm,
            peso_kg,
            fc_max
        } = req.body;

        if (
            typeof nome !== "string" || !nome.trim() ||
            typeof email !== "string" || !email.trim() ||
            typeof password !== "string" || password.length < 8
        ) {
            return res.status(400).json({
                erro: "Nome, email e palavra-passe (mínimo 8 caracteres) são obrigatórios."
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const passwordHash = await bcrypt.hash(password, 12);

        const [resultado] = await db.execute(`
            INSERT INTO utilizador (
                nome,
                email,
                password_hash,
                data_nascimento,
                sexo,
                altura_cm,
                peso_kg,
                fc_max
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            nome.trim(),
            emailNormalizado,
            passwordHash,
            data_nascimento || null,
            sexo || null,
            altura_cm ?? null,
            peso_kg ?? null,
            fc_max ?? null
        ]);

        res.status(201).json({
            mensagem: "Utilizador registado com sucesso!",
            utilizador_id: resultado.insertId
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Já existe um utilizador com este email."
            });
        }

        console.error("Erro ao registar utilizador:", error.message);
        res.status(500).json({ erro: "Erro ao registar utilizador." });
    }
});

// ==========================================
// PUT - ATUALIZAR UTILIZADOR
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: "ID inválido." });
        }

        const camposPermitidos = [
            "nome",
            "email",
            "data_nascimento",
            "sexo",
            "altura_cm",
            "peso_kg",
            "fc_max"
        ];

        const atualizacoes = [];

        for (const campo of camposPermitidos) {
            if (req.body[campo] !== undefined) {
                atualizacoes.push([
                    campo,
                    campo === "email"
                        ? String(req.body[campo]).trim().toLowerCase()
                        : req.body[campo]
                ]);
            }
        }

        if (req.body.password !== undefined) {
            if (
                typeof req.body.password !== "string" ||
                req.body.password.length < 8
            ) {
                return res.status(400).json({
                    erro: "A nova palavra-passe deve ter pelo menos 8 caracteres."
                });
            }

            const hash = await bcrypt.hash(req.body.password, 12);
            atualizacoes.push(["password_hash", hash]);
        }

        if (atualizacoes.length === 0) {
            return res.status(400).json({
                erro: "Não foram enviados campos para atualizar."
            });
        }

        const [existente] = await db.execute(
            "SELECT id FROM utilizador WHERE id = ?",
            [id]
        );

        if (existente.length === 0) {
            return res.status(404).json({
                erro: "Utilizador não encontrado."
            });
        }

        const setSQL = atualizacoes
            .map(([campo]) => `\`${campo}\` = ?`)
            .join(", ");

        const valores = atualizacoes.map(([, valor]) => valor);

        await db.execute(
            `UPDATE utilizador SET ${setSQL} WHERE id = ?`,
            [...valores, id]
        );

        res.json({
            mensagem: "Utilizador atualizado com sucesso!"
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                erro: "Este email já está a ser utilizado."
            });
        }

        console.error("Erro ao atualizar utilizador:", error.message);
        res.status(500).json({ erro: "Erro ao atualizar utilizador." });
    }
});

// ==========================================
// DELETE - ELIMINAR UTILIZADOR
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: "ID inválido." });
        }

        const [resultado] = await db.execute(
            "DELETE FROM utilizador WHERE id = ?",
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({
                erro: "Utilizador não encontrado."
            });
        }

        res.json({
            mensagem: "Utilizador eliminado com sucesso!"
        });

    } catch (error) {
        console.error("Erro ao eliminar utilizador:", error.message);
        res.status(500).json({ erro: "Erro ao eliminar utilizador." });
    }
});

module.exports = router;
