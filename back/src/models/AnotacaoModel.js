const pool = require('../database/connection');

async function listarCaderno(usuarioId) {
    const [livros] = await pool.query(
        `SELECT
            b.id AS biblioteca_id,
            l.id AS livro_id,
            l.titulo,
            l.autor,
            l.isbn,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url,
            b.status,
            b.nota,
            COUNT(a.id) AS total_registros,
            COALESCE(SUM(CASE WHEN a.tipo = 'trecho' THEN 1 ELSE 0 END), 0) AS total_trechos,
            COALESCE(SUM(CASE WHEN a.tipo = 'observacao' THEN 1 ELSE 0 END), 0) AS total_observacoes
         FROM biblioteca b
         INNER JOIN livros l ON l.id = b.livro_id
         LEFT JOIN anotacoes a
            ON a.usuario_id = b.usuario_id
            AND a.livro_id = b.livro_id
            AND a.tipo IN ('trecho', 'observacao')
         WHERE b.usuario_id = ?
         GROUP BY
            b.id,
            l.id,
            l.titulo,
            l.autor,
            l.isbn,
            b.capa_personalizada_url,
            l.capa_url,
            b.status,
            b.nota,
            b.atualizado_em
         ORDER BY
            CASE
                WHEN COUNT(a.id) > 0 OR b.nota IS NOT NULL THEN 0
                ELSE 1
            END,
            MAX(a.criada_em) DESC,
            b.atualizado_em DESC,
            l.titulo ASC`,
        [usuarioId]
    );

    return livros.map(livro => ({
        bibliotecaId: livro.biblioteca_id,
        livroId: livro.livro_id,
        titulo: livro.titulo,
        autor: livro.autor,
        isbn: livro.isbn,
        capa_url: livro.capa_url,
        status: livro.status,
        nota: livro.nota === null ? null : Number(livro.nota),
        totalRegistros: Number(livro.total_registros) || 0,
        totalTrechos: Number(livro.total_trechos) || 0,
        totalObservacoes: Number(livro.total_observacoes) || 0
    }));
}

async function buscarLivroBiblioteca(usuarioId, livroId) {
    const [livros] = await pool.query(
        `SELECT
            b.id AS biblioteca_id,
            b.usuario_id,
            b.livro_id,
            b.status,
            b.pagina_atual,
            b.nota,
            b.data_inicio,
            b.data_fim,
            l.titulo,
            l.autor,
            l.isbn,
            l.total_paginas,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url
         FROM biblioteca b
         INNER JOIN livros l ON l.id = b.livro_id
         WHERE b.usuario_id = ?
         AND b.livro_id = ?
         LIMIT 1`,
        [usuarioId, livroId]
    );

    return livros[0] || null;
}

async function listarPorLivro(usuarioId, livroId) {
    const livro = await buscarLivroBiblioteca(usuarioId, livroId);

    if (!livro) return null;

    const [anotacoes] = await pool.query(
        `SELECT
            id,
            livro_id,
            pagina,
            tipo,
            texto,
            spoiler,
            favorita,
            criada_em
         FROM anotacoes
         WHERE usuario_id = ?
         AND livro_id = ?
         AND tipo IN ('trecho', 'observacao')
         ORDER BY criada_em DESC, id DESC`,
        [usuarioId, livroId]
    );

    return {
        livro: {
            bibliotecaId: livro.biblioteca_id,
            livroId: livro.livro_id,
            titulo: livro.titulo,
            autor: livro.autor,
            isbn: livro.isbn,
            capa_url: livro.capa_url,
            status: livro.status,
            paginaAtual: Number(livro.pagina_atual) || 0,
            totalPaginas: Number(livro.total_paginas) || 0,
            nota: livro.nota === null ? null : Number(livro.nota)
        },
        anotacoes: anotacoes.map(item => ({
            id: item.id,
            livroId: item.livro_id,
            pagina: item.pagina === null ? null : Number(item.pagina),
            tipo: item.tipo,
            texto: item.texto,
            spoiler: Boolean(item.spoiler),
            favorita: Boolean(item.favorita),
            criadaEm: item.criada_em
        }))
    };
}

async function criar(usuarioId, livroId, dados) {
    const livro = await buscarLivroBiblioteca(usuarioId, livroId);

    if (!livro) return null;

    const [resultado] = await pool.query(
        `INSERT INTO anotacoes
        (usuario_id, livro_id, pagina, tipo, texto, spoiler, favorita)
        VALUES (?, ?, ?, ?, ?, 0, 0)`,
        [
            usuarioId,
            livroId,
            dados.pagina,
            dados.tipo,
            dados.texto
        ]
    );

    return buscarAnotacaoPorId(usuarioId, resultado.insertId);
}

