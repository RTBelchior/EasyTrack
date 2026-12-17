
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
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                erro: "Email e palavra-passe são obrigatórios."
            });
        }

        const [users] = await db.query(
            `SELECT id, nome, email, password_hash
             FROM utilizador
             WHERE email = ?`,
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                erro: "Email ou palavra-passe incorretos."
            });
        }

        const user = users[0];

        const passwordValida = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordValida) {
            return res.status(401).json({
                erro: "Email ou palavra-passe incorretos."
            });
        }

        // Gerar token JWT
        const token = jwt.sign(
            {
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                subject: String(user.id),
                expiresIn: process.env.JWT_EXPIRES_IN || "8h"
            }
        );

        res.status(200).json({
            mensagem: "Autenticação efetuada com sucesso.",
            token: token,
            tipo: "Bearer",
            expires_in: process.env.JWT_EXPIRES_IN || "8h",
            utilizador: {
                id: user.id,
                nome: user.nome,
                email: user.email
            }
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            erro: "Erro ao iniciar sessão."
        });
    }
});

module.exports = router;
