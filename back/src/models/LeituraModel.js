const pool = require('../database/connection');

function criarErro(mensagem, statusCode = 400) {
    const error = new Error(mensagem);
    error.statusCode = statusCode;
    return error;
}

async function buscarLivrosLendo(usuarioId) {
    const [livros] = await pool.query(
        `SELECT
            b.id AS biblioteca_id,
            l.id AS livro_id,
            COALESCE(NULLIF(b.titulo_personalizado, ''), l.titulo) AS titulo,
            COALESCE(NULLIF(b.autor_personalizado, ''), l.autor) AS autor,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url,
            COALESCE(b.total_paginas_personalizado, l.total_paginas) AS total_paginas,
            COALESCE(NULLIF(b.isbn_personalizado, ''), l.isbn) AS isbn,
            b.pagina_atual,
            b.status,
            b.formato
         FROM biblioteca b
         INNER JOIN livros l ON l.id = b.livro_id
         WHERE b.usuario_id = ?
         AND b.status = 'lendo'
         ORDER BY b.atualizado_em DESC`,
        [usuarioId]
    );

    return livros;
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

    return metas[0] ? Number(metas[0].valor_meta) : 40;
}

async function salvarMetaDiaria(usuarioId, minutos) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.query(
            `UPDATE metas
             SET ativa = 0
             WHERE usuario_id = ?
             AND unidade = 'minutos'
             AND periodicidade = 'diaria'
             AND ativa = 1`,
            [usuarioId]
        );

        await connection.query(
            `INSERT INTO metas
             (usuario_id, valor_meta, unidade, periodicidade, data_inicio, data_fim, ativa)
             VALUES (?, ?, 'minutos', 'diaria', CURDATE(), NULL, 1)`,
            [usuarioId, minutos]
        );

        await connection.commit();

        return minutos;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function buscarMetaSemanal(usuarioId) {
    const [metas] = await pool.query(
        `SELECT valor_meta
         FROM metas
         WHERE usuario_id = ?
         AND unidade = 'minutos'
         AND periodicidade = 'semanal'
         AND ativa = 1
         AND (data_inicio IS NULL OR data_inicio <= CURDATE())
         AND (data_fim IS NULL OR data_fim >= CURDATE())
         ORDER BY id DESC
         LIMIT 1`,
        [usuarioId]
    );

    return metas[0] ? Number(metas[0].valor_meta) : 300;
}

async function salvarMetaSemanal(usuarioId, minutos) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.query(
            `UPDATE metas
             SET ativa = 0
             WHERE usuario_id = ?
             AND unidade = 'minutos'
             AND periodicidade = 'semanal'
             AND ativa = 1`,
            [usuarioId]
        );

        await connection.query(
            `INSERT INTO metas
             (usuario_id, valor_meta, unidade, periodicidade, data_inicio, data_fim, ativa)
             VALUES (?, ?, 'minutos', 'semanal', CURDATE(), NULL, 1)`,
            [usuarioId, minutos]
        );

        await connection.commit();

        return minutos;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function buscarTempoSemana(usuarioId) {
    const [resultado] = await pool.query(
        `SELECT COALESCE(SUM(duracao_segundos), 0) AS total
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND YEARWEEK(iniciado_em, 1) = YEARWEEK(CURDATE(), 1)`,
        [usuarioId]
    );

    return Number(resultado[0].total) || 0;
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

    return Number(resultado[0].total) || 0;
}

async function buscarDiasSemana(usuarioId) {
    const [dias] = await pool.query(
        `SELECT DISTINCT DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND YEARWEEK(iniciado_em, 1) = YEARWEEK(CURDATE(), 1)
         ORDER BY data`,
        [usuarioId]
    );

    return dias.map(item => item.data);
}

