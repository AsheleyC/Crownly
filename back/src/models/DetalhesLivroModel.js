const pool = require('../database/connection');

const CAMPOS = [
    'titulo',
    'autor',
    'total_paginas',
    'total_capitulos',
    'genero',
    'descricao',
    'isbn',
    'editora',
    'ano_publicacao',
    'idioma'
];

async function buscar(usuarioId, livroId) {
    const [livros] = await pool.query(
        `SELECT
            l.id AS livro_id,
            COALESCE(b.titulo_personalizado, l.titulo) AS titulo,
            COALESCE(b.autor_personalizado, l.autor) AS autor,
            l.capa_url AS capa_original_url,
            b.capa_personalizada_url,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url,
            l.lombada_url AS lombada_original_url,
            b.lombada_personalizada_url,
            COALESCE(NULLIF(b.lombada_personalizada_url, ''), l.lombada_url) AS lombada_url,
            COALESCE(b.total_paginas_personalizado, l.total_paginas) AS total_paginas,
            COALESCE(b.total_capitulos_personalizado, l.total_capitulos) AS total_capitulos,
            COALESCE(b.genero_personalizado, l.genero) AS genero,
            COALESCE(b.descricao_personalizada, l.descricao) AS descricao,
            COALESCE(b.isbn_personalizado, l.isbn) AS isbn,
            COALESCE(b.editora_personalizada, l.editora) AS editora,
            COALESCE(b.ano_publicacao_personalizado, l.ano_publicacao) AS ano_publicacao,
            COALESCE(b.idioma_personalizado, l.idioma) AS idioma,
            CASE WHEN
                b.titulo_personalizado IS NOT NULL OR
                b.autor_personalizado IS NOT NULL OR
                b.total_paginas_personalizado IS NOT NULL OR
                b.total_capitulos_personalizado IS NOT NULL OR
                b.genero_personalizado IS NOT NULL OR
                b.descricao_personalizada IS NOT NULL OR
                b.isbn_personalizado IS NOT NULL OR
                b.editora_personalizada IS NOT NULL OR
                b.ano_publicacao_personalizado IS NOT NULL OR
                b.idioma_personalizado IS NOT NULL
            THEN 1 ELSE 0 END AS possui_personalizacoes,
            b.id AS biblioteca_id,
            b.status,
            b.pagina_atual,
            b.capitulo_atual,
            b.favorito,
            b.nota,
            b.resenha,
            b.formato,
            DATE_FORMAT(b.data_inicio, '%Y-%m-%d') AS data_inicio,
            DATE_FORMAT(b.data_fim, '%Y-%m-%d') AS data_fim,
            COALESCE(s.total_sessoes, 0) AS total_sessoes,
            COALESCE(s.tempo_total_segundos, 0) AS tempo_total_segundos,
            COALESCE(s.paginas_lidas, 0) AS paginas_lidas_sessoes,
            CASE
                WHEN b.data_inicio IS NOT NULL AND b.data_fim IS NOT NULL
                THEN DATEDIFF(b.data_fim, b.data_inicio) + 1
                ELSE NULL
            END AS dias_para_terminar
        FROM livros l
        INNER JOIN biblioteca b
            ON b.livro_id = l.id AND b.usuario_id = ?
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
            ON s.usuario_id = b.usuario_id AND s.livro_id = b.livro_id
        WHERE l.id = ?
        LIMIT 1`,
        [usuarioId, livroId]
    );

    return livros[0] || null;
}

async function salvarDatasLeitura(usuarioId, livroId, dataInicio, dataFim) {
    const [resultado] = await pool.query(
        `UPDATE biblioteca
         SET data_inicio = ?, data_fim = ?
         WHERE usuario_id = ? AND livro_id = ?`,
        [dataInicio, dataFim, usuarioId, livroId]
    );

    return resultado.affectedRows > 0;
}

async function salvarResenha(usuarioId, livroId, resenha) {
    const [resultado] = await pool.query(
        `UPDATE biblioteca
         SET resenha = ?
         WHERE usuario_id = ? AND livro_id = ?`,
        [resenha || null, usuarioId, livroId]
    );

    return resultado.affectedRows > 0;
}

function erroNegocio(status, mensagem) {
    const error = new Error(mensagem);
    error.status = status;
    return error;
}

