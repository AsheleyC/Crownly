const pool = require('../database/connection');

async function buscarPorIsbn(isbn) {
    const [livros] = await pool.query(
        'SELECT * FROM livros WHERE isbn = ? LIMIT 1',
        [isbn]
    );

    return livros[0];
}

async function buscarPorGoogleBooksId(googleBooksId) {
    if (!googleBooksId) return null;

    const [livros] = await pool.query(
        'SELECT * FROM livros WHERE google_books_id = ? LIMIT 1',
        [googleBooksId]
    );

    return livros[0];
}

async function buscarPorId(id) {
    const [livros] = await pool.query(
        'SELECT * FROM livros WHERE id = ? LIMIT 1',
        [id]
    );

    return livros[0];
}

async function buscarPorTituloEAutor(titulo, autor) {
    if (!titulo || !autor) return null;

    const [livros] = await pool.query(
        `SELECT *
     FROM livros
     WHERE LOWER(TRIM(titulo)) = LOWER(TRIM(?))
     AND LOWER(TRIM(autor)) = LOWER(TRIM(?))
     LIMIT 1`,
        [titulo, autor]
    );

    return livros[0];
}

async function buscarPlaceholderPorTitulo(titulo) {
    const [livros] = await pool.query(
        `SELECT *
     FROM livros
     WHERE LOWER(TRIM(titulo)) = LOWER(TRIM(?))
     AND isbn IS NULL
     AND google_books_id IS NULL
     AND (autor IS NULL OR TRIM(autor) = '')
     LIMIT 1`,
        [titulo]
    );

    return livros[0];
}

async function buscarTituloExato(titulo) {
    const [livros] = await pool.query(
        `SELECT *
     FROM livros
     WHERE LOWER(TRIM(titulo)) = LOWER(TRIM(?))
     ORDER BY
       (capa_url IS NOT NULL AND TRIM(capa_url) <> '') DESC,
       (autor IS NOT NULL AND TRIM(autor) <> '') DESC
     LIMIT 1`,
        [titulo]
    );

    return livros[0];
}

async function buscarCatalogoLocal(termo) {
    const busca = `%${termo}%`;

    const [livros] = await pool.query(
        `SELECT *
     FROM livros
     WHERE (titulo LIKE ? OR autor LIKE ?)
     AND autor IS NOT NULL
     AND TRIM(autor) <> ''
     AND capa_url IS NOT NULL
     AND TRIM(capa_url) <> ''
     ORDER BY
       CASE WHEN titulo LIKE ? THEN 0 ELSE 1 END,
       titulo
     LIMIT 30`,
        [busca, busca, `${termo}%`]
    );

    return livros;
}

async function criar(dados) {
    const [resultado] = await pool.query(
        `INSERT INTO livros
    (
      titulo,
      autor,
      capa_url,
      total_paginas,
      total_capitulos,
      genero,
      descricao,
      isbn,
      editora,
      ano_publicacao,
      idioma,
      origem,
      google_books_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            dados.titulo,
            dados.autor || null,
            dados.capa_url || null,
            dados.total_paginas || null,
            dados.total_capitulos || null,
            dados.genero || null,
            dados.descricao || null,
            dados.isbn || null,
            dados.editora || null,
            dados.ano_publicacao || null,
            dados.idioma || null,
            dados.origem || 'manual',
            dados.google_books_id || null
        ]
    );

    return resultado.insertId;
}

async function atualizar(id, dados) {
    await pool.query(
        `UPDATE livros SET
      titulo = COALESCE(?, titulo),
      autor = COALESCE(?, autor),
      capa_url = COALESCE(?, capa_url),
      total_paginas = COALESCE(?, total_paginas),
      genero = COALESCE(?, genero),
      descricao = COALESCE(?, descricao),
      isbn = COALESCE(?, isbn),
      editora = COALESCE(?, editora),
      ano_publicacao = COALESCE(?, ano_publicacao),
      idioma = COALESCE(?, idioma),
      google_books_id = COALESCE(?, google_books_id),
      origem = COALESCE(?, origem)
     WHERE id = ?`,
        [
            dados.titulo || null,
            dados.autor || null,
            dados.capa_url || null,
            dados.total_paginas || null,
            dados.genero || null,
            dados.descricao || null,
            dados.isbn || null,
            dados.editora || null,
            dados.ano_publicacao || null,
            dados.idioma || null,
            dados.google_books_id || null,
            dados.origem || null,
            id
        ]
    );
}

async function salvarNoCatalogo(dados) {
    let livro = null;

    if (dados.isbn) {
        livro = await buscarPorIsbn(dados.isbn);
    }

    if (!livro && dados.google_books_id) {
        livro = await buscarPorGoogleBooksId(dados.google_books_id);
    }

    if (!livro && dados.titulo && dados.autor) {
        livro = await buscarPorTituloEAutor(
            dados.titulo,
            dados.autor
        );
    }

    if (!livro && dados.titulo) {
        livro = await buscarPlaceholderPorTitulo(
            dados.titulo
        );
    }

    if (livro) {
        await atualizar(livro.id, dados);
        return buscarPorId(livro.id);
    }

    const id = await criar(dados);
    return buscarPorId(id);
}

async function buscarNaBiblioteca(usuarioId, livroId) {
    const [resultado] = await pool.query(
        `SELECT id
     FROM biblioteca
     WHERE usuario_id = ?
     AND livro_id = ?
     LIMIT 1`,
        [usuarioId, livroId]
    );

    return resultado[0];
}

async function adicionarNaBiblioteca(usuarioId, livroId, dados) {
    const [resultado] = await pool.query(
        `INSERT INTO biblioteca
    (
      usuario_id,
      livro_id,
      status,
      pagina_atual,
      capitulo_atual,
      formato,
      data_inicio,
      data_fim
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            usuarioId,
            livroId,
            dados.status || 'quero_ler',
            dados.pagina_atual || 0,
            dados.capitulo_atual || 0,
            dados.formato || null,
            dados.data_inicio || null,
            dados.data_fim || null
        ]
    );

    return resultado.insertId;
}

module.exports = {
    buscarPorIsbn,
    buscarPorGoogleBooksId,
    buscarPorId,
    buscarPorTituloEAutor,
    buscarPlaceholderPorTitulo,
    buscarTituloExato,
    buscarCatalogoLocal,
    criar,
    atualizar,
    salvarNoCatalogo,
    buscarNaBiblioteca,
    adicionarNaBiblioteca
};