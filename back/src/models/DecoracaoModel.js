const pool = require('../database/connection');

function falha(mensagem, statusCode = 400) {
    const error = new Error(mensagem);
    error.statusCode = statusCode;
    return error;
}

async function verificarEstante(connection, usuarioId, estanteId) {
    const [estantes] = await connection.query(
        `SELECT id FROM estantes
         WHERE id = ? AND usuario_id = ?`,
        [estanteId, usuarioId]
    );

    if (!estantes.length) {
        throw falha('Prateleira não encontrada.', 404);
    }
}

async function listar(usuarioId, estanteId) {
    await verificarEstante(pool, usuarioId, estanteId);

    const [inventario] = await pool.query(
        `SELECT ur.item_id
         FROM usuario_recompensas ur
         WHERE ur.usuario_id = ?
         AND ur.item_id BETWEEN 4 AND 21`,
        [usuarioId]
    );

    const [colocados] = await pool.query(
        `SELECT item_id, posicao
         FROM estante_decoracoes
         WHERE estante_id = ?
         ORDER BY posicao`,
        [estanteId]
    );

    return {
        inventario: inventario.map(item => Number(item.item_id)),
        colocados: colocados.map(item => ({
            itemId: Number(item.item_id),
            posicao: Number(item.posicao)
        }))
    };
}

async function adicionar(usuarioId, estanteId, itemId) {
    const id = Number(itemId);

    if (!Number.isInteger(id) || id < 4 || id > 21) {
        throw falha('Decoração inválida.');
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [estantes] = await connection.query(
            `SELECT id
             FROM estantes
             WHERE id = ? AND usuario_id = ?
             FOR UPDATE`,
            [estanteId, usuarioId]
        );

        if (!estantes.length) {
            throw falha('Prateleira não encontrada.', 404);
        }

        const [adquiridos] = await connection.query(
            `SELECT id FROM usuario_recompensas
             WHERE usuario_id = ? AND item_id = ?`,
            [usuarioId, id]
        );

        if (!adquiridos.length) {
            throw falha('Compre esta decoração na loja primeiro.');
        }

        const [colocados] = await connection.query(
            `SELECT item_id, posicao
             FROM estante_decoracoes
             WHERE estante_id = ?
             ORDER BY posicao`,
            [estanteId]
        );

        if (colocados.some(item => Number(item.item_id) === id)) {
            throw falha('Esta decoração já está nesta prateleira.');
        }

        if (colocados.length >= 6) {
            throw falha('Esta prateleira já possui seis decorações.');
        }

        const ocupadas = new Set(
            colocados.map(item => Number(item.posicao))
        );

        let posicao = 0;

        while (ocupadas.has(posicao)) {
            posicao++;
        }

        await connection.query(
            `INSERT INTO estante_decoracoes
             (estante_id, item_id, posicao)
             VALUES (?, ?, ?)`,
            [estanteId, id, posicao]
        );

        await connection.commit();

        return { mensagem: 'Decoração adicionada!' };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function remover(usuarioId, estanteId, itemId) {
    const id = Number(itemId);

    if (!Number.isInteger(id) || id < 4 || id > 21) {
        throw falha('Decoração inválida.');
    }

    await verificarEstante(pool, usuarioId, estanteId);

    await pool.query(
        `DELETE FROM estante_decoracoes
         WHERE estante_id = ? AND item_id = ?`,
        [estanteId, id]
    );

    return { mensagem: 'Decoração retirada da prateleira.' };
}

module.exports = {
    listar,
    adicionar,
    remover
};