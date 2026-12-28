
const db = require("../config/database");

const PAPEIS_VALIDOS = [
    "admin",
    "treinador",
    "staff_medico",
    "jogador"
];

function authorizeClubRoles(...rolesPermitidos) {
    return async (req, res, next) => {
        try {
            // Confirmar autenticação
            if (!req.user || !req.user.id) {
                return res.status(401).json({
                    erro: "Utilizador não autenticado."
                });
            }

            // Validar papéis permitidos
            if (
                rolesPermitidos.length === 0 ||
                rolesPermitidos.some(
                    papel => !PAPEIS_VALIDOS.includes(papel)
                )
            ) {
                return res.status(500).json({
                    erro: "Configuração de permissões inválida."
                });
            }

            let clubeId =
                req.params.clubeId ||
                req.body.clube_id ||
                req.query.clube_id;

            // Identificar clube através de uma equipa
            if (
                !clubeId &&
                req.params.id &&
                req.resourceType === "equipa"
            ) {
                const [equipas] = await db.query(
                    "SELECT clube_id FROM equipa WHERE id = ?",
                    [req.params.id]
                );

                if (equipas.length === 0) {
                    return res.status(404).json({
                        erro: "Equipa não encontrada."
                    });
                }

                clubeId = equipas[0].clube_id;
            }

            // Validar clube
            if (
                !clubeId ||
                !Number.isSafeInteger(Number(clubeId)) ||
                Number(clubeId) <= 0
            ) {
                return res.status(400).json({
                    erro: "Identificador do clube inválido ou em falta."
                });
            }

            clubeId = Number(clubeId);

            // Consultar associação do utilizador ao clube
            const [membros] = await db.query(`
                SELECT papel
                FROM membro_clube
                WHERE utilizador_id = ?
                  AND clube_id = ?
                  AND ativo = TRUE
            `, [req.user.id, clubeId]);

            if (membros.length === 0) {
                return res.status(403).json({
                    erro: "Não tens acesso a este clube."
                });
            }

            // Verificar papel do utilizador
            const autorizado = membros.some(membro =>
                rolesPermitidos.includes(membro.papel)
            );

            if (!autorizado) {
                return res.status(403).json({
                    erro: "Não tens permissões para esta operação."
                });
            }

            // Disponibilizar clube validado à rota
            req.clubeId = clubeId;

            return next();

        } catch (error) {
            console.error("Erro nas permissões:", error);

            return res.status(500).json({
                erro: "Erro ao verificar permissões."
            });
        }
    };
}

// Middleware específico para equipas
function authorizeTeamRoles(...rolesPermitidos) {
    return (req, res, next) => {
        req.resourceType = "equipa";

        return authorizeClubRoles(...rolesPermitidos)(
            req,
            res,
            next
        );
    };
}

module.exports = {
    authorizeClubRoles,
    authorizeTeamRoles
};
