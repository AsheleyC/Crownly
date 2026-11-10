const DecoracaoModel = require('../models/DecoracaoModel');

function responderErro(res, error) {
    const status = Number(error?.statusCode) || 500;

    if (status >= 500) {
        console.error('Erro nas decorações:', error);
    }

    return res.status(status).json({
        mensagem: status < 500
            ? error.message
            : 'Não foi possível modificar a decoração.'
    });
}

async function listar(req, res) {
    try {
        const dados = await DecoracaoModel.listar(
            req.usuarioId,
            req.params.estanteId
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function adicionar(req, res) {
    try {
        const dados = await DecoracaoModel.adicionar(
            req.usuarioId,
            req.params.estanteId,
            req.body?.itemId
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function remover(req, res) {
    try {
        const dados = await DecoracaoModel.remover(
            req.usuarioId,
            req.params.estanteId,
            req.params.itemId
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function removerUnidade(req, res) {
    try {
        const dados = await DecoracaoModel.removerUnidade(
            req.usuarioId,
            req.params.estanteId,
            req.params.unidadeId
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function moverUnidade(req, res) {
    try {
        const dados = await DecoracaoModel.moverUnidade(
            req.usuarioId,
            req.params.estanteId,
            req.params.unidadeId,
            req.body?.xPercent
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

async function alterarCor(req, res) {
    try {
        const dados = await DecoracaoModel.alterarCor(
            req.usuarioId,
            req.params.estanteId,
            req.params.unidadeId,
            req.body?.corHex
        );

        return res.json(dados);
    } catch (error) {
        return responderErro(res, error);
    }
}

module.exports = {
    listar,
    adicionar,
    remover,
    removerUnidade,
    moverUnidade,
    alterarCor
};