const pool = require('../database/connection');

async function listarComLivros(usuarioId) {
    const [resultado] = await pool.query(
        `SELECT
            e.id AS estante_id,
            e.nome AS estante_nome,
            e.descricao AS estante_descricao,
            e.ordem AS estante_ordem,

            el.visualizacao,
            el.inicio_pilha,
            el.ordem AS livro_ordem,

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

async function listarBiblioteca(usuarioId) {
    const [resultado] = await pool.query(
        `SELECT
            b.id AS biblioteca_id,
            b.livro_id,
            b.status,
            b.pagina_atual,
            b.capitulo_atual,
            b.favorito,
            b.formato,

            l.titulo,
            l.titulo_original,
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
            l.genero,
            l.descricao,
            l.isbn,
            l.editora,
            l.ano_publicacao,

            e.id AS estante_id,
            e.nome AS estante_nome,
            el.visualizacao,
            el.inicio_pilha

        FROM biblioteca b

        INNER JOIN livros l
            ON l.id = b.livro_id

        LEFT JOIN estante_livros el
            ON el.livro_id = b.livro_id
            AND el.estante_id IN (
                SELECT id
                FROM estantes
                WHERE usuario_id = b.usuario_id
            )

        LEFT JOIN estantes e
            ON e.id = el.estante_id
            AND e.usuario_id = b.usuario_id

        WHERE b.usuario_id = ?

        ORDER BY b.id DESC`,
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

        const [estante] = await connection.query(
            `SELECT id
             FROM estantes
             WHERE id = ?
             AND usuario_id = ?
             LIMIT 1
             FOR UPDATE`,
            [estanteId, usuarioId]
        );

        if (!estante.length) {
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

function validarPilhas(lista, inicioPilhas) {
    const marcadores = new Set(inicioPilhas);

    if (
        inicioPilhas.some(
            id =>
                !lista.some(
                    livro =>
                        Number(livro.livro_id) === id &&
                        livro.visualizacao === 'deitado'
                )
        )
    ) {
        return false;
    }

    let quantidade = 0;

    for (const livro of lista) {
        if (livro.visualizacao !== 'deitado') {
            quantidade = 0;
            continue;
        }

        if (
            marcadores.has(Number(livro.livro_id)) ||
            quantidade === 4
        ) {
            quantidade = 0;
        }

        quantidade++;

        if (quantidade > 4) {
            return false;
        }
    }

    return true;
}

async function reordenarLivros(usuarioId, estanteId, ids, inicioPilhas) {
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
            return 'estante_nao_encontrada';
        }

        const [atuais] = await connection.query(
            `SELECT livro_id, visualizacao
             FROM estante_livros
             WHERE estante_id = ?
             ORDER BY ordem, id
             FOR UPDATE`,
            [estanteId]
        );

        const atualIds = new Set(
            atuais.map(item => Number(item.livro_id))
        );

        if (
            ids.length !== atuais.length ||
            ids.some(id => !atualIds.has(id))
        ) {
            await connection.rollback();
            return 'ordem_invalida';
        }

        if (inicioPilhas !== undefined) {
            const mapa = new Map(
                atuais.map(item => [
                    Number(item.livro_id),
                    item
                ])
            );

            if (
                !validarPilhas(
                    ids.map(id => mapa.get(id)),
                    inicioPilhas
                )
            ) {
                await connection.rollback();
                return 'pilha_invalida';
            }
        }

        const marcadores =
            inicioPilhas === undefined
                ? null
                : new Set(inicioPilhas);

        for (let indice = 0; indice < ids.length; indice++) {
            if (marcadores) {
                await connection.query(
                    `UPDATE estante_livros
                     SET ordem = ?, inicio_pilha = ?
                     WHERE estante_id = ? AND livro_id = ?`,
                    [
                        indice,
                        marcadores.has(ids[indice]) ? 1 : 0,
                        estanteId,
                        ids[indice]
                    ]
                );
            } else {
                await connection.query(
                    `UPDATE estante_livros
                     SET ordem = ?
                     WHERE estante_id = ? AND livro_id = ?`,
                    [indice, estanteId, ids[indice]]
                );
            }
        }

        await connection.commit();
        return 'ok';
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function transferirLivros(usuarioId, origemId, destinoId, dados) {
    const connection = await pool.getConnection();

    const {
        livro_ids: livroIds,
        ordem_origem: ordemOrigem,
        ordem_destino: ordemDestino,
        inicio_pilhas_origem: pilhasOrigem,
        inicio_pilhas_destino: pilhasDestino
    } = dados;

    try {
        await connection.beginTransaction();

        const idsEstantes = [origemId, destinoId].sort(
            (a, b) => a - b
        );

        const [estantes] = await connection.query(
            `SELECT id
             FROM estantes
             WHERE usuario_id = ?
             AND id IN (?, ?)
             ORDER BY id
             FOR UPDATE`,
            [usuarioId, ...idsEstantes]
        );

        if (estantes.length !== 2) {
            await connection.rollback();
            return 'estante_nao_encontrada';
        }

        const [linhas] = await connection.query(
            `SELECT estante_id, livro_id, visualizacao
             FROM estante_livros
             WHERE estante_id IN (?, ?)
             ORDER BY estante_id, ordem, id
             FOR UPDATE`,
            idsEstantes
        );

        const atuaisOrigem = linhas.filter(
            livro => Number(livro.estante_id) === origemId
        );

        const atuaisDestino = linhas.filter(
            livro => Number(livro.estante_id) === destinoId
        );

        const idsOrigem = new Set(
            atuaisOrigem.map(livro => Number(livro.livro_id))
        );

        const idsDestino = new Set(
            atuaisDestino.map(livro => Number(livro.livro_id))
        );

        const movidos = new Set(livroIds);
        const finaisOrigem = new Set(ordemOrigem);
        const finaisDestino = new Set(ordemDestino);

        const origemEsperada = [...idsOrigem].filter(
            id => !movidos.has(id)
        );

        const destinoEsperado = new Set([
            ...idsDestino,
            ...movidos
        ]);

        if (
            livroIds.some(
                id => !idsOrigem.has(id) || idsDestino.has(id)
            ) ||
            ordemOrigem.length !== origemEsperada.length ||
            ordemOrigem.some(
                id => !idsOrigem.has(id) || movidos.has(id)
            ) ||
            finaisOrigem.size !== origemEsperada.length ||
            ordemDestino.length !== destinoEsperado.size ||
            ordemDestino.some(
                id => !destinoEsperado.has(id)
            ) ||
            finaisDestino.size !== destinoEsperado.size ||
            pilhasOrigem.some(
                id => !finaisOrigem.has(id)
            ) ||
            pilhasDestino.some(
                id => !finaisDestino.has(id)
            )
        ) {
            await connection.rollback();
            return 'transferencia_invalida';
        }

        const mapa = new Map(
            linhas.map(livro => [
                Number(livro.livro_id),
                livro
            ])
        );

        if (
            !validarPilhas(
                ordemOrigem.map(id => mapa.get(id)),
                pilhasOrigem
            ) ||
            !validarPilhas(
                ordemDestino.map(id => mapa.get(id)),
                pilhasDestino
            )
        ) {
            await connection.rollback();
            return 'pilha_invalida';
        }

        for (const id of livroIds) {
            await connection.query(
                `UPDATE estante_livros
                 SET estante_id = ?
                 WHERE estante_id = ?
                 AND livro_id = ?`,
                [destinoId, origemId, id]
            );
        }

        for (const [estanteId, ordem, marcadores] of [
            [
                origemId,
                ordemOrigem,
                new Set(pilhasOrigem)
            ],
            [
                destinoId,
                ordemDestino,
                new Set(pilhasDestino)
            ]
        ]) {
            for (
                let indice = 0;
                indice < ordem.length;
                indice++
            ) {
                await connection.query(
                    `UPDATE estante_livros
                     SET ordem = ?, inicio_pilha = ?
                     WHERE estante_id = ?
                     AND livro_id = ?`,
                    [
                        indice,
                        marcadores.has(ordem[indice]) ? 1 : 0,
                        estanteId,
                        ordem[indice]
                    ]
                );
            }
        }

        await connection.commit();
        return 'ok';
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function adicionarLivro(
    usuarioId,
    estanteId,
    livroId,
    visualizacao = 'capa'
) {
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
         INNER JOIN estantes e
             ON e.id = el.estante_id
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
        `INSERT INTO estante_livros
         (estante_id, livro_id, visualizacao, ordem)
         VALUES (?, ?, ?, ?)`,
        [
            estanteId,
            livroId,
            visualizacao,
            ordem[0].proxima
        ]
    );

    return true;
}

async function alterarVisualizacao(
    usuarioId,
    estanteId,
    livroId,
    visualizacao
) {
    const [resultado] = await pool.query(
        `UPDATE estante_livros el
         INNER JOIN estantes e
             ON e.id = el.estante_id
         SET el.visualizacao = ?,
             el.inicio_pilha = CASE
                 WHEN ? = 'deitado'
                     THEN el.inicio_pilha
                 ELSE 0
             END
         WHERE el.estante_id = ?
         AND el.livro_id = ?
         AND e.usuario_id = ?`,
        [
            visualizacao,
            visualizacao,
            estanteId,
            livroId,
            usuarioId
        ]
    );

    return resultado.affectedRows > 0;
}

async function removerLivro(usuarioId, estanteId, livroId) {
    const [resultado] = await pool.query(
        `DELETE el
         FROM estante_livros el
         INNER JOIN estantes e
             ON e.id = el.estante_id
         WHERE el.estante_id = ?
         AND el.livro_id = ?
         AND e.usuario_id = ?`,
        [
            estanteId,
            livroId,
            usuarioId
        ]
    );

    return resultado.affectedRows > 0;
}

module.exports = {
    listarComLivros,
    listarBiblioteca,
    criar,
    renomear,
    excluir,
    reordenar,
    reordenarLivros,
    transferirLivros,
    adicionarLivro,
    alterarVisualizacao,
    removerLivro
};