const HomeModel = require('../models/HomeModel');

function urlPublica(req, valor) {
    if (!valor) return null;

    if (/^https?:\/\//i.test(valor)) {
        return valor;
    }

    if (!valor.startsWith('/')) {
        return valor;
    }

    return `${req.protocol}://${req.get('host')}${valor}`;
}

function formatarLivro(req, livro) {
    if (!livro) return null;

    return {
        ...livro,
        capa_url: urlPublica(req, livro.capa_url)
    };
}

async function resumo(req, res) {
    try {
        const dados = await HomeModel.buscarResumo(req.usuarioId);

        return res.json({
            ...dados,
            livroAtual: formatarLivro(req, dados.livroAtual)
        });
    } catch (error) {
        console.error('Erro ao carregar Home:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar sua Home.'
        });
    }
}

module.exports = { resumo };