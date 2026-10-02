const pool = require('../database/connection');

async function buscar(usuarioId, livroId) {
    const [livros] = await pool.query(
        `SELECT
      l.id AS livro_id,
      l.titulo,
      l.autor,
      l.capa_url,
      l.total_paginas,
      l.total_capitulos,
      l.genero,
      l.descricao,
      l.isbn,
      l.editora,
      l.ano_publicacao,
      l.idioma,

      b.id AS biblioteca_id,
      b.status,
      b.pagina_atual,
      b.capitulo_atual,
      b.favorito,
      b.nota,
      b.formato,
      b.data_inicio,
      b.data_fim,

      COALESCE(s.total_sessoes, 0)
        AS total_sessoes,

      COALESCE(
        s.tempo_total_segundos,
        0
      ) AS tempo_total_segundos,

      COALESCE(
        s.paginas_lidas,
        0
      ) AS paginas_lidas_sessoes,

      CASE
        WHEN b.data_inicio IS NOT NULL
        AND b.data_fim IS NOT NULL
        THEN DATEDIFF(
          b.data_fim,
          b.data_inicio
        ) + 1
        ELSE NULL
      END AS dias_para_terminar

     FROM livros l

     INNER JOIN biblioteca b
       ON b.livro_id = l.id
       AND b.usuario_id = ?

     LEFT JOIN (
       SELECT
         usuario_id,
         livro_id,
         COUNT(*) AS total_sessoes,
         SUM(
           COALESCE(
             duracao_segundos,
             0
           )
         ) AS tempo_total_segundos,
         SUM(
           COALESCE(
             paginas_lidas,
             0
           )
         ) AS paginas_lidas

       FROM sessoes_leitura

       GROUP BY
         usuario_id,
         livro_id
     ) s
       ON s.usuario_id = b.usuario_id
       AND s.livro_id = b.livro_id

     WHERE l.id = ?

     LIMIT 1`,
        [usuarioId, livroId]
    );

    return livros[0];
}

async function removerDaBiblioteca(
    usuarioId,
    livroId
) {
    const connection =
        await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.query(
            `DELETE el
       FROM estante_livros el

       INNER JOIN estantes e
         ON e.id = el.estante_id

       WHERE e.usuario_id = ?
       AND el.livro_id = ?`,
            [usuarioId, livroId]
        );

        const [resultado] =
            await connection.query(
                `DELETE FROM biblioteca
         WHERE usuario_id = ?
         AND livro_id = ?`,
                [usuarioId, livroId]
            );

        await connection.commit();

        return resultado.affectedRows > 0;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    buscar,
    removerDaBiblioteca
};