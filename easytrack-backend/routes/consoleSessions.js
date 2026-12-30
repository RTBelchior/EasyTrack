
const express = require("express");
const router = express.Router();
const db = require("../config/database");
const consoleAuthMiddleware = require("../middleware/consoleAuthMiddleware");

// Todas as rotas deste ficheiro exigem autenticação da consola
router.use(consoleAuthMiddleware);

// ==========================================
// GET - Consultar sessão ativa da consola
// ==========================================

router.get("/active", async (req, res) => {
    try {
        const consolaId = req.consola.id;
        const clubeId = req.consola.clube_id;

        const [rows] = await db.query(`
            SELECT
                s.id AS sessao_id,
                s.tipo,
                s.inicio,
                s.equipa_id
            FROM sessao s
            LEFT JOIN equipa e
                ON e.id = s.equipa_id
            WHERE s.consola_id = ?
              AND s.fim IS NULL
              AND (
                    s.utilizador_id IS NOT NULL
                    OR e.clube_id = ?
              )
            ORDER BY s.inicio DESC
            LIMIT 1
        `, [consolaId, clubeId]);

        // Atualizar última comunicação da consola
        await db.query(`
            UPDATE consola
            SET ultima_comunicacao = NOW()
            WHERE id = ?
        `, [consolaId]);

        if (rows.length === 0) {
            return res.json({
                sessao_ativa: false
            });
        }

        return res.json({
            sessao_ativa: true,
            sessao: rows[0]
        });

    } catch (error) {
        console.error("Erro ao consultar sessão da consola:", error);

        return res.status(500).json({
            erro: "Erro ao consultar sessão ativa."
        });
    }
});

module.exports = router;
