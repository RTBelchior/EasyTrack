
const express = require("express");
const router = express.Router();
const db = require("../config/database");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ==========================================
// POST - Login com JWT
// ==========================================

router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body || {};

        // Validar campos obrigatórios
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                erro: "Email e palavra-passe são obrigatórios."
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        // Validar formato do email
        const formatoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!formatoEmail.test(emailNormalizado)) {
            return res.status(400).json({
                erro: "Formato de email inválido."
            });
        }

        // Verificar configuração JWT
        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET não está definido.");

            return res.status(500).json({
                erro: "Erro na configuração de autenticação."
            });
        }

        // Procurar utilizador
        const [users] = await db.query(
            `SELECT id, nome, email, password_hash
             FROM utilizador
             WHERE email = ?
             LIMIT 1`,
            [emailNormalizado]
        );

        if (users.length === 0) {
            return res.status(401).json({
                erro: "Email ou palavra-passe incorretos."
            });
        }

        const user = users[0];

        // Validar hash da password
        if (
            typeof user.password_hash !== "string" ||
            !user.password_hash
        ) {
            console.error("Hash de password inválido para o utilizador:", user.id);

            return res.status(500).json({
                erro: "Não foi possível validar as credenciais."
            });
        }

        // Comparar palavra-passe
        const passwordValida = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValida) {
            return res.status(401).json({
                erro: "Email ou palavra-passe incorretos."
            });
        }

        // Validar ID
        if (!Number.isSafeInteger(Number(user.id)) || Number(user.id) <= 0) {
            return res.status(500).json({
                erro: "Dados do utilizador inválidos."
            });
        }

        // Gerar token JWT
        const expiresIn = process.env.JWT_EXPIRES_IN || "8h";

        const token = jwt.sign(
            {
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                subject: String(user.id),
                expiresIn
            }
        );

        // Resposta de sucesso
        return res.status(200).json({
            mensagem: "Autenticação efetuada com sucesso.",
            token,
            tipo: "Bearer",
            expires_in: expiresIn,
            utilizador: {
                id: user.id,
                nome: user.nome,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Erro no login:", error);

        return res.status(500).json({
            erro: "Erro ao iniciar sessão."
        });
    }
});

module.exports = router;
