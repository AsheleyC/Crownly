const pool = require('../database/connection');

async function listarPorUsuario(usuarioId) {
    const [livros] = await pool.query(
        `SELECT
      b.id AS biblioteca_id,
      b.status,
      b.pagina_atual,
      b.favorito,
      b.nota,
      b.formato,
      b.data_inicio,
      b.data_fim,
      b.criado_em AS adicionado_em,
      l.id AS livro_id,
      l.titulo,
      l.autor,
      l.capa_url,
      l.total_paginas,
      l.genero,
      l.descricao,
      l.isbn,
      l.editora,
      l.ano_publicacao,
      l.idioma
    FROM biblioteca b
    INNER JOIN livros l ON l.id = b.livro_id
    WHERE b.usuario_id = ?
    ORDER BY b.criado_em DESC`,
        [usuarioId]
    );

    return livros;
}

module.exports = { listarPorUsuario };