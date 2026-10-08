
const pool = require('../database/connection');

async function listarGeneros(req, res) {
    try {
        const [generos] = await pool.query(
            `SELECT id, nome
             FROM generos_literarios
             WHERE ativo = 1
             ORDER BY nome ASC`
        );

        return res.status(200).json({
            status: true,
            generos
        });
    } catch (error) {
        console.error('Erro ao listar gêneros:', error);

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível carregar os gêneros literários.'
        });
    }
}

async function buscarPreferencias(req, res) {
    try {
        const [generos] = await pool.query(
            `SELECT g.id, g.nome
             FROM usuario_generos ug
             INNER JOIN generos_literarios g ON g.id = ug.genero_id
             WHERE ug.usuario_id = ?
             ORDER BY g.nome ASC`,
            [req.usuarioId]
        );

        const [usuarios] = await pool.query(
            `SELECT onboarding_concluido
             FROM usuarios
             WHERE id = ?
             LIMIT 1`,
            [req.usuarioId]
        );

        if (!usuarios.length) {
            return res.status(404).json({
                status: false,
                mensagem: 'Usuário não encontrado.'
            });
        }

        return res.status(200).json({
            status: true,
            generos,
            onboarding_concluido: Boolean(usuarios[0].onboarding_concluido)
        });
    } catch (error) {
        console.error('Erro ao buscar preferências:', error);

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível carregar suas preferências.'
        });
    }
}

async function salvarPreferencias(req, res) {
    const generos = req.body?.generos;
    const concluirOnboarding = req.body?.concluirOnboarding === true;

    if (!Array.isArray(generos)) {
        return res.status(400).json({
            status: false,
            mensagem: 'Envie uma lista de gêneros.'
        });
    }

    if (generos.length > 50) {
        return res.status(400).json({
            status: false,
            mensagem: 'Você selecionou gêneros demais.'
        });
    }

    const ids = generos.map(Number);

    if (ids.some(id => !Number.isSafeInteger(id) || id <= 0)) {
        return res.status(400).json({
            status: false,
            mensagem: 'A seleção contém gêneros inválidos.'
        });
    }

    const idsUnicos = [...new Set(ids)];

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [usuarios] = await connection.query(
            `SELECT id
             FROM usuarios
             WHERE id = ?
             FOR UPDATE`,
            [req.usuarioId]
        );

        if (!usuarios.length) {
            await connection.rollback();

            return res.status(404).json({
                status: false,
                mensagem: 'Usuário não encontrado.'
            });
        }

        if (idsUnicos.length > 0) {
            const marcadores = idsUnicos.map(() => '?').join(', ');

            const [generosValidos] = await connection.query(
                `SELECT id
                 FROM generos_literarios
                 WHERE ativo = 1 AND id IN (${marcadores})`,
                idsUnicos
            );

            if (generosValidos.length !== idsUnicos.length) {
                await connection.rollback();

                return res.status(400).json({
                    status: false,
                    mensagem: 'Um ou mais gêneros selecionados não estão disponíveis.'
                });
            }
        }

        await connection.query(
            'DELETE FROM usuario_generos WHERE usuario_id = ?',
            [req.usuarioId]
        );

        if (idsUnicos.length > 0) {
            const valores = idsUnicos.map(() => '(?, ?)').join(', ');
            const parametros = idsUnicos.flatMap(id => [req.usuarioId, id]);

            await connection.query(
                `INSERT INTO usuario_generos (usuario_id, genero_id)
                 VALUES ${valores}`,
                parametros
            );
        }

        if (concluirOnboarding) {
            await connection.query(
                `UPDATE usuarios
                 SET onboarding_concluido = 1
                 WHERE id = ?`,
                [req.usuarioId]
            );
        }

        const [generosSalvos] = await connection.query(
            `SELECT g.id, g.nome
             FROM usuario_generos ug
             INNER JOIN generos_literarios g ON g.id = ug.genero_id
             WHERE ug.usuario_id = ?
             ORDER BY g.nome ASC`,
            [req.usuarioId]
        );

        const [usuarioAtualizado] = await connection.query(
            `SELECT onboarding_concluido
             FROM usuarios
             WHERE id = ?
             LIMIT 1`,
            [req.usuarioId]
        );

        await connection.commit();

        return res.status(200).json({
            status: true,
            mensagem: 'Suas preferências foram salvas com sucesso.',
            generos: generosSalvos,
            onboarding_concluido: Boolean(usuarioAtualizado[0].onboarding_concluido)
        });
    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error('Erro ao desfazer transação:', rollbackError);
            }
        }

        console.error('Erro ao salvar preferências:', error);

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível salvar suas preferências.'
        });
    } finally {
        connection?.release();
    }
}

module.exports = { listarGeneros, buscarPreferencias, salvarPreferencias };
