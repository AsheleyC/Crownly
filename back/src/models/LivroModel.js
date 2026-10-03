const pool = require('../database/connection');

async function buscarPorId(id) {
    const [resultado] = await pool.query('SELECT * FROM livros WHERE id = ? LIMIT 1', [id]);
    return resultado[0] || null;
}

async function buscarPorGoogleBooksId(id) {
    if (!id) return null;

    const [resultado] = await pool.query('SELECT * FROM livros WHERE google_books_id = ? LIMIT 1', [id]);
    return resultado[0] || null;
}

async function buscarPorOpenLibraryEditionId(id) {
    if (!id) return null;

    const [resultado] = await pool.query('SELECT * FROM livros WHERE open_library_edition_id = ? LIMIT 1', [id]);
    return resultado[0] || null;
}

async function buscarPorIsbn(isbn) {
    if (!isbn) return null;

    const [resultado] = await pool.query(
        `SELECT *
     FROM livros
     WHERE isbn = ?
     OR isbn_10 = ?
     OR isbn_13 = ?
     LIMIT 1`,
        [isbn, isbn, isbn]
    );

    return resultado[0] || null;
}

async function buscarPorTituloAutor(titulo, autor) {
    if (!titulo || !autor) return null;

    const [resultado] = await pool.query(
        `SELECT *
     FROM livros
     WHERE (
       LOWER(TRIM(titulo)) = LOWER(TRIM(?))
       OR LOWER(TRIM(titulo_original)) = LOWER(TRIM(?))
     )
     AND LOWER(TRIM(autor)) = LOWER(TRIM(?))
     LIMIT 1`,
        [titulo, titulo, autor]
    );

    return resultado[0] || null;
}

async function encontrarExistente(dados) {
    let livro = null;

    if (dados.open_library_edition_id) {
        livro = await buscarPorOpenLibraryEditionId(dados.open_library_edition_id);
        if (livro) return livro;
    }

    if (dados.google_books_id) {
        livro = await buscarPorGoogleBooksId(dados.google_books_id);
        if (livro) return livro;
    }

    if (dados.isbn_13) {
        livro = await buscarPorIsbn(dados.isbn_13);
        if (livro) return livro;
    }

    if (dados.isbn_10) {
        livro = await buscarPorIsbn(dados.isbn_10);
        if (livro) return livro;
    }

    if (dados.titulo && dados.autor) {
        livro = await buscarPorTituloAutor(dados.titulo, dados.autor);
    }

    return livro;
}

async function criar(dados) {
    const [resultado] = await pool.query(
        `INSERT INTO livros (
      titulo,
      titulo_original,
      autor,
      capa_url,
      total_paginas,
      genero,
      descricao,
      isbn,
      isbn_10,
      isbn_13,
      editora,
      ano_publicacao,
      idioma,
      origem,
      google_books_id,
      open_library_work_id,
      open_library_edition_id,
      capa_fonte,
      capa_status,
      dados_fonte,
      dados_atualizados_em
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
            dados.titulo,
            dados.titulo_original || null,
            dados.autor,
            dados.capa_url,
            dados.total_paginas || null,
            dados.genero || null,
            dados.descricao || null,
            dados.isbn || dados.isbn_13 || dados.isbn_10 || null,
            dados.isbn_10 || null,
            dados.isbn_13 || null,
            dados.editora || null,
            dados.ano_publicacao || null,
            dados.idioma || null,
            dados.provider || dados.origem || 'manual',
            dados.google_books_id || null,
            dados.open_library_work_id || null,
            dados.open_library_edition_id || null,
            dados.capa_fonte || null,
            dados.capa_url ? 'encontrada' : 'pendente',
            dados.dados_fonte || dados.provider || 'manual'
        ]
    );

    return buscarPorId(resultado.insertId);
}

async function atualizar(id, dados) {
    await pool.query(
        `UPDATE livros
     SET titulo = COALESCE(NULLIF(?, ''), titulo),
         titulo_original = COALESCE(NULLIF(?, ''), titulo_original),
         autor = COALESCE(NULLIF(?, ''), autor),
         capa_url = COALESCE(NULLIF(?, ''), capa_url),
         total_paginas = COALESCE(?, total_paginas),
         genero = COALESCE(NULLIF(?, ''), genero),
         descricao = COALESCE(NULLIF(?, ''), descricao),
         isbn = COALESCE(NULLIF(?, ''), isbn),
         isbn_10 = COALESCE(NULLIF(?, ''), isbn_10),
         isbn_13 = COALESCE(NULLIF(?, ''), isbn_13),
         editora = COALESCE(NULLIF(?, ''), editora),
         ano_publicacao = COALESCE(?, ano_publicacao),
         idioma = COALESCE(NULLIF(?, ''), idioma),
         google_books_id = COALESCE(NULLIF(?, ''), google_books_id),
         open_library_work_id = COALESCE(NULLIF(?, ''), open_library_work_id),
         open_library_edition_id = COALESCE(NULLIF(?, ''), open_library_edition_id),
         capa_fonte = COALESCE(NULLIF(?, ''), capa_fonte),
         capa_status = CASE WHEN ? IS NOT NULL AND ? <> '' THEN 'encontrada' ELSE capa_status END,
         dados_fonte = COALESCE(NULLIF(?, ''), dados_fonte),
         dados_atualizados_em = NOW()
     WHERE id = ?`,
        [
            dados.titulo,
            dados.titulo_original,
            dados.autor,
            dados.capa_url,
            dados.total_paginas || null,
            dados.genero,
            dados.descricao,
            dados.isbn || dados.isbn_13 || dados.isbn_10 || null,
            dados.isbn_10,
            dados.isbn_13,
            dados.editora,
            dados.ano_publicacao || null,
            dados.idioma,
            dados.google_books_id,
            dados.open_library_work_id,
            dados.open_library_edition_id,
            dados.capa_fonte,
            dados.capa_url,
            dados.capa_url,
            dados.dados_fonte,
            id
        ]
    );

    return buscarPorId(id);
}

async function salvarLivro(dados) {
    const existente = await encontrarExistente(dados);

    if (existente) {
        return atualizar(existente.id, dados);
    }

    return criar(dados);
}

async function buscarNaBiblioteca(usuarioId, livroId) {
    const [resultado] = await pool.query(
        `SELECT *
     FROM biblioteca
     WHERE usuario_id = ?
     AND livro_id = ?
     LIMIT 1`,
        [usuarioId, livroId]
    );

    return resultado[0] || null;
}

async function adicionarNaBiblioteca(usuarioId, livroId, dados = {}) {
    const status = dados.status || 'quero_ler';
    const paginaAtual = Math.max(Number(dados.pagina_atual) || 0, 0);
    const dataInicio = status === 'lendo' ? new Date() : null;
    const dataFim = status === 'lido' ? new Date() : null;

    const [resultado] = await pool.query(
        `INSERT INTO biblioteca (
      usuario_id,
      livro_id,
      status,
      pagina_atual,
      formato,
      data_inicio,
      data_fim
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [usuarioId, livroId, status, paginaAtual, dados.formato || null, dataInicio, dataFim]
    );

    return resultado.insertId;
}

module.exports = { buscarPorId, buscarPorGoogleBooksId, buscarPorOpenLibraryEditionId, buscarPorIsbn, buscarPorTituloAutor, criar, atualizar, salvarLivro, buscarNaBiblioteca, adicionarNaBiblioteca };