async function buscarAnotacaoPorId(usuarioId, anotacaoId) {
    const [anotacoes] = await pool.query(
        `SELECT
            id,
            livro_id,
            pagina,
            tipo,
            texto,
            spoiler,
            favorita,
            criada_em
         FROM anotacoes
         WHERE id = ?
         AND usuario_id = ?
         LIMIT 1`,
        [anotacaoId, usuarioId]
    );

    if (!anotacoes.length) return null;

    const item = anotacoes[0];

    return {
        id: item.id,
        livroId: item.livro_id,
        pagina: item.pagina === null ? null : Number(item.pagina),
        tipo: item.tipo,
        texto: item.texto,
        spoiler: Boolean(item.spoiler),
        favorita: Boolean(item.favorita),
        criadaEm: item.criada_em
    };
}

async function atualizar(usuarioId, anotacaoId, dados) {
    const existente = await buscarAnotacaoPorId(usuarioId, anotacaoId);

    if (!existente) return null;

    await pool.query(
        `UPDATE anotacoes
         SET pagina = ?,
             tipo = ?,
             texto = ?
         WHERE id = ?
         AND usuario_id = ?`,
        [
            dados.pagina,
            dados.tipo,
            dados.texto,
            anotacaoId,
            usuarioId
        ]
    );

    return buscarAnotacaoPorId(usuarioId, anotacaoId);
}

async function excluir(usuarioId, anotacaoId) {
    const [resultado] = await pool.query(
        `DELETE FROM anotacoes
         WHERE id = ?
         AND usuario_id = ?`,
        [anotacaoId, usuarioId]
    );

    return resultado.affectedRows > 0;
}

async function atualizarNota(usuarioId, livroId, nota) {
    const livro = await buscarLivroBiblioteca(usuarioId, livroId);

    if (!livro) return false;

    await pool.query(
        `UPDATE biblioteca
         SET nota = ?
         WHERE usuario_id = ?
         AND livro_id = ?`,
        [nota, usuarioId, livroId]
    );

    return true;
}

async function atualizarStatus(usuarioId, livroId, status) {
    const livro = await buscarLivroBiblioteca(usuarioId, livroId);

    if (!livro) return false;

    if (status === 'lido') {
        await pool.query(
            `UPDATE biblioteca b
             INNER JOIN livros l ON l.id = b.livro_id
             SET
                b.status = 'lido',
                b.data_inicio = COALESCE(b.data_inicio, CURDATE()),
                b.data_fim = CURDATE(),
                b.pagina_atual = CASE
                    WHEN COALESCE(l.total_paginas, 0) > 0
                    THEN l.total_paginas
                    ELSE b.pagina_atual
                END
             WHERE b.usuario_id = ?
             AND b.livro_id = ?`,
            [usuarioId, livroId]
        );

        return true;
    }

    if (status === 'lendo') {
        await pool.query(
            `UPDATE biblioteca
             SET
                status = 'lendo',
                data_inicio = COALESCE(data_inicio, CURDATE()),
                data_fim = NULL
             WHERE usuario_id = ?
             AND livro_id = ?`,
            [usuarioId, livroId]
        );

        return true;
    }

    if (status === 'quero_ler') {
        await pool.query(
            `UPDATE biblioteca
             SET
                status = 'quero_ler',
                data_inicio = NULL,
                data_fim = NULL
             WHERE usuario_id = ?
             AND livro_id = ?`,
            [usuarioId, livroId]
        );

        return true;
    }

    if (status === 'pausado') {
        await pool.query(
            `UPDATE biblioteca
             SET
                status = 'pausado',
                data_inicio = COALESCE(data_inicio, CURDATE()),
                data_fim = NULL
             WHERE usuario_id = ?
             AND livro_id = ?`,
            [usuarioId, livroId]
        );

        return true;
    }

    await pool.query(
        `UPDATE biblioteca
         SET
            status = 'abandonado',
            data_fim = NULL
         WHERE usuario_id = ?
         AND livro_id = ?`,
        [usuarioId, livroId]
    );

    return true;
}

module.exports = { listarCaderno, listarPorLivro, criar, atualizar, excluir, atualizarNota, atualizarStatus };