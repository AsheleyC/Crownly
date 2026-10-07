const pool = require('../database/connection');

function criarData(valor) {
    if (!valor) return null;

    const [ano, mes, dia] = String(valor).split('-').map(Number);

    if (!ano || !mes || !dia) return null;

    return new Date(ano, mes - 1, dia, 12);
}

function diferencaDias(dataA, dataB) {
    const a = Date.UTC(dataA.getFullYear(), dataA.getMonth(), dataA.getDate());
    const b = Date.UTC(dataB.getFullYear(), dataB.getMonth(), dataB.getDate());

    return Math.round((b - a) / 86400000);
}

function calcularMelhorOfensiva(datas) {
    const datasOrdenadas = [...new Set(datas)].map(criarData).filter(Boolean).sort((a, b) => a - b);

    if (!datasOrdenadas.length) return 0;

    let atual = 1;
    let melhor = 1;

    for (let index = 1; index < datasOrdenadas.length; index++) {
        if (diferencaDias(datasOrdenadas[index - 1], datasOrdenadas[index]) === 1) {
            atual++;
            melhor = Math.max(melhor, atual);
        } else {
            atual = 1;
        }
    }

    return melhor;
}

async function buscarMetricas(connection, usuarioId) {
    const [sessoes] = await connection.query(
        `SELECT
            COUNT(*) AS total_sessoes,
            COUNT(DISTINCT DATE(iniciado_em)) AS dias_ativos,
            COALESCE(SUM(paginas_lidas), 0) AS paginas_lidas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_total_segundos,
            COALESCE(MAX(duracao_segundos), 0) AS maior_sessao_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL`,
        [usuarioId]
    );

    const [livros] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM biblioteca
         WHERE usuario_id = ?
         AND status = 'lido'`,
        [usuarioId]
    );

    const [dias] = await connection.query(
        `SELECT DISTINCT DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         ORDER BY DATE(iniciado_em)`,
        [usuarioId]
    );

    const base = sessoes[0] || {};

    return {
        totalSessoes: Number(base.total_sessoes) || 0,
        paginasLidas: Number(base.paginas_lidas) || 0,
        diasAtivos: Number(base.dias_ativos) || 0,
        livrosConcluidos: Number(livros[0]?.total) || 0,
        maiorSessaoMinutos: Math.floor((Number(base.maior_sessao_segundos) || 0) / 60),
        tempoTotalMinutos: Math.floor((Number(base.tempo_total_segundos) || 0) / 60),
        melhorOfensiva: calcularMelhorOfensiva(dias.map(item => item.data))
    };
}

function progressoDoCriterio(criterio, metricas) {
    const criterios = {
        total_sessoes: metricas.totalSessoes,
        paginas_lidas: metricas.paginasLidas,
        dias_ativos: metricas.diasAtivos,
        melhor_ofensiva: metricas.melhorOfensiva,
        livros_concluidos: metricas.livrosConcluidos,
        max_sessao_minutos: metricas.maiorSessaoMinutos,
        tempo_total_minutos: metricas.tempoTotalMinutos
    };

    return Number(criterios[criterio]) || 0;
}

async function sincronizar(usuarioId) {
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [usuarios] = await connection.query(
            `SELECT id, saldo_tokens
             FROM usuarios
             WHERE id = ?
             FOR UPDATE`,
            [usuarioId]
        );

        if (!usuarios.length) {
            const error = new Error('Usuário não encontrado.');
            error.statusCode = 404;
            throw error;
        }

        const metricas = await buscarMetricas(connection, usuarioId);

        const [conquistas] = await connection.query(
            `SELECT
                id,
                codigo,
                nome,
                descricao,
                categoria,
                criterio,
                nivel,
                meta,
                recompensa_tokens,
                icone,
                ordem
             FROM conquistas
             WHERE ativa = 1
             AND criterio IS NOT NULL
             ORDER BY ordem, id`
        );

        const [registros] = await connection.query(
            `SELECT
                conquista_id,
                progresso,
                desbloqueada,
                favorita,
                desbloqueada_em
             FROM usuario_conquistas
             WHERE usuario_id = ?`,
            [usuarioId]
        );

        const mapaRegistros = new Map(registros.map(item => [Number(item.conquista_id), item]));
        const novasConquistas = [];

        for (const conquista of conquistas) {
            const progresso = progressoDoCriterio(conquista.criterio, metricas);
            const meta = Number(conquista.meta) || 0;
            const atingiu = meta > 0 && progresso >= meta;
            const registro = mapaRegistros.get(Number(conquista.id));

            let desbloqueouAgora = false;

            if (!registro) {
                await connection.query(
                    `INSERT INTO usuario_conquistas
                    (usuario_id, conquista_id, progresso, desbloqueada, favorita, desbloqueada_em)
                    VALUES (?, ?, ?, ?, 0, ?)`,
                    [usuarioId, conquista.id, progresso, atingiu ? 1 : 0, atingiu ? new Date() : null]
                );

                desbloqueouAgora = atingiu;
            } else if (!Boolean(registro.desbloqueada) && atingiu) {
                await connection.query(
                    `UPDATE usuario_conquistas
                     SET progresso = ?,
                         desbloqueada = 1,
                         desbloqueada_em = NOW()
                     WHERE usuario_id = ?
                     AND conquista_id = ?`,
                    [progresso, usuarioId, conquista.id]
                );

                desbloqueouAgora = true;
            } else {
                await connection.query(
                    `UPDATE usuario_conquistas
                     SET progresso = ?
                     WHERE usuario_id = ?
                     AND conquista_id = ?`,
                    [progresso, usuarioId, conquista.id]
                );
            }

            if (desbloqueouAgora) {
                const recompensa = Number(conquista.recompensa_tokens) || 0;
                let recompensaCreditada = 0;

                if (recompensa > 0) {
                    const [movimento] = await connection.query(
                        `INSERT IGNORE INTO movimentos_tokens
                        (usuario_id, tipo, quantidade, origem, referencia_id, descricao)
                        VALUES (?, 'ganho', ?, 'conquista', ?, ?)`,
                        [usuarioId, recompensa, conquista.id, `Conquista: ${conquista.nome}`]
                    );

                    if (movimento.affectedRows > 0) {
                        await connection.query(
                            `UPDATE usuarios
                             SET saldo_tokens = saldo_tokens + ?
                             WHERE id = ?`,
                            [recompensa, usuarioId]
                        );

                        recompensaCreditada = recompensa;
                    }
                }

                novasConquistas.push({
                    id: conquista.id,
                    codigo: conquista.codigo,
                    nome: conquista.nome,
                    descricao: conquista.descricao,
                    icone: conquista.icone,
                    recompensaTokens: recompensaCreditada
                });
            }
        }

        const [lista] = await connection.query(
            `SELECT
                c.id,
                c.codigo,
                c.nome,
                c.descricao,
                c.categoria,
                c.criterio,
                c.nivel,
                c.meta,
                c.recompensa_tokens,
                c.icone,
                c.ordem,
                COALESCE(uc.progresso, 0) AS progresso,
                COALESCE(uc.desbloqueada, 0) AS desbloqueada,
                COALESCE(uc.favorita, 0) AS favorita,
                uc.desbloqueada_em
             FROM conquistas c
             LEFT JOIN usuario_conquistas uc
                ON uc.conquista_id = c.id
                AND uc.usuario_id = ?
             WHERE c.ativa = 1
             AND c.criterio IS NOT NULL
             ORDER BY c.ordem, c.id`,
            [usuarioId]
        );

        const [usuarioAtualizado] = await connection.query(
            `SELECT saldo_tokens
             FROM usuarios
             WHERE id = ?`,
            [usuarioId]
        );

        await connection.commit();

        const conquistasFormatadas = lista.map(item => ({
            id: item.id,
            codigo: item.codigo,
            nome: item.nome,
            descricao: item.descricao,
            categoria: item.categoria,
            criterio: item.criterio,
            nivel: Number(item.nivel) || 1,
            meta: Number(item.meta) || 0,
            recompensaTokens: Number(item.recompensa_tokens) || 0,
            icone: item.icone,
            ordem: Number(item.ordem) || 0,
            progresso: Number(item.progresso) || 0,
            desbloqueada: Boolean(item.desbloqueada),
            favorita: Boolean(item.favorita),
            desbloqueadaEm: item.desbloqueada_em || null
        }));

        return {
            saldoTokens: Number(usuarioAtualizado[0]?.saldo_tokens) || 0,
            totalConquistas: conquistasFormatadas.length,
            desbloqueadas: conquistasFormatadas.filter(item => item.desbloqueada).length,
            metricas,
            novasConquistas,
            conquistas: conquistasFormatadas
        };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

module.exports = { sincronizar };