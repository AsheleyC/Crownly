const pool = require('../database/connection');

const ITENS = [
    {
        id: 1,
        nome: 'Coroa de Lavanda',
        descricao: 'Uma coroa delicada para quem está começando sua jornada literária.',
        preco: 10,
        icone: 'flower-outline',
        tipo: 'coroa'
    },
    {
        id: 2,
        nome: 'Coroa Estelar',
        descricao: 'Uma coroa inspirada nas histórias escritas nas estrelas.',
        preco: 50,
        icone: 'sparkles-outline',
        tipo: 'coroa'
    },
    {
        id: 3,
        nome: 'Coroa Real',
        descricao: 'Uma coroa especial para leitores que colecionam grandes conquistas.',
        preco: 150,
        icone: 'diamond-outline',
        tipo: 'coroa'
    },
    {
        id: 4,
        nome: 'Vasinho de Lavanda',
        descricao: 'Decoração para suas prateleiras.',
        preco: 20,
        icone: 'flower-outline',
        tipo: 'decoracao'
    },
    {
        id: 5,
        nome: 'Vela Literária',
        descricao: 'Uma vela aconchegante.',
        preco: 25,
        icone: 'flame-outline',
        tipo: 'decoracao'
    },
    {
        id: 6,
        nome: 'Cristal Encantado',
        descricao: 'Um cristal mágico.',
        preco: 45,
        icone: 'diamond-outline',
        tipo: 'decoracao'
    },
    {
        id: 7,
        nome: 'Estrelas',
        descricao: 'Um toque celestial.',
        preco: 25,
        icone: 'star-outline',
        tipo: 'decoracao'
    },
    {
        id: 8,
        nome: 'Gatinho',
        descricao: 'Um companheiro de leitura.',
        preco: 60,
        icone: 'paw-outline',
        tipo: 'decoracao'
    },
    {
        id: 9,
        nome: 'Mini Castelo',
        descricao: 'Um castelo de fantasia.',
        preco: 75,
        icone: 'business-outline',
        tipo: 'decoracao'
    },
    {
        id: 10,
        nome: 'Lua Crescente',
        descricao: 'Decoração lunar.',
        preco: 35,
        icone: 'moon-outline',
        tipo: 'decoracao'
    },
    {
        id: 11,
        nome: 'Borboleta',
        descricao: 'Um detalhe delicado.',
        preco: 25,
        icone: 'color-wand-outline',
        tipo: 'decoracao'
    },
    {
        id: 12,
        nome: 'Poção Mágica',
        descricao: 'Direto de uma fantasia.',
        preco: 40,
        icone: 'flask-outline',
        tipo: 'decoracao'
    },
    {
        id: 13,
        nome: 'Flor Encantada',
        descricao: 'Uma flor especial.',
        preco: 30,
        icone: 'rose-outline',
        tipo: 'decoracao'
    },
    {
        id: 14,
        nome: 'Coração',
        descricao: 'Para uma estante romântica.',
        preco: 20,
        icone: 'heart-outline',
        tipo: 'decoracao'
    },
    {
        id: 15,
        nome: 'Troféu Real',
        descricao: 'Uma miniatura dourada.',
        preco: 80,
        icone: 'trophy-outline',
        tipo: 'decoracao'
    },
    {
        id: 16,
        nome: 'Café Literário',
        descricao: 'Uma xícara aconchegante.',
        preco: 30,
        icone: 'cafe-outline',
        tipo: 'decoracao'
    },
    {
        id: 17,
        nome: 'Corujinha',
        descricao: 'Símbolo de sabedoria.',
        preco: 50,
        icone: 'eye-outline',
        tipo: 'decoracao'
    },
    {
        id: 18,
        nome: 'Chave Antiga',
        descricao: 'A chave de uma nova história.',
        preco: 35,
        icone: 'key-outline',
        tipo: 'decoracao'
    },
    {
        id: 19,
        nome: 'Planeta',
        descricao: 'Para fãs de ficção científica.',
        preco: 50,
        icone: 'planet-outline',
        tipo: 'decoracao'
    },
    {
        id: 20,
        nome: 'Livro Mágico',
        descricao: 'Uma miniatura encantada.',
        preco: 55,
        icone: 'book-outline',
        tipo: 'decoracao'
    },
    {
        id: 21,
        nome: 'Sol Dourado',
        descricao: 'Uma decoração luminosa.',
        preco: 40,
        icone: 'sunny-outline',
        tipo: 'decoracao'
    }
];

function erroUsuario(mensagem, statusCode = 400) {
    const erro = new Error(mensagem);
    erro.statusCode = statusCode;
    return erro;
}

