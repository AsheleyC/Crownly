const pool = require('../database/connection');

const POSICOES_INICIAIS = [9, 25, 41, 57, 73, 90];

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

function validarItem(itemId) {
    const id = Number(itemId);

    if (!Number.isInteger(id) || id < 4 || id > 21) {
        throw falha('Decoração inválida.');
    }

    return id;
}

function validarPorcentagem(valor) {
    if (
        valor === null ||
        valor === undefined ||
        valor === ''
    ) {
        throw falha('Informe a posição da decoração.');
    }

    const numero = Number(valor);

    if (
        !Number.isFinite(numero) ||
        numero < 0 ||
        numero > 100
    ) {
        throw falha(
            'A posição horizontal deve estar entre 0 e 100.'
        );
    }

    return Number(numero.toFixed(2));
}

function validarCor(corHex) {
    if (corHex === null) {
        return null;
    }

    if (
        typeof corHex !== 'string' ||
        !/^#[0-9A-Fa-f]{6}$/.test(corHex)
    ) {
        throw falha(
            'Informe uma cor hexadecimal válida.'
        );
    }

    return corHex.toUpperCase();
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

function formatarUnidade(registro) {
    return {
        unidadeId: Number(registro.id),
        corHex: registro.cor_hex || null,
        itemId: Number(registro.item_id),
        estanteId: registro.estante_id === null
            ? null
            : Number(registro.estante_id),
        posicao: registro.posicao === null
            ? null
            : Number(registro.posicao),
        xPercent: registro.x_percent === null
            ? null
            : Number(registro.x_percent)
    };
}

async function listar(usuarioId, estanteId) {
    const idEstante = await verificarEstante(
        pool,
        usuarioId,
        estanteId
    );

    const [inventario] = await pool.query(
        `SELECT
             id,
             item_id,
             estante_id,
             posicao,
             x_percent,
             cor_hex
         FROM usuario_decoracoes_unidades
         WHERE usuario_id = ?
         ORDER BY item_id, id`,
        [usuarioId]
    );

    const colocados = inventario
        .filter(registro =>
            Number(registro.estante_id) === idEstante
        )
        .sort(
            (a, b) =>
                Number(a.posicao) - Number(b.posicao)
        );

    return {
        inventario: inventario.map(
            registro => Number(registro.item_id)
        ),
        unidades: inventario.map(formatarUnidade),
        colocados: colocados.map(formatarUnidade)
    };
}

async function adicionar(usuarioId, estanteId, itemId) {
    const idItem = validarItem(itemId);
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
             ORDER BY posicao
             FOR UPDATE`,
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
            colocados.map(
                registro => Number(registro.posicao)
            )
        );

        let posicao = 0;

        while (ocupadas.has(posicao)) {
            posicao++;
        }

        const xPercent = POSICOES_INICIAIS[posicao];

        const [resultado] = await connection.query(
            `UPDATE usuario_decoracoes_unidades
             SET estante_id = ?,
                 posicao = ?,
                 x_percent = ?
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id IS NULL`,
            [
                idEstante,
                posicao,
                xPercent,
                disponiveis[0].id,
                usuarioId
            ]
        );

        if (resultado.affectedRows !== 1) {
            throw falha(
                'Não foi possível colocar esta decoração.'
            );
        }

        await connection.commit();

        return {
            mensagem: 'Decoração adicionada!',
            unidadeId: Number(disponiveis[0].id),
            posicao,
            xPercent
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
                 posicao = NULL,
                 x_percent = NULL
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
    const idItem = validarItem(itemId);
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
             LIMIT 1
             FOR UPDATE`,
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
                 posicao = NULL,
                 x_percent = NULL
             WHERE id = ?
               AND usuario_id = ?`,
            [unidades[0].id, usuarioId]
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
    xPercent
) {
    const idUnidade = validarNumero(
        unidadeId,
        'Unidade'
    );

    const novaPosicao = validarPorcentagem(xPercent);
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
            `SELECT id, x_percent
             FROM usuario_decoracoes_unidades
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id = ?
             FOR UPDATE`,
            [idUnidade, usuarioId, idEstante]
        );

        if (!unidades.length) {
            throw falha(
                'Decoração não encontrada nesta prateleira.',
                404
            );
        }

        await connection.query(
            `UPDATE usuario_decoracoes_unidades
             SET x_percent = ?
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id = ?`,
            [
                novaPosicao,
                idUnidade,
                usuarioId,
                idEstante
            ]
        );

        await connection.commit();

        return {
            mensagem: 'Posição atualizada!',
            unidadeId: idUnidade,
            xPercent: novaPosicao
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function alterarCor(
    usuarioId,
    estanteId,
    unidadeId,
    corHex
) {
    const idUnidade = validarNumero(
        unidadeId,
        'Unidade'
    );

    const novaCor = validarCor(corHex);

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
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id = ?
             FOR UPDATE`,
            [idUnidade, usuarioId, idEstante]
        );

        if (!unidades.length) {
            throw falha(
                'Decoração não encontrada nesta prateleira.',
                404
            );
        }

        await connection.query(
            `UPDATE usuario_decoracoes_unidades
             SET cor_hex = ?
             WHERE id = ?
               AND usuario_id = ?
               AND estante_id = ?`,
            [
                novaCor,
                idUnidade,
                usuarioId,
                idEstante
            ]
        );

        await connection.commit();

        return {
            mensagem: novaCor
                ? 'Cor da decoração atualizada!'
                : 'Cor original restaurada!',
            unidadeId: idUnidade,
            corHex: novaCor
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
    alterarCor,
    removerUnidade,
    moverUnidade
};