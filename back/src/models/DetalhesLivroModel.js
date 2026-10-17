const pool = require('../database/connection');

async function buscar(usuarioId, livroId) {
    const [livros] = await pool.query(
        `SELECT
            l.id AS livro_id,
            l.titulo,
            l.autor,
            l.capa_url AS capa_original_url,
            b.capa_personalizada_url,
            COALESCE(
                NULLIF(b.capa_personalizada_url, ''),
                l.capa_url
            ) AS capa_url,
            l.lombada_url AS lombada_original_url,
            b.lombada_personalizada_url,
            COALESCE(
                NULLIF(b.lombada_personalizada_url, ''),
                l.lombada_url
            ) AS lombada_url,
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
            b.resenha,
            b.formato,
            b.data_inicio,
            b.data_fim,
            COALESCE(s.total_sessoes, 0) AS total_sessoes,
            COALESCE(s.tempo_total_segundos, 0) AS tempo_total_segundos,
            COALESCE(s.paginas_lidas, 0) AS paginas_lidas_sessoes,
            CASE
                WHEN b.data_inicio IS NOT NULL
                AND b.data_fim IS NOT NULL
                THEN DATEDIFF(b.data_fim, b.data_inicio) + 1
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
                SUM(COALESCE(duracao_segundos, 0)) AS tempo_total_segundos,
                SUM(COALESCE(paginas_lidas, 0)) AS paginas_lidas
            FROM sessoes_leitura
            GROUP BY usuario_id, livro_id
        ) s
            ON s.usuario_id = b.usuario_id
            AND s.livro_id = b.livro_id
        WHERE l.id = ?
        LIMIT 1`,
        [usuarioId, livroId]
    );

    return livros[0] || null;
}

async function salvarResenha(usuarioId, livroId, resenha) {
    const [resultado] = await pool.query(
        `UPDATE biblioteca
         SET resenha = ?
         WHERE usuario_id = ?
         AND livro_id = ?`,
        [resenha || null, usuarioId, livroId]
    );

    return resultado.affectedRows > 0;
}

async function salvarAparencia(usuarioId, livroId, tipo, url) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [registros] = await connection.query(
            `SELECT
                l.id,
                l.capa_url,
                l.lombada_url,
                b.id AS biblioteca_id,
                b.capa_personalizada_url,
                b.lombada_personalizada_url
            FROM livros l
            INNER JOIN biblioteca b
                ON b.livro_id = l.id
                AND b.usuario_id = ?
            WHERE l.id = ?
            LIMIT 1
            FOR UPDATE`,
            [usuarioId, livroId]
        );

        if (!registros.length) {
            await connection.rollback();
            return null;
        }

        const registro = registros[0];
        let escopo = 'usuario';

        if (tipo === 'capa') {
            if (!registro.capa_url) {
                await connection.query(
                    `UPDATE livros
                     SET capa_url = ?,
                         capa_fonte = 'usuario',
                         capa_status = 'encontrada'
                     WHERE id = ?`,
                    [url, livroId]
                );

                await connection.query(
                    `UPDATE biblioteca
                     SET capa_personalizada_url = NULL
                     WHERE usuario_id = ?
                     AND livro_id = ?`,
                    [usuarioId, livroId]
                );

                escopo = 'global';
            } else {
                await connection.query(
                    `UPDATE biblioteca
                     SET capa_personalizada_url = ?
                     WHERE usuario_id = ?
                     AND livro_id = ?`,
                    [url, usuarioId, livroId]
                );
            }
        }

        if (tipo === 'lombada') {
            if (!registro.lombada_url) {
                await connection.query(
                    `UPDATE livros
                     SET lombada_url = ?
                     WHERE id = ?`,
                    [url, livroId]
                );

                await connection.query(
                    `UPDATE biblioteca
                     SET lombada_personalizada_url = NULL
                     WHERE usuario_id = ?
                     AND livro_id = ?`,
                    [usuarioId, livroId]
                );

                escopo = 'global';
            } else {
                await connection.query(
                    `UPDATE biblioteca
                     SET lombada_personalizada_url = ?
                     WHERE usuario_id = ?
                     AND livro_id = ?`,
                    [url, usuarioId, livroId]
                );
            }
        }

        await connection.commit();

        return {
            escopo
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function restaurarAparencia(usuarioId, livroId, tipo) {
    let campo = null;

    if (tipo === 'capa') {
        campo = 'capa_personalizada_url';
    }

    if (tipo === 'lombada') {
        campo = 'lombada_personalizada_url';
    }

    if (!campo) {
        return false;
    }

    const [resultado] = await pool.query(
        `UPDATE biblioteca
         SET ${campo} = NULL
         WHERE usuario_id = ?
         AND livro_id = ?`,
        [usuarioId, livroId]
    );

    return resultado.affectedRows > 0;
}

async function removerDaBiblioteca(usuarioId, livroId) {
    const connection = await pool.getConnection();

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

        const [resultado] = await connection.query(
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
    salvarAparencia,
    restaurarAparencia,
    removerDaBiblioteca,
    salvarResenha
};