async function listar(usuarioId) {
    const [usuarios] = await pool.query(
        'SELECT saldo_tokens FROM usuarios WHERE id = ?',
        [usuarioId]
    );

    if (!usuarios.length) {
        throw erroUsuario('Usuário não encontrado.', 404);
    }

    const [adquiridos] = await pool.query(
        `SELECT item_id, equipada, adquirida_em
         FROM usuario_recompensas
         WHERE usuario_id = ?`,
        [usuarioId]
    );

    const [unidades] = await pool.query(
        `SELECT item_id, COUNT(*) AS quantidade
         FROM usuario_decoracoes_unidades
         WHERE usuario_id = ?
         GROUP BY item_id`,
        [usuarioId]
    );

    const mapaAdquiridos = new Map(
        adquiridos.map(registro => [
            Number(registro.item_id),
            registro
        ])
    );

    const mapaQuantidades = new Map(
        unidades.map(registro => [
            Number(registro.item_id),
            Number(registro.quantidade)
        ])
    );

    return {
        saldoTokens: Number(usuarios[0].saldo_tokens) || 0,
        itens: ITENS.map(item => {
            const registro = mapaAdquiridos.get(item.id);

            const quantidade = item.tipo === 'decoracao'
                ? mapaQuantidades.get(item.id) || 0
                : registro ? 1 : 0;

            return {
                ...item,
                adquirido: quantidade > 0,
                equipado: item.tipo === 'coroa'
                    ? Boolean(registro?.equipada)
                    : false,
                quantidade,
                adquiridoEm: registro?.adquirida_em || null
            };
        })
    };
}

async function comprar(usuarioId, itemId) {
    const id = Number(itemId);

    const item = ITENS.find(
        produto => produto.id === id
    );

    if (!item) {
        throw erroUsuario('Recompensa não encontrada.', 404);
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [usuarios] = await connection.query(
            `SELECT saldo_tokens
             FROM usuarios
             WHERE id = ?
             FOR UPDATE`,
            [usuarioId]
        );

        if (!usuarios.length) {
            throw erroUsuario('Usuário não encontrado.', 404);
        }

        if (item.tipo === 'coroa') {
            const [existentes] = await connection.query(
                `SELECT id
                 FROM usuario_recompensas
                 WHERE usuario_id = ?
                   AND item_id = ?`,
                [usuarioId, id]
            );

            if (existentes.length) {
                throw erroUsuario(
                    'Você já possui esta coroa.',
                    409
                );
            }
        }

        const saldo = Number(
            usuarios[0].saldo_tokens
        ) || 0;

        if (saldo < item.preco) {
            throw erroUsuario(
                'Você não tem tokens suficientes.'
            );
        }

        const [debito] = await connection.query(
            `UPDATE usuarios
             SET saldo_tokens = saldo_tokens - ?
             WHERE id = ?
               AND saldo_tokens >= ?`,
            [
                item.preco,
                usuarioId,
                item.preco
            ]
        );

        if (debito.affectedRows !== 1) {
            throw erroUsuario('Saldo insuficiente.');
        }

        if (item.tipo === 'coroa') {
            await connection.query(
                `INSERT INTO usuario_recompensas
                 (usuario_id, item_id, equipada)
                 VALUES (?, ?, 0)`,
                [usuarioId, id]
            );
        } else {
            await connection.query(
                `INSERT INTO usuario_recompensas
                 (usuario_id, item_id, equipada)
                 VALUES (?, ?, 0)
                 ON DUPLICATE KEY UPDATE id = id`,
                [usuarioId, id]
            );

            await connection.query(
                `INSERT INTO usuario_decoracoes_unidades
                 (usuario_id, item_id)
                 VALUES (?, ?)`,
                [usuarioId, id]
            );
        }

        await connection.query(
            `INSERT INTO movimentos_tokens
             (usuario_id, tipo, quantidade, origem, referencia_id, descricao)
             VALUES (?, 'gasto', ?, 'loja', ?, ?)`,
            [
                usuarioId,
                item.preco,
                id,
                `Resgate: ${item.nome}`
            ]
        );

        await connection.commit();

        return {
            mensagem: item.tipo === 'decoracao'
                ? `${item.nome} adicionada ao inventário!`
                : `${item.nome} desbloqueada!`,
            item,
            saldoTokens: saldo - item.preco
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function equipar(usuarioId, itemId) {
    const id = Number(itemId);

    const item = ITENS.find(
        produto => produto.id === id
    );

    if (!item) {
        throw erroUsuario('Recompensa não encontrada.', 404);
    }

    if (item.tipo !== 'coroa') {
        throw erroUsuario(
            'Decorações são colocadas nas prateleiras, não no perfil.'
        );
    }

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [usuarios] = await connection.query(
            `SELECT id
             FROM usuarios
             WHERE id = ?
             FOR UPDATE`,
            [usuarioId]
        );

        if (!usuarios.length) {
            throw erroUsuario('Usuário não encontrado.', 404);
        }

        const [adquiridos] = await connection.query(
            `SELECT id
             FROM usuario_recompensas
             WHERE usuario_id = ?
               AND item_id = ?`,
            [usuarioId, id]
        );

        if (!adquiridos.length) {
            throw erroUsuario(
                'Desbloqueie esta recompensa primeiro.'
            );
        }

        await connection.query(
            `UPDATE usuario_recompensas
             SET equipada = 0
             WHERE usuario_id = ?
               AND item_id BETWEEN 1 AND 3`,
            [usuarioId]
        );

        await connection.query(
            `UPDATE usuario_recompensas
             SET equipada = 1
             WHERE usuario_id = ?
               AND item_id = ?`,
            [usuarioId, id]
        );

        await connection.commit();

        return {
            mensagem: `${item.nome} equipada!`,
            item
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
    comprar,
    equipar
};