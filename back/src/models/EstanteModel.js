const pool = require('../database/connection');

async function garantirPadroes(usuarioId) {
    const [existentes] = await pool.query(
        'SELECT id FROM estantes WHERE usuario_id = ? LIMIT 1',
        [usuarioId]
    );

    if (existentes.length) return;

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const padroes = [
            { nome: 'Meus lidos', status: 'lido', ordem: 0 },
            { nome: 'Lendo', status: 'lendo', ordem: 1 },
            { nome: 'Quero ler', status: 'quero_ler', ordem: 2 }
        ];

        for (const estante of padroes) {
            const [resultado] = await connection.query(
                `INSERT INTO estantes (usuario_id, nome, ordem)
                 VALUES (?, ?, ?)`,
                [usuarioId, estante.nome, estante.ordem]
            );

            await connection.query(
                `INSERT IGNORE INTO estante_livros (estante_id, livro_id, visualizacao, ordem)
                 SELECT
                    ?,
                    b.livro_id,
                    CASE
                        WHEN MOD(b.livro_id, 3) = 0 THEN 'capa'
                        ELSE 'lombada'
                    END,
                    b.id
                 FROM biblioteca b
                 WHERE b.usuario_id = ?
                 AND b.status = ?`,
                [resultado.insertId, usuarioId, estante.status]
            );
        }

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function sincronizarLivrosSemEstante(usuarioId) {
    await garantirPadroes(usuarioId);

    const [estantes] = await pool.query(
        `SELECT id, nome
         FROM estantes
         WHERE usuario_id = ?
         ORDER BY ordem, id`,
        [usuarioId]
    );

    if (!estantes.length) return;

    const porNome = {};

    estantes.forEach(estante => {
        porNome[estante.nome.toLowerCase()] = estante.id;
    });

    const primeiraEstante = estantes[0].id;

    const [livros] = await pool.query(
        `SELECT b.id AS biblioteca_id, b.livro_id, b.status
         FROM biblioteca b
         WHERE b.usuario_id = ?
         AND NOT EXISTS (
            SELECT 1
            FROM estante_livros el
            INNER JOIN estantes e ON e.id = el.estante_id
            WHERE e.usuario_id = ?
            AND el.livro_id = b.livro_id
         )`,
        [usuarioId, usuarioId]
    );

    for (const livro of livros) {
        let estanteId = primeiraEstante;

        if (livro.status === 'lido' && porNome['meus lidos']) {
            estanteId = porNome['meus lidos'];
        } else if (livro.status === 'lendo' && porNome['lendo']) {
            estanteId = porNome['lendo'];
        } else if (porNome['quero ler']) {
            estanteId = porNome['quero ler'];
        }

        const visualizacao = livro.livro_id % 3 === 0 ? 'capa' : 'lombada';

        await pool.query(
            `INSERT IGNORE INTO estante_livros (estante_id, livro_id, visualizacao, ordem)
             VALUES (?, ?, ?, ?)`,
            [estanteId, livro.livro_id, visualizacao, livro.biblioteca_id]
        );
    }
}

async function listarComLivros(usuarioId) {
    await sincronizarLivrosSemEstante(usuarioId);

    const [resultado] = await pool.query(
        `SELECT
            e.id AS estante_id,
            e.nome AS estante_nome,
            e.descricao AS estante_descricao,
            e.ordem AS estante_ordem,

            el.visualizacao,
            el.ordem AS livro_ordem,

            l.id AS livro_id,
            l.titulo,
            l.autor,
            l.capa_url,
            l.total_paginas,
            l.genero,
            l.isbn,
            l.editora,
            l.ano_publicacao,

            b.id AS biblioteca_id,
            b.status,
            b.pagina_atual,
            b.capitulo_atual,
            b.favorito,
            b.formato

         FROM estantes e

         LEFT JOIN estante_livros el
            ON el.estante_id = e.id

         LEFT JOIN livros l
            ON l.id = el.livro_id

         LEFT JOIN biblioteca b
            ON b.usuario_id = e.usuario_id
            AND b.livro_id = l.id

         WHERE e.usuario_id = ?

         ORDER BY
            e.ordem,
            e.id,
            el.ordem,
            el.id`,
        [usuarioId]
    );

    return resultado;
}

async function criar(usuarioId, nome) {
    const [ordem] = await pool.query(
        `SELECT COALESCE(MAX(ordem), -1) + 1 AS proxima
         FROM estantes
         WHERE usuario_id = ?`,
        [usuarioId]
    );

    const [resultado] = await pool.query(
        `INSERT INTO estantes (usuario_id, nome, ordem)
         VALUES (?, ?, ?)`,
        [usuarioId, nome, ordem[0].proxima]
    );

    return resultado.insertId;
}

async function renomear(usuarioId, estanteId, nome) {
    const [resultado] = await pool.query(
        `UPDATE estantes
         SET nome = ?
         WHERE id = ?
         AND usuario_id = ?`,
        [nome, estanteId, usuarioId]
    );

    return resultado.affectedRows > 0;
}

async function excluir(usuarioId, estanteId) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [estantes] = await connection.query(
            `SELECT id
             FROM estantes
             WHERE id = ?
             AND usuario_id = ?
             LIMIT 1
             FOR UPDATE`,
            [estanteId, usuarioId]
        );

        if (!estantes.length) {
            await connection.rollback();
            return false;
        }

        await connection.query(
            `DELETE FROM estante_livros
             WHERE estante_id = ?`,
            [estanteId]
        );

        const [resultado] = await connection.query(
            `DELETE FROM estantes
             WHERE id = ?
             AND usuario_id = ?`,
            [estanteId, usuarioId]
        );

        const [restantes] = await connection.query(
            `SELECT id
             FROM estantes
             WHERE usuario_id = ?
             ORDER BY ordem, id`,
            [usuarioId]
        );

        for (let i = 0; i < restantes.length; i++) {
            await connection.query(
                `UPDATE estantes
                 SET ordem = ?
                 WHERE id = ?
                 AND usuario_id = ?`,
                [i, restantes[i].id, usuarioId]
            );
        }

        await connection.commit();

        return resultado.affectedRows > 0;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function reordenar(usuarioId, ids) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        for (let i = 0; i < ids.length; i++) {
            await connection.query(
                `UPDATE estantes
                 SET ordem = ?
                 WHERE id = ?
                 AND usuario_id = ?`,
                [i, ids[i], usuarioId]
            );
        }

        await connection.commit();
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function adicionarLivro(usuarioId, estanteId, livroId, visualizacao = 'capa') {
    const [estante] = await pool.query(
        `SELECT id
         FROM estantes
         WHERE id = ?
         AND usuario_id = ?
         LIMIT 1`,
        [estanteId, usuarioId]
    );

    if (!estante.length) return false;

    const [biblioteca] = await pool.query(
        `SELECT id
         FROM biblioteca
         WHERE usuario_id = ?
         AND livro_id = ?
         LIMIT 1`,
        [usuarioId, livroId]
    );

    if (!biblioteca.length) return false;

    await pool.query(
        `DELETE el
         FROM estante_livros el
         INNER JOIN estantes e ON e.id = el.estante_id
         WHERE e.usuario_id = ?
         AND el.livro_id = ?`,
        [usuarioId, livroId]
    );

    const [ordem] = await pool.query(
        `SELECT COALESCE(MAX(ordem), -1) + 1 AS proxima
         FROM estante_livros
         WHERE estante_id = ?`,
        [estanteId]
    );

    await pool.query(
        `INSERT INTO estante_livros (estante_id, livro_id, visualizacao, ordem)
         VALUES (?, ?, ?, ?)`,
        [estanteId, livroId, visualizacao, ordem[0].proxima]
    );

    return true;
}

async function alterarVisualizacao(usuarioId, estanteId, livroId, visualizacao) {
    const [resultado] = await pool.query(
        `UPDATE estante_livros el
         INNER JOIN estantes e ON e.id = el.estante_id
         SET el.visualizacao = ?
         WHERE el.estante_id = ?
         AND el.livro_id = ?
         AND e.usuario_id = ?`,
        [visualizacao, estanteId, livroId, usuarioId]
    );

    return resultado.affectedRows > 0;
}

async function removerLivro(usuarioId, estanteId, livroId) {
    const [resultado] = await pool.query(
        `DELETE el
         FROM estante_livros el
         INNER JOIN estantes e ON e.id = el.estante_id
         WHERE el.estante_id = ?
         AND el.livro_id = ?
         AND e.usuario_id = ?`,
        [estanteId, livroId, usuarioId]
    );

    return resultado.affectedRows > 0;
}

module.exports = {
    garantirPadroes,
    sincronizarLivrosSemEstante,
    listarComLivros,
    criar,
    renomear,
    excluir,
    reordenar,
    adicionarLivro,
    alterarVisualizacao,
    removerLivro
};