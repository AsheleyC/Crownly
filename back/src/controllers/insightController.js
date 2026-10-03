const InsightModel = require('../models/InsightModel');

async function resumo(req, res) {
    try {
        const periodo = String(
            req.query.periodo ||
            'semana'
        ).toLowerCase();

        const periodosPermitidos = [
            'semana',
            'mes',
            'ano'
        ];

        if (!periodosPermitidos.includes(periodo)) {
            return res.status(400).json({
                status: false,
                mensagem: 'Período inválido.'
            });
        }

        const dados = await InsightModel.resumo(
            req.usuarioId,
            periodo
        );

        return res.json(dados);
    } catch (error) {
        console.error(
            'Erro ao carregar insights:',
            error
        );

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível carregar os insights.'
        });
    }
}

module.exports = { resumo };