async function buscarSessao(usuarioId, sessaoId = null) {
    const filtros = [
        's.usuario_id = ?',
        's.finalizado_em IS NULL'
    ];

    const parametros = [usuarioId];

    if (sessaoId) {
        filtros.push('s.id = ?');
        parametros.push(sessaoId);
    }

    const [sessoes] = await pool.query(
        `SELECT
            s.id,
            s.livro_id,
            s.iniciado_em,
            s.pausada_em,
            s.tempo_pausado_segundos,
            s.pagina_inicial,
            b.pagina_atual,
            COALESCE(NULLIF(b.titulo_personalizado, ''), l.titulo) AS titulo,
            COALESCE(NULLIF(b.autor_personalizado, ''), l.autor) AS autor,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url,
            COALESCE(b.total_paginas_personalizado, l.total_paginas) AS total_paginas,
            COALESCE(NULLIF(b.isbn_personalizado, ''), l.isbn) AS isbn,
            GREATEST(
                TIMESTAMPDIFF(
                    SECOND,
                    s.iniciado_em,
                    COALESCE(s.pausada_em, NOW())
                ) - s.tempo_pausado_segundos,
                0
            ) AS tempo_decorrido_segundos
         FROM sessoes_leitura s
         INNER JOIN biblioteca b ON b.usuario_id = s.usuario_id AND b.livro_id = s.livro_id
         INNER JOIN livros l ON l.id = s.livro_id
         WHERE ${filtros.join(' AND ')}
         ORDER BY s.iniciado_em DESC
         LIMIT 1`,
        parametros
    );

    return sessoes[0] || null;
}

async function buscarSessaoAtiva(usuarioId) {
    return buscarSessao(usuarioId);
}

async function iniciarSessao(usuarioId, livroId) {
    const sessaoExistente = await buscarSessaoAtiva(usuarioId);

    if (sessaoExistente) {
        return {
            sessao: sessaoExistente,
            jaExistia: true
        };
    }

    const [biblioteca] = await pool.query(
        `SELECT
            b.id,
            b.pagina_atual,
            COALESCE(b.total_paginas_personalizado, l.total_paginas) AS total_paginas
         FROM biblioteca b
         INNER JOIN livros l ON l.id = b.livro_id
         WHERE b.usuario_id = ?
         AND b.livro_id = ?
         LIMIT 1`,
        [usuarioId, livroId]
    );

    if (!biblioteca.length) return null;

    await pool.query(
        `UPDATE biblioteca
         SET status = 'lendo',
             data_inicio = COALESCE(data_inicio, CURDATE()),
             data_fim = NULL
         WHERE usuario_id = ?
         AND livro_id = ?`,
        [usuarioId, livroId]
    );

    const [resultado] = await pool.query(
        `INSERT INTO sessoes_leitura
         (usuario_id, livro_id, iniciado_em, pagina_inicial, tempo_pausado_segundos)
         VALUES (?, ?, NOW(), ?, 0)`,
        [
            usuarioId,
            livroId,
            Number(biblioteca[0].pagina_atual) || 0
        ]
    );

    const sessao = await buscarSessao(
        usuarioId,
        resultado.insertId
    );

    return {
        sessao,
        jaExistia: false
    };
}

async function pausarSessao(usuarioId, sessaoId) {
    const sessao = await buscarSessao(usuarioId, sessaoId);

    if (!sessao) return null;

    if (sessao.pausada_em) return sessao;

    await pool.query(
        `UPDATE sessoes_leitura
         SET pausada_em = NOW()
         WHERE id = ?
         AND usuario_id = ?
         AND finalizado_em IS NULL
         AND pausada_em IS NULL`,
        [sessaoId, usuarioId]
    );

    return buscarSessao(usuarioId, sessaoId);
}

async function continuarSessao(usuarioId, sessaoId) {
    const sessao = await buscarSessao(usuarioId, sessaoId);

    if (!sessao) return null;

    if (!sessao.pausada_em) return sessao;

    await pool.query(
        `UPDATE sessoes_leitura
         SET tempo_pausado_segundos =
             tempo_pausado_segundos +
             GREATEST(TIMESTAMPDIFF(SECOND, pausada_em, NOW()), 0),
             pausada_em = NULL
         WHERE id = ?
         AND usuario_id = ?
         AND finalizado_em IS NULL
         AND pausada_em IS NOT NULL`,
        [sessaoId, usuarioId]
    );

    return buscarSessao(usuarioId, sessaoId);
}

