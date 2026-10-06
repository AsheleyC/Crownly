const InsightModel = require('../models/InsightModel');

function urlPublica(req, url) {
    if (!url) return null;

    if (/^https?:\/\//i.test(url)) {
        return url;
    }

    const caminho = url.startsWith('/')
        ? url
        : `/${url}`;

    return `${req.protocol}://${req.get('host')}${caminho}`;
}

async function resumo(req, res) {
    try {
        const periodo = String(req.query.periodo || 'semana').toLowerCase();

        const periodosPermitidos = new Set([
            'semana',
            'mes',
            'ano'
        ]);

        if (!periodosPermitidos.has(periodo)) {
            return res.status(400).json({
                mensagem: 'Período inválido.'
            });
        }

        const dados = await InsightModel.buscarResumo(
            req.usuarioId,
            periodo
        );

        if (dados.livroMaisLido) {
            dados.livroMaisLido.capa_url = urlPublica(
                req,
                dados.livroMaisLido.capa_url
            );
        }

        return res.json(dados);
    } catch (error) {
        console.error('Erro ao carregar insights:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar seus insights.'
        });
    }
}

async function sessoes(req, res) {
    try {
        const paginaRecebida = Number(req.query.page);
        const limiteRecebido = Number(req.query.limit);

        const pagina = Number.isInteger(paginaRecebida) && paginaRecebida > 0
            ? paginaRecebida
            : 1;

        const limite = Number.isInteger(limiteRecebido) && limiteRecebido > 0
            ? Math.min(limiteRecebido, 50)
            : 20;

        const dados = await InsightModel.buscarHistoricoSessoes(
            req.usuarioId,
            pagina,
            limite
        );

        dados.sessoes = dados.sessoes.map(sessao => ({
            ...sessao,
            capa_url: urlPublica(
                req,
                sessao.capa_url
            )
        }));

        return res.json(dados);
    } catch (error) {
        console.error('Erro ao carregar histórico de sessões:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar seu histórico de sessões.'
        });
    }
}

module.exports = { resumo, sessoes };