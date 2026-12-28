
const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {

    // Verificar se o segredo JWT está configurado
    if (!process.env.JWT_SECRET) {
        console.error("JWT_SECRET não está definido no ficheiro .env");

        return res.status(500).json({
            erro: "Erro na configuração da autenticação."
        });
    }

    // Obter o cabeçalho Authorization
    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            erro: "Acesso não autorizado. Token em falta."
        });
    }

    // Verificar formato Bearer
    const partes = authorization.split(" ");

    if (
        partes.length !== 2 ||
        partes[0] !== "Bearer" ||
        !partes[1]
    ) {
        return res.status(401).json({
            erro: "Formato do token inválido."
        });
    }

    const token = partes[1];

    try {
        // Validar token
        const dados = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Validar ID do utilizador
        const utilizadorId = Number(dados.sub);

        if (
            !Number.isSafeInteger(utilizadorId) ||
            utilizadorId <= 0 ||
            typeof dados.email !== "string"
        ) {
            return res.status(401).json({
                erro: "Dados do token inválidos."
            });
        }

        // Disponibilizar dados do utilizador nas rotas
        req.user = {
            id: utilizadorId,
            email: dados.email
        };

        next();

    } catch (error) {

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                erro: "O token expirou. Inicia sessão novamente."
            });
        }

        return res.status(401).json({
            erro: "Token inválido."
        });
    }
}

module.exports = authMiddleware;
