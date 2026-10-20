const pool = require('../database/connection');

async function atualizarProgresso(req, res) {
    const livroId = Number(req.params.id);
    const valor = req.body?.pagina_atual;
    const paginaAtual = Number(valor);

    if (!Number.isSafeInteger(livroId) || livroId <= 0) {
        return res.status(400).json({
            mensagem: 'Livro inválido.'
        });
    }

    if (
        valor === null ||
        valor === undefined ||
        valor === '' ||
        !Number.isSafeInteger(paginaAtual) ||
        paginaAtual < 0
    ) {
        return res.status(400).json({
            mensagem: 'Informe uma página inteira maior ou igual a zero.'
        });
    }

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [livros] = await connection.query(
            `SELECT
                b.id AS biblioteca_id,
                COALESCE(
                    b.total_paginas_personalizado,
                    l.total_paginas
                ) AS total_paginas
             FROM biblioteca b
             INNER JOIN livros l ON l.id = b.livro_id
             WHERE b.usuario_id = ? AND b.livro_id = ?
             LIMIT 1 FOR UPDATE`,
            [req.usuarioId, livroId]
        );

        if (!livros.length) {
            await connection.rollback();
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        const totalPaginas = Number(livros[0].total_paginas);

        if (
            !Number.isSafeInteger(totalPaginas) ||
            totalPaginas < 1
        ) {
            await connection.rollback();
            return res.status(400).json({
                mensagem: 'Cadastre o total de páginas do livro antes de editar o progresso.'
            });
        }

        if (paginaAtual > totalPaginas) {
            await connection.rollback();
            return res.status(400).json({
                mensagem: `A página atual não pode passar de ${totalPaginas}.`
            });
        }

        const [sessoes] = await connection.query(
            `SELECT id
             FROM sessoes_leitura
             WHERE usuario_id = ? AND finalizado_em IS NULL
             LIMIT 1 FOR UPDATE`,
            [req.usuarioId]
        );

        if (sessoes.length) {
            await connection.rollback();
            return res.status(409).json({
                mensagem: 'Finalize sua sessão de leitura aberta antes de alterar a página manualmente.'
            });
        }

        await connection.query(
            `UPDATE biblioteca
             SET pagina_atual = ?
             WHERE id = ? AND usuario_id = ?`,
            [
                paginaAtual,
                livros[0].biblioteca_id,
                req.usuarioId
            ]
        );

        await connection.commit();

        return res.json({
            mensagem: 'Progresso atualizado.',
            pagina_atual: paginaAtual,
            total_paginas: totalPaginas,
            percentual: Math.round(
                (paginaAtual / totalPaginas) * 100
            )
        });
    } catch (error) {
        if (connection) {
            await connection.rollback().catch(() => {});
        }

        console.error(
            'Erro ao atualizar progresso manual:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível atualizar o progresso do livro.'
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

module.exports = {
    atualizarProgresso
};