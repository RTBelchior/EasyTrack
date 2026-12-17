
const jwt = require("jsonwebtoken");

function authMiddleware(req, res, next) {

    // Obter o cabeçalho Authorization
    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            erro: "Acesso não autorizado. Token em falta."
        });
    }

    // Verificar formato Bearer
    const partes = authorization.split(" ");

    if (partes.length !== 2 || partes[0] !== "Bearer") {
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

        // Disponibilizar dados do utilizador nas rotas
        req.user = {
            id: Number(dados.sub),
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
