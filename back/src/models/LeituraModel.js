const pool = require('../database/connection');

async function buscarLivrosLendo(usuarioId) {
    const [livros] = await pool.query(
        `SELECT b.id AS biblioteca_id, l.id AS livro_id, l.titulo, l.autor, l.capa_url, l.total_paginas, l.isbn, b.pagina_atual, b.status, b.formato
     FROM biblioteca b
     INNER JOIN livros l ON l.id = b.livro_id
     WHERE b.usuario_id = ? AND b.status = 'lendo'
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

async function buscarSessaoAtiva(usuarioId) {
    const [sessoes] = await pool.query(
        `SELECT s.id, s.livro_id, s.iniciado_em, s.pagina_inicial, l.titulo, l.autor, l.capa_url, l.total_paginas, l.isbn
     FROM sessoes_leitura s
     INNER JOIN livros l ON l.id = s.livro_id
     WHERE s.usuario_id = ?
     AND s.finalizado_em IS NULL
     ORDER BY s.iniciado_em DESC
     LIMIT 1`,
        [usuarioId]
    );

    return sessoes[0] || null;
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
        `SELECT b.id, b.pagina_atual, l.total_paginas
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
     SET status = 'lendo', data_inicio = COALESCE(data_inicio, CURDATE())
     WHERE usuario_id = ? AND livro_id = ?`,
        [usuarioId, livroId]
    );

    const [resultado] = await pool.query(
        `INSERT INTO sessoes_leitura (usuario_id, livro_id, iniciado_em, pagina_inicial)
     VALUES (?, ?, NOW(), ?)`,
        [usuarioId, livroId, biblioteca[0].pagina_atual || 0]
    );

    const [sessoes] = await pool.query(
        `SELECT s.id, s.livro_id, s.iniciado_em, s.pagina_inicial, l.titulo, l.autor, l.capa_url, l.total_paginas, l.isbn
     FROM sessoes_leitura s
     INNER JOIN livros l ON l.id = s.livro_id
     WHERE s.id = ?
     LIMIT 1`,
        [resultado.insertId]
    );

    return {
        sessao: sessoes[0],
        jaExistia: false
    };
}

async function finalizarSessao(usuarioId, sessaoId, paginaFinalRecebida) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [sessoes] = await connection.query(
            `SELECT s.id, s.livro_id, s.pagina_inicial, TIMESTAMPDIFF(SECOND, s.iniciado_em, NOW()) AS duracao_calculada, b.pagina_atual, l.total_paginas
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
        const paginaInicial = Number(sessao.pagina_inicial) || 0;
        const totalPaginas = Number(sessao.total_paginas) || 0;

        let paginaFinal = Number(paginaFinalRecebida);

        if (!Number.isFinite(paginaFinal)) {
            paginaFinal = paginaInicial;
        }

        paginaFinal = Math.max(paginaInicial, paginaFinal);

        if (totalPaginas > 0) {
            paginaFinal = Math.min(paginaFinal, totalPaginas);
        }

        const duracao = Math.max(Number(sessao.duracao_calculada) || 0, 0);
        const paginasLidas = Math.max(paginaFinal - paginaInicial, 0);
        const concluido = totalPaginas > 0 && paginaFinal >= totalPaginas;

        await connection.query(
            `UPDATE sessoes_leitura
       SET finalizado_em = NOW(), duracao_segundos = ?, pagina_final = ?, paginas_lidas = ?
       WHERE id = ?`,
            [duracao, paginaFinal, paginasLidas, sessaoId]
        );

        await connection.query(
            `UPDATE biblioteca
       SET pagina_atual = ?, status = ?, data_fim = CASE WHEN ? THEN CURDATE() ELSE data_fim END
       WHERE usuario_id = ? AND livro_id = ?`,
            [paginaFinal, concluido ? 'lido' : 'lendo', concluido, usuarioId, sessao.livro_id]
        );

        await connection.commit();

        return {
            livroId: sessao.livro_id,
            duracaoSegundos: duracao,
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

module.exports = { buscarLivrosLendo, buscarMetaDiaria, buscarTempoHoje, buscarDiasSemana, buscarSessaoAtiva, iniciarSessao, finalizarSessao };