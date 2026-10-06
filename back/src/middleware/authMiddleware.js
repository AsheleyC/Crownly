const jwt = require('jsonwebtoken');

function authMiddleware(req, res, next) {
    const authorization = req.headers.authorization;

    if (!authorization) {
        return res.status(401).json({
            status: false,
            mensagem: 'Token não informado.'
        });
    }

    const partes = authorization.trim().split(/\s+/);

    if (partes.length !== 2 || partes[0].toLowerCase() !== 'bearer') {
        return res.status(401).json({
            status: false,
            mensagem: 'Token inválido.'
        });
    }

    if (!process.env.JWT_SECRET) {
        console.error('JWT_SECRET não está configurado.');

        return res.status(500).json({
            status: false,
            mensagem: 'A autenticação do servidor não está configurada corretamente.'
        });
    }

    try {
        const decoded = jwt.verify(partes[1], process.env.JWT_SECRET);

        if (!decoded?.id) {
            return res.status(401).json({
                status: false,
                mensagem: 'Token inválido.'
            });
        }

        req.usuarioId = decoded.id;

        return next();
    } catch {
        return res.status(401).json({
            status: false,
            mensagem: 'Token inválido ou expirado.'
        });
    }
}

module.exports = authMiddleware;