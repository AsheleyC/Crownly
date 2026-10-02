const PerfilModel = require('../models/PerfilModel');

function dataLocal(data = new Date()) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
}

function adicionarDias(data, quantidade) {
    const novaData = new Date(data);
    novaData.setDate(novaData.getDate() + quantidade);
    return novaData;
}

function calcularOfensiva(datas) {
    if (!datas?.length) return 0;

    const conjunto = new Set(datas);
    const hoje = new Date();
    const ontem = adicionarDias(hoje, -1);

    let referencia;

    if (conjunto.has(dataLocal(hoje))) {
        referencia = hoje;
    } else if (conjunto.has(dataLocal(ontem))) {
        referencia = ontem;
    } else {
        return 0;
    }

    let ofensiva = 0;
    let atual = new Date(referencia);

    while (conjunto.has(dataLocal(atual))) {
        ofensiva++;
        atual = adicionarDias(atual, -1);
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
            mensagem: 'Erro ao carregar estatísticas.'
        });
    }
}

async function calendario(req, res) {
    try {
        const anoAtual = new Date().getFullYear();
        const ano = Number(req.query.ano) || anoAtual;

        if (ano < 2000 || ano > 2100) {
            return res.status(400).json({
                mensagem: 'Ano inválido.'
            });
        }

        const dias = await PerfilModel.buscarAtividadeAno(req.usuarioId, ano);

        res.json({
            ano,
            dias
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao carregar calendário de leitura.'
        });
    }
}

module.exports = { estatisticas, calendario };