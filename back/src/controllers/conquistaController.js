const ConquistaModel = require('../models/ConquistaModel');

async function sincronizar(req, res) {
    try {
        const dados = await ConquistaModel.sincronizar(req.usuarioId);

        return res.json(dados);
    } catch (error) {
        console.error('Erro ao sincronizar conquistas:', error);

        return res.status(Number(error?.statusCode) || 500).json({
            mensagem: error?.statusCode && error.statusCode < 500
                ? error.message
                : 'Não foi possível carregar suas conquistas.'
        });
    }
}

module.exports = { sincronizar };