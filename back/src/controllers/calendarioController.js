const CalendarioModel = require('../models/CalendarioModel');

function doisDigitos(valor) {
    return String(valor).padStart(2, '0');
}

function dataLocal(data = new Date()) {
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

function criarData(valor) {
    const [ano, mes, dia] = String(valor).split('-').map(Number);

    if (!ano || !mes || !dia) return null;

    const data = new Date(ano, mes - 1, dia, 12);

    if (
        data.getFullYear() !== ano ||
        data.getMonth() !== mes - 1 ||
        data.getDate() !== dia
    ) {
        return null;
    }

    return data;
}

function adicionarDias(data, quantidade) {
    const nova = new Date(data);
    nova.setDate(nova.getDate() + quantidade);
    return nova;
}

function diferencaDias(dataA, dataB) {
    const a = Date.UTC(dataA.getFullYear(), dataA.getMonth(), dataA.getDate());
    const b = Date.UTC(dataB.getFullYear(), dataB.getMonth(), dataB.getDate());

    return Math.round((b - a) / 86400000);
}

function calcularOfensivaAtual(datas) {
    if (!datas.length) return 0;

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

    let total = 0;
    let atual = new Date(referencia);

    while (conjunto.has(dataLocal(atual))) {
        total++;
        atual = adicionarDias(atual, -1);
    }

    return total;
}

function calcularMelhorOfensiva(datas) {
    if (!datas.length) return 0;

    const unicas = [...new Set(datas)]
        .map(criarData)
        .filter(Boolean)
        .sort((a, b) => a - b);

    if (!unicas.length) return 0;

    let melhor = 1;
    let atual = 1;

    for (let index = 1; index < unicas.length; index++) {
        if (diferencaDias(unicas[index - 1], unicas[index]) === 1) {
            atual++;
            melhor = Math.max(melhor, atual);
        } else {
            atual = 1;
        }
    }

    return melhor;
}

function urlPublica(req, url) {
    if (!url) return null;
    if (/^https?:\/\//i.test(url)) return url;

    const caminho = url.startsWith('/') ? url : `/${url}`;

    return `${req.protocol}://${req.get('host')}${caminho}`;
}

async function calendario(req, res) {
    try {
        const anoAtual = new Date().getFullYear();
        const ano = Number(req.query.ano) || anoAtual;

        if (!Number.isInteger(ano) || ano < 2000 || ano > 2100) {
            return res.status(400).json({
                mensagem: 'Ano inválido.'
            });
        }

        const [dias, historico] = await Promise.all([
            CalendarioModel.buscarAtividadeAno(req.usuarioId, ano),
            CalendarioModel.buscarTodosDiasLeitura(req.usuarioId)
        ]);

        return res.json({
            ano,
            dias,
            diasAtivosAno: dias.length,
            ofensivaAtual: calcularOfensivaAtual(historico),
            melhorOfensiva: calcularMelhorOfensiva(historico)
        });
    } catch (error) {
        console.error('Erro ao carregar calendário:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar seu calendário de leitura.'
        });
    }
}

async function dia(req, res) {
    try {
        const data = String(req.query.data || '').trim();

        if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !criarData(data)) {
            return res.status(400).json({
                mensagem: 'Data inválida.'
            });
        }

        const sessoes = await CalendarioModel.buscarSessoesDia(req.usuarioId, data);

        const sessoesFormatadas = sessoes.map(sessao => ({
            ...sessao,
            capa_url: urlPublica(req, sessao.capa_url)
        }));

        const paginasLidas = sessoesFormatadas.reduce(
            (total, sessao) => total + sessao.paginasLidas,
            0
        );

        const tempoSegundos = sessoesFormatadas.reduce(
            (total, sessao) => total + sessao.duracaoSegundos,
            0
        );

        return res.json({
            data,
            totalSessoes: sessoesFormatadas.length,
            paginasLidas,
            tempoSegundos,
            sessoes: sessoesFormatadas
        });
    } catch (error) {
        console.error('Erro ao carregar dia do calendário:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar as leituras desse dia.'
        });
    }
}

module.exports = { calendario, dia };