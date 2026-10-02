const pool = require('../database/connection');

async function buscarPorIsbn(isbn) {
    const [livros] = await pool.query(
        'SELECT * FROM livros WHERE isbn = ? LIMIT 1',
        [isbn]
    );

    return livros[0];
}

async function criar(dados) {
    const [resultado] = await pool.query(
        `INSERT INTO livros
    (titulo, autor, capa_url, total_paginas, genero, descricao, isbn, editora, ano_publicacao, idioma, origem)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            dados.titulo,
            dados.autor || null,
            dados.capa_url || null,
            dados.total_paginas || null,
            dados.genero || null,
            dados.descricao || null,
            dados.isbn || null,
            dados.editora || null,
            dados.ano_publicacao || null,
            dados.idioma || null,
            dados.origem || 'manual'
        ]
    );

    return resultado.insertId;
}

async function buscarPorId(id) {
    const [livros] = await pool.query(
        'SELECT * FROM livros WHERE id = ? LIMIT 1',
        [id]
    );

    return livros[0];
}

async function buscarNaBiblioteca(usuarioId, livroId) {
    const [resultado] = await pool.query(
        `SELECT id FROM biblioteca
    WHERE usuario_id = ? AND livro_id = ?
    LIMIT 1`,
        [usuarioId, livroId]
    );

    return resultado[0];
}

async function adicionarNaBiblioteca(usuarioId, livroId, dados) {
    const [resultado] = await pool.query(
        `INSERT INTO biblioteca
    (usuario_id, livro_id, status, pagina_atual, formato, data_inicio, data_fim)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            usuarioId,
            livroId,
            dados.status || 'quero_ler',
            dados.pagina_atual || 0,
            dados.formato || null,
            dados.data_inicio || null,
            dados.data_fim || null
        ]
    );

    return resultado.insertId;
}

module.exports = {
    buscarPorIsbn,
    criar,
    buscarPorId,
    buscarNaBiblioteca,
    adicionarNaBiblioteca
};