async function modificarInformacoes(usuarioId, livroId, informacoes, restaurar = false) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [registros] = await connection.query(
            `SELECT b.id AS biblioteca_id, b.pagina_atual, b.capitulo_atual,
                    l.titulo, l.autor, l.total_paginas, l.total_capitulos,
                    l.genero, l.descricao, l.isbn, l.editora,
                    l.ano_publicacao, l.idioma
             FROM biblioteca b
             INNER JOIN livros l ON l.id = b.livro_id
             WHERE b.usuario_id = ? AND b.livro_id = ?
             LIMIT 1 FOR UPDATE`,
            [usuarioId, livroId]
        );

        if (!registros.length) {
            throw erroNegocio(404, 'Livro não encontrado na sua biblioteca.');
        }

        const original = registros[0];

        const novos = restaurar
            ? Object.fromEntries(CAMPOS.map(campo => [campo, null]))
            : Object.fromEntries(CAMPOS.map(campo => {
                const valor = informacoes[campo];
                const anterior = original[campo];

                return [
                    campo,
                    valor === anterior ||
                        (
                            valor != null &&
                            anterior != null &&
                            String(valor) === String(anterior)
                        )
                        ? null
                        : valor
                ];
            }));

        const totalEfetivo = novos.total_paginas ?? original.total_paginas;
        const capitulosEfetivos = novos.total_capitulos ?? original.total_capitulos;

        if (
            totalEfetivo != null &&
            Number(original.pagina_atual || 0) > Number(totalEfetivo)
        ) {
            throw erroNegocio(
                400,
                `A página atual (${original.pagina_atual}) ultrapassa o novo total (${totalEfetivo}). Ajuste o progresso antes de salvar.`
            );
        }

        if (
            capitulosEfetivos != null &&
            Number(original.capitulo_atual || 0) > Number(capitulosEfetivos)
        ) {
            throw erroNegocio(
                400,
                `O capítulo atual (${original.capitulo_atual}) ultrapassa o novo total (${capitulosEfetivos}).`
            );
        }

        const [sessoes] = await connection.query(
            `SELECT id FROM sessoes_leitura
             WHERE usuario_id = ? AND finalizado_em IS NULL
             LIMIT 1 FOR UPDATE`,
            [usuarioId]
        );

        if (sessoes.length) {
            throw erroNegocio(
                409,
                'Finalize sua sessão de leitura aberta antes de editar as informações do livro.'
            );
        }

        const mapaColunas = {
            titulo: 'titulo_personalizado',
            autor: 'autor_personalizado',
            total_paginas: 'total_paginas_personalizado',
            total_capitulos: 'total_capitulos_personalizado',
            genero: 'genero_personalizado',
            descricao: 'descricao_personalizada',
            isbn: 'isbn_personalizado',
            editora: 'editora_personalizada',
            ano_publicacao: 'ano_publicacao_personalizado',
            idioma: 'idioma_personalizado'
        };

        const colunasReais = CAMPOS.map(
            campo => mapaColunas[campo]
        );

        const valores = CAMPOS.map(
            campo => novos[campo]
        );

        await connection.query(
            `UPDATE biblioteca SET ${colunasReais.map(coluna => `${coluna} = ?`).join(', ')}
             WHERE id = ? AND usuario_id = ?`,
            [...valores, original.biblioteca_id, usuarioId]
        );

        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function salvarInformacoes(usuarioId, livroId, informacoes) {
    return modificarInformacoes(usuarioId, livroId, informacoes);
}

async function restaurarInformacoes(usuarioId, livroId) {
    return modificarInformacoes(usuarioId, livroId, {}, true);
}

async function salvarAparencia(usuarioId, livroId, tipo, url) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [registros] = await connection.query(
            `SELECT l.id, l.capa_url, l.lombada_url,
                    b.id AS biblioteca_id, b.capa_personalizada_url,
                    b.lombada_personalizada_url
             FROM livros l
             INNER JOIN biblioteca b
                ON b.livro_id = l.id AND b.usuario_id = ?
             WHERE l.id = ?
             LIMIT 1 FOR UPDATE`,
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
                     WHERE usuario_id = ? AND livro_id = ?`,
                    [usuarioId, livroId]
                );

                escopo = 'global';
            } else {
                await connection.query(
                    `UPDATE biblioteca
                     SET capa_personalizada_url = ?
                     WHERE usuario_id = ? AND livro_id = ?`,
                    [url, usuarioId, livroId]
                );
            }
        }

        if (tipo === 'lombada') {
            if (!registro.lombada_url) {
                await connection.query(
                    `UPDATE livros SET lombada_url = ? WHERE id = ?`,
                    [url, livroId]
                );

                await connection.query(
                    `UPDATE biblioteca
                     SET lombada_personalizada_url = NULL
                     WHERE usuario_id = ? AND livro_id = ?`,
                    [usuarioId, livroId]
                );

                escopo = 'global';
            } else {
                await connection.query(
                    `UPDATE biblioteca
                     SET lombada_personalizada_url = ?
                     WHERE usuario_id = ? AND livro_id = ?`,
                    [url, usuarioId, livroId]
                );
            }
        }

        await connection.commit();
        return { escopo };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function restaurarAparencia(usuarioId, livroId, tipo) {
    let campo = null;

    if (tipo === 'capa') campo = 'capa_personalizada_url';
    if (tipo === 'lombada') campo = 'lombada_personalizada_url';
    if (!campo) return false;

    const [resultado] = await pool.query(
        `UPDATE biblioteca SET ${campo} = NULL
         WHERE usuario_id = ? AND livro_id = ?`,
        [usuarioId, livroId]
    );

    return resultado.affectedRows > 0;
}

async function removerDaBiblioteca(usuarioId, livroId) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        await connection.query(
            `DELETE el FROM estante_livros el
             INNER JOIN estantes e ON e.id = el.estante_id
             WHERE e.usuario_id = ? AND el.livro_id = ?`,
            [usuarioId, livroId]
        );

        const [resultado] = await connection.query(
            `DELETE FROM biblioteca
             WHERE usuario_id = ? AND livro_id = ?`,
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
    salvarDatasLeitura,
    salvarAparencia,
    restaurarAparencia,
    removerDaBiblioteca,
    salvarResenha,
    salvarInformacoes,
    restaurarInformacoes
};