
const db = require("../config/database");
const bcrypt = require("bcryptjs");

async function consoleAuthMiddleware(req, res, next) {
    try {
        const token = req.headers["x-console-token"];

        if (!token) {
            return res.status(401).json({
                erro: "Token da consola não fornecido."
            });
        }

        // Obter todas as consolas com token registado
        const [consolas] = await db.query(`
            SELECT id, clube_id, numero_serie, token_hash
            FROM consola
            WHERE token_hash IS NOT NULL
        `);

        let consolaAutenticada = null;

        for (const consola of consolas) {
            const tokenValido = await bcrypt.compare(
                token,
                consola.token_hash
            );

            if (tokenValido) {
                consolaAutenticada = consola;
                break;
            }
        }

        if (!consolaAutenticada) {
            return res.status(401).json({
                erro: "Token da consola inválido."
            });
        }

        req.consola = {
            id: consolaAutenticada.id,
            clube_id: consolaAutenticada.clube_id,
            numero_serie: consolaAutenticada.numero_serie
        };

        next();

    } catch (error) {
        console.error("Erro na autenticação da consola:", error);

        return res.status(500).json({
            erro: "Erro ao autenticar a consola."
        });
    }
}

module.exports = consoleAuthMiddleware;