async function finalizarSessao(
    usuarioId,
    sessaoId,
    paginaFinalRecebida
) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [sessoes] = await connection.query(
            `SELECT
                s.id,
                s.livro_id,
                s.pagina_inicial,
                s.iniciado_em,
                s.pausada_em,
                s.tempo_pausado_segundos,
                TIMESTAMPDIFF(SECOND, s.iniciado_em, NOW()) AS tempo_total_decorrido,
                CASE
                    WHEN s.pausada_em IS NULL THEN 0
                    ELSE GREATEST(TIMESTAMPDIFF(SECOND, s.pausada_em, NOW()), 0)
                END AS pausa_atual_segundos,
                b.pagina_atual,
                COALESCE(b.total_paginas_personalizado, l.total_paginas) AS total_paginas
             FROM sessoes_leitura s
             INNER JOIN biblioteca b ON b.usuario_id = s.usuario_id AND b.livro_id = s.livro_id
             INNER JOIN livros l ON l.id = s.livro_id
             WHERE s.id = ?
             AND s.usuario_id = ?
             AND s.finalizado_em IS NULL
             FOR UPDATE`,
            [sessaoId, usuarioId]
        );

        if (!sessoes.length) {
            await connection.rollback();
            return null;
        }

        const sessao = sessoes[0];

        const paginaInicial =
            Number(sessao.pagina_inicial) || 0;

        const totalPaginas =
            Number(sessao.total_paginas) || 0;

        const valorRecebido = String(
            paginaFinalRecebida ?? ''
        ).trim();

        if (!/^\d+$/.test(valorRecebido)) {
            throw criarErro(
                'Informe uma página final válida.'
            );
        }

        const paginaFinal = Number(valorRecebido);

        if (!Number.isSafeInteger(paginaFinal)) {
            throw criarErro(
                'Informe uma página final válida.'
            );
        }

        if (paginaFinal < paginaInicial) {
            throw criarErro(
                `A página final não pode ser menor que a página ${paginaInicial}, onde esta sessão começou.`
            );
        }

        if (
            totalPaginas > 0 &&
            paginaFinal > totalPaginas
        ) {
            throw criarErro(
                `Esse livro possui ${totalPaginas} páginas.`
            );
        }

        const pausaAnterior =
            Number(sessao.tempo_pausado_segundos) || 0;

        const pausaAtual =
            Number(sessao.pausa_atual_segundos) || 0;

        const tempoPausado =
            pausaAnterior + pausaAtual;

        const tempoTotal = Math.max(
            Number(sessao.tempo_total_decorrido) || 0,
            0
        );

        const duracao = Math.max(
            tempoTotal - tempoPausado,
            0
        );

        const paginasLidas = Math.max(
            paginaFinal - paginaInicial,
            0
        );

        const concluido =
            totalPaginas > 0 &&
            paginaFinal >= totalPaginas;

        await connection.query(
            `UPDATE sessoes_leitura
             SET finalizado_em = NOW(),
                 pausada_em = NULL,
                 tempo_pausado_segundos = ?,
                 duracao_segundos = ?,
                 pagina_final = ?,
                 paginas_lidas = ?
             WHERE id = ?`,
            [
                tempoPausado,
                duracao,
                paginaFinal,
                paginasLidas,
                sessaoId
            ]
        );

        await connection.query(
            `UPDATE biblioteca
             SET pagina_atual = ?,
                 status = ?,
                 data_fim = CASE WHEN ? = 1 THEN CURDATE() ELSE NULL END
             WHERE usuario_id = ?
             AND livro_id = ?`,
            [
                paginaFinal,
                concluido ? 'lido' : 'lendo',
                concluido ? 1 : 0,
                usuarioId,
                sessao.livro_id
            ]
        );

        await connection.commit();

        return {
            livroId: sessao.livro_id,
            duracaoSegundos: duracao,
            tempoPausadoSegundos: tempoPausado,
            paginaInicial,
            paginaFinal,
            paginasLidas,
            concluido
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    buscarLivrosLendo,
    buscarMetaDiaria,
    salvarMetaDiaria,
    buscarMetaSemanal,
    salvarMetaSemanal,
    buscarTempoSemana,
    buscarTempoHoje,
    buscarDiasSemana,
    buscarSessaoAtiva,
    iniciarSessao,
    pausarSessao,
    continuarSessao,
    finalizarSessao
};