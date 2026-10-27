const RecompensaModel = require('../models/RecompensaModel');

function responderErro(res, error) {
    console.error('Erro nas recompensas:', error);

    const status = Number(error?.statusCode) || 500;

    return res.status(status).json({
        mensagem: status < 500
            ? error.message
            : 'Não foi possível concluir a operação.'
    });
}

async function listar(req, res) {
    try {
        const dados = await RecompensaModel.listar(req.usuarioId);
        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function comprar(req, res) {
    try {
        const dados = await RecompensaModel.comprar(
            req.usuarioId,
            req.body?.itemId
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function equipar(req, res) {
    try {
        const dados = await RecompensaModel.equipar(
            req.usuarioId,
            req.body?.itemId
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

module.exports = {
    listar,
    comprar,
    equipar
};