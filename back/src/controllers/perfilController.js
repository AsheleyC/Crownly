const PerfilModel = require('../models/PerfilModel');

function calcularOfensiva(diasLeitura) {
    if (!diasLeitura.length) return 0;

    const datas = diasLeitura.map(data => {
        const d = new Date(data);
        d.setHours(0, 0, 0, 0);
        return d;
    });

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const ontem = new Date(hoje);
    ontem.setDate(ontem.getDate() - 1);

    const primeiraData = datas[0];

    if (
        primeiraData.getTime() !== hoje.getTime() &&
        primeiraData.getTime() !== ontem.getTime()
    ) {
        return 0;
    }

    let ofensiva = 1;

    for (let i = 1; i < datas.length; i++) {
        const anterior = datas[i - 1];
        const atual = datas[i];

        const diferenca = Math.round(
            (anterior.getTime() - atual.getTime()) / 86400000
        );

        if (diferenca === 1) ofensiva++;
        else break;
    }

    return ofensiva;
}

async function estatisticas(req, res) {
    try {
        const dados = await PerfilModel.buscarEstatisticas(req.usuarioId);

        res.json({
            livrosFinalizados: dados.livrosFinalizados,
            totalSessoes: dados.totalSessoes,
            tempoTotalSegundos: dados.tempoTotalSegundos,
            paginasLidas: dados.paginasLidas,
            ofensivaAtual: calcularOfensiva(dados.diasLeitura)
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao buscar estatísticas.'
        });
    }
}

module.exports = { estatisticas };