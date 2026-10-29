const pool = require('../database/connection');

function falha(mensagem, statusCode = 400) {
    const error = new Error(mensagem);
    error.statusCode = statusCode;
    return error;
}

function validarNumero(valor, nome) {
    const numero = Number(valor);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw falha(`${nome} inválido.`);
    }

    return numero;
}

async function verificarEstante(
    connection,
    usuarioId,
    estanteId,
    bloquear = false
) {
    const id = validarNumero(estanteId, 'Prateleira');

    const [estantes] = await connection.query(
        `SELECT id
         FROM estantes
         WHERE id = ?
           AND usuario_id = ?
         ${bloquear ? 'FOR UPDATE' : ''}`,
        [id, usuarioId]
    );

    if (!estantes.length) {
        throw falha('Prateleira não encontrada.', 404);
    }

    return id;
}

async function listar(usuarioId, estanteId) {
    const idEstante = await verificarEstante(
        pool,
        usuarioId,
        estanteId
    );

    const [inventario] = await pool.query(
        `SELECT id, item_id, estante_id, posicao
         FROM usuario_decoracoes_unidades
         WHERE usuario_id = ?
         ORDER BY item_id, id`,
        [usuarioId]
    );

    const colocados = inventario
        .filter(registro =>
            Number(registro.estante_id) === idEstante
        )
        .sort((a, b) =>
            Number(a.posicao) - Number(b.posicao)
        );

    return {
        inventario: inventario.map(registro =>
            Number(registro.item_id)
        ),
        unidades: inventario.map(registro => ({
            unidadeId: Number(registro.id),
            itemId: Number(registro.item_id),
            estanteId: registro.estante_id === null
                ? null
                : Number(registro.estante_id),
            posicao: registro.posicao === null
                ? null
                : Number(registro.posicao)
        })),
        colocados: colocados.map(registro => ({
            unidadeId: Number(registro.id),
            itemId: Number(registro.item_id),
            posicao: Number(registro.posicao)
        }))
    };
}

