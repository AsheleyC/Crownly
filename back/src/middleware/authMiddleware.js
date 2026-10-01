const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            mensagem: 'Token não informado.'
        });
    }

    const partes = authorization.split(' ');

    if (
        partes.length !== 2 ||
        partes[0] !== 'Bearer'
    ) {
        return res.status(401).json({
            mensagem: 'Token inválido.'
        });
    }

    try {
        const decoded = jwt.verify(
            partes[1],
            process.env.JWT_SECRET
        );

        req.usuarioId = decoded.id;

        next();

    } catch {
        return res.status(401).json({
            mensagem: 'Token inválido ou expirado.'
        });
    }
}

module.exports = authMiddleware;