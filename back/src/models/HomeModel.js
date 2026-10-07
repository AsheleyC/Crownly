const pool = require('../database/connection');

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

async function buscarMetaDiaria(usuarioId) {
    const [metas] = await pool.query(
        `SELECT valor_meta
         FROM metas
         WHERE usuario_id = ?
         AND unidade = 'minutos'
         AND periodicidade = 'diaria'
         AND ativa = 1
         AND (data_inicio IS NULL OR data_inicio <= CURDATE())
         AND (data_fim IS NULL OR data_fim >= CURDATE())
         ORDER BY id DESC
         LIMIT 1`,
        [usuarioId]
    );

    if (!metas.length) return 40;

    const valor = Number(metas[0].valor_meta);

    return valor > 0 ? valor : 40;
}

async function buscarTempoHoje(usuarioId) {
    const [resultado] = await pool.query(
        `SELECT COALESCE(SUM(duracao_segundos), 0) AS total
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND DATE(iniciado_em) = CURDATE()`,
        [usuarioId]
    );

    return Number(resultado[0]?.total) || 0;
}

async function buscarSessaoAtiva(usuarioId) {
    const [sessoes] = await pool.query(
        `SELECT
            id,
            livro_id,
            DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data_inicio,
            iniciado_em,
            pausada_em,
            COALESCE(tempo_pausado_segundos, 0) AS tempo_pausado_segundos,
            GREATEST(
                TIMESTAMPDIFF(
                    SECOND,
                    iniciado_em,
                    COALESCE(pausada_em, NOW())
                ) - COALESCE(tempo_pausado_segundos, 0),
                0
            ) AS duracao_ativa_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NULL
         ORDER BY iniciado_em DESC
         LIMIT 1`,
        [usuarioId]
    );

    if (!sessoes.length) return null;

    return {
        id: sessoes[0].id,
        livro_id: sessoes[0].livro_id,
        data_inicio: sessoes[0].data_inicio,
        iniciado_em: sessoes[0].iniciado_em,
        pausada_em: sessoes[0].pausada_em,
        pausada: Boolean(sessoes[0].pausada_em),
        duracao_ativa_segundos: Number(sessoes[0].duracao_ativa_segundos) || 0
    };
}

async function buscarEstatisticasSemana(usuarioId) {
    const [resultado] = await pool.query(
        `SELECT
            COUNT(*) AS sessoes,
            COALESCE(SUM(paginas_lidas), 0) AS paginas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND YEARWEEK(iniciado_em, 1) = YEARWEEK(CURDATE(), 1)`,
        [usuarioId]
    );

    return {
        sessoes: Number(resultado[0]?.sessoes) || 0,
        paginas: Number(resultado[0]?.paginas) || 0,
        tempoSegundos: Number(resultado[0]?.tempo_segundos) || 0
    };
}

async function buscarDatasLeitura(usuarioId) {
    const [resultado] = await pool.query(
        `SELECT DISTINCT DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         ORDER BY DATE(iniciado_em)`,
        [usuarioId]
    );

    return resultado.map(item => item.data);
}

function formatarLivro(livro) {
    if (!livro) return null;

    return {
        biblioteca_id: livro.biblioteca_id,
        livro_id: livro.livro_id,
        titulo: livro.titulo,
        autor: livro.autor,
        isbn: livro.isbn,
        capa_url: livro.capa_url,
        status: livro.status,
        pagina_atual: Number(livro.pagina_atual) || 0,
        total_paginas: Number(livro.total_paginas) || 0,
        formato: livro.formato
    };
}

async function buscarLivroAtual(usuarioId, livroSessaoId = null) {
    if (livroSessaoId) {
        const [livros] = await pool.query(
            `SELECT
                b.id AS biblioteca_id,
                b.livro_id,
                b.status,
                b.pagina_atual,
                b.formato,
                l.titulo,
                l.autor,
                l.isbn,
                l.total_paginas,
                COALESCE(
                    NULLIF(b.capa_personalizada_url, ''),
                    l.capa_url
                ) AS capa_url
             FROM biblioteca b
             INNER JOIN livros l ON l.id = b.livro_id
             WHERE b.usuario_id = ?
             AND b.livro_id = ?
             LIMIT 1`,
            [usuarioId, livroSessaoId]
        );

        if (livros.length) {
            return formatarLivro(livros[0]);
        }
    }

    const [livros] = await pool.query(
        `SELECT
            b.id AS biblioteca_id,
            b.livro_id,
            b.status,
            b.pagina_atual,
            b.formato,
            l.titulo,
            l.autor,
            l.isbn,
            l.total_paginas,
            COALESCE(
                NULLIF(b.capa_personalizada_url, ''),
                l.capa_url
            ) AS capa_url
         FROM biblioteca b
         INNER JOIN livros l ON l.id = b.livro_id
         WHERE b.usuario_id = ?
         AND b.status = 'lendo'
         ORDER BY b.atualizado_em DESC, b.id DESC
         LIMIT 1`,
        [usuarioId]
    );

    return livros.length
        ? formatarLivro(livros[0])
        : null;
}

async function buscarResumo(usuarioId) {
    const [
        metaMinutos,
        tempoFinalizadoHoje,
        sessaoAtiva,
        semana,
        datasLeitura
    ] = await Promise.all([
        buscarMetaDiaria(usuarioId),
        buscarTempoHoje(usuarioId),
        buscarSessaoAtiva(usuarioId),
        buscarEstatisticasSemana(usuarioId),
        buscarDatasLeitura(usuarioId)
    ]);

    const livroAtual = await buscarLivroAtual(
        usuarioId,
        sessaoAtiva?.livro_id || null
    );

    const tempoSessaoHoje =
        sessaoAtiva?.data_inicio === dataLocal()
            ? Number(sessaoAtiva.duracao_ativa_segundos) || 0
            : 0;

    return {
        metaMinutos,
        tempoHojeSegundos: tempoFinalizadoHoje + tempoSessaoHoje,
        ofensivaAtual: calcularOfensiva(datasLeitura),
        paginasSemana: semana.paginas,
        tempoSemanaSegundos: semana.tempoSegundos,
        sessoesSemana: semana.sessoes,
        livroAtual,
        sessaoAtiva
    };
}

module.exports = { buscarResumo };