async function adicionar(usuarioId, estanteId, itemId) {
    const idItem = Number(itemId);

    if (
        !Number.isInteger(idItem) ||
        idItem < 4 ||
        idItem > 21
    ) {
        throw falha('Decoração inválida.');
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const idEstante = await verificarEstante(
            connection,
            usuarioId,
            estanteId,
            true
        );

        const [colocados] = await connection.query(
            `SELECT id, posicao
             FROM usuario_decoracoes_unidades
             WHERE estante_id = ?
             ORDER BY posicao`,
            [idEstante]
        );

        if (colocados.length >= 6) {
            throw falha(
                'Esta prateleira já possui seis decorações.'
            );
        }

        const [disponiveis] = await connection.query(
            `SELECT id
             FROM usuario_decoracoes_unidades
             WHERE usuario_id = ?
               AND item_id = ?
               AND estante_id IS NULL
             ORDER BY id
             LIMIT 1
             FOR UPDATE`,
            [usuarioId, idItem]
        );

        if (!disponiveis.length) {
            throw falha(
                'Você não possui uma unidade disponível desta decoração.'
            );
        }

        const ocupadas = new Set(
            colocados.map(registro =>
                Number(registro.posicao)
            )
        );

        let posicao = 0;

        while (ocupadas.has(posicao)) {
            posicao++;
        }

        await connection.query(
            `UPDATE usuario_decoracoes_unidades
             SET estante_id = ?,
                 posicao = ?
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id IS NULL`,
            [
                idEstante,
                posicao,
                disponiveis[0].id,
                usuarioId
            ]
        );

        await connection.commit();

        return {
            mensagem: 'Decoração adicionada!',
            unidadeId: Number(disponiveis[0].id),
            posicao
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function removerUnidade(
    usuarioId,
    estanteId,
    unidadeId
) {
    const idUnidade = validarNumero(
        unidadeId,
        'Unidade'
    );

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const idEstante = await verificarEstante(
            connection,
            usuarioId,
            estanteId,
            true
        );

        const [resultado] = await connection.query(
            `UPDATE usuario_decoracoes_unidades
             SET estante_id = NULL,
                 posicao = NULL
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id = ?`,
            [
                idUnidade,
                usuarioId,
                idEstante
            ]
        );

        if (resultado.affectedRows !== 1) {
            throw falha(
                'Decoração não encontrada nesta prateleira.',
                404
            );
        }

        await connection.commit();

        return {
            mensagem: 'Decoração retirada da prateleira.'
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function remover(
    usuarioId,
    estanteId,
    itemId
) {
    const idItem = Number(itemId);

    if (
        !Number.isInteger(idItem) ||
        idItem < 4 ||
        idItem > 21
    ) {
        throw falha('Decoração inválida.');
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const idEstante = await verificarEstante(
            connection,
            usuarioId,
            estanteId,
            true
        );

        const [unidades] = await connection.query(
            `SELECT id
             FROM usuario_decoracoes_unidades
             WHERE usuario_id = ?
               AND estante_id = ?
               AND item_id = ?
             ORDER BY id
             LIMIT 1`,
            [usuarioId, idEstante, idItem]
        );

        if (!unidades.length) {
            throw falha(
                'Decoração não encontrada nesta prateleira.',
                404
            );
        }

        await connection.query(
            `UPDATE usuario_decoracoes_unidades
             SET estante_id = NULL,
                 posicao = NULL
             WHERE id = ?`,
            [unidades[0].id]
        );

        await connection.commit();

        return {
            mensagem: 'Decoração retirada da prateleira.'
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function moverUnidade(
    usuarioId,
    estanteId,
    unidadeId,
    novaPosicao
) {
    const idUnidade = validarNumero(
        unidadeId,
        'Unidade'
    );

    const posicao = Number(novaPosicao);

    if (
        !Number.isInteger(posicao) ||
        posicao < 0 ||
        posicao > 5
    ) {
        throw falha(
            'A posição deve estar entre 0 e 5.'
        );
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const idEstante = await verificarEstante(
            connection,
            usuarioId,
            estanteId,
            true
        );

        const [unidades] = await connection.query(
            `SELECT id, posicao
             FROM usuario_decoracoes_unidades
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id = ?
             FOR UPDATE`,
            [
                idUnidade,
                usuarioId,
                idEstante
            ]
        );

        if (!unidades.length) {
            throw falha(
                'Decoração não encontrada nesta prateleira.',
                404
            );
        }

        const posicaoAnterior = Number(
            unidades[0].posicao
        );

        if (posicaoAnterior === posicao) {
            await connection.commit();

            return {
                mensagem: 'Decoração já está nesta posição.',
                posicao
            };
        }

        const [ocupantes] = await connection.query(
            `SELECT id
             FROM usuario_decoracoes_unidades
             WHERE estante_id = ?
               AND posicao = ?
             FOR UPDATE`,
            [idEstante, posicao]
        );

        if (ocupantes.length) {
            const idOcupante = Number(
                ocupantes[0].id
            );

            await connection.query(
                `UPDATE usuario_decoracoes_unidades
                 SET posicao = 6
                 WHERE id = ?`,
                [idOcupante]
            );

            await connection.query(
                `UPDATE usuario_decoracoes_unidades
                 SET posicao = ?
                 WHERE id = ?`,
                [posicao, idUnidade]
            );

            await connection.query(
                `UPDATE usuario_decoracoes_unidades
                 SET posicao = ?
                 WHERE id = ?`,
                [posicaoAnterior, idOcupante]
            );
        } else {
            await connection.query(
                `UPDATE usuario_decoracoes_unidades
                 SET posicao = ?
                 WHERE id = ?`,
                [posicao, idUnidade]
            );
        }

        await connection.commit();

        return {
            mensagem: 'Posição atualizada!',
            posicao
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = {
    listar,
    adicionar,
    remover,
    removerUnidade,
    moverUnidade
};