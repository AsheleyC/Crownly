const pool = require('../database/connection');

function dataSql(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
}

function limitesPeriodo(periodo) {
    const agora = new Date();

    const inicio = new Date(
        agora.getFullYear(),
        agora.getMonth(),
        agora.getDate()
    );

    const fim = new Date(
        agora.getFullYear(),
        agora.getMonth(),
        agora.getDate(),
        23,
        59,
        59
    );

    if (periodo === 'semana') {
        const diaSemana = inicio.getDay();
        const distanciaSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;

        inicio.setDate(
            inicio.getDate() + distanciaSegunda
        );

        fim.setTime(
            inicio.getTime()
        );

        fim.setDate(
            fim.getDate() + 6
        );

        fim.setHours(
            23,
            59,
            59
        );
    }

    if (periodo === 'mes') {
        inicio.setDate(1);

        fim.setFullYear(
            inicio.getFullYear(),
            inicio.getMonth() + 1,
            0
        );

        fim.setHours(
            23,
            59,
            59
        );
    }

    if (periodo === 'ano') {
        inicio.setMonth(
            0,
            1
        );

        fim.setMonth(
            11,
            31
        );

        fim.setHours(
            23,
            59,
            59
        );
    }

    return {
        inicio,
        fim
    };
}

async function resumo(usuarioId, periodo) {
    const { inicio, fim } = limitesPeriodo(periodo);

    const inicioSql = `${dataSql(inicio)} 00:00:00`;
    const fimSql = `${dataSql(fim)} 23:59:59`;

    const [resumoRows] = await pool.query(
        `
        SELECT
            COUNT(*) AS totalSessoes,
            COALESCE(SUM(duracao_segundos), 0) AS tempoTotalSegundos,
            COALESCE(SUM(paginas_lidas), 0) AS paginasLidas,
            COUNT(DISTINCT DATE(iniciado_em)) AS diasAtivos
        FROM sessoes_leitura
        WHERE usuario_id = ?
          AND iniciado_em BETWEEN ? AND ?
          AND finalizado_em IS NOT NULL
        `,
        [
            usuarioId,
            inicioSql,
            fimSql
        ]
    );

    const resumoBase = resumoRows[0] || {};

    const [melhorDiaRows] = await pool.query(
        `
        SELECT
            DATE(iniciado_em) AS data,
            COALESCE(SUM(paginas_lidas), 0) AS paginas
        FROM sessoes_leitura
        WHERE usuario_id = ?
          AND iniciado_em BETWEEN ? AND ?
          AND finalizado_em IS NOT NULL
        GROUP BY DATE(iniciado_em)
        ORDER BY paginas DESC
        LIMIT 1
        `,
        [
            usuarioId,
            inicioSql,
            fimSql
        ]
    );

    const [livroMaisLidoRows] = await pool.query(
        `
        SELECT
            l.id AS livro_id,
            l.titulo,
            l.autor,
            l.capa_url,
            l.isbn,
            COALESCE(SUM(s.paginas_lidas), 0) AS paginasLidas,
            COALESCE(SUM(s.duracao_segundos), 0) AS tempoSegundos
        FROM sessoes_leitura s
        INNER JOIN livros l
            ON l.id = s.livro_id
        WHERE s.usuario_id = ?
          AND s.iniciado_em BETWEEN ? AND ?
          AND s.finalizado_em IS NOT NULL
        GROUP BY
            l.id,
            l.titulo,
            l.autor,
            l.capa_url,
            l.isbn
        ORDER BY paginasLidas DESC, tempoSegundos DESC
        LIMIT 1
        `,
        [
            usuarioId,
            inicioSql,
            fimSql
        ]
    );

    const [livrosConcluidosRows] = await pool.query(
        `
        SELECT COUNT(*) AS total
        FROM biblioteca
        WHERE usuario_id = ?
          AND status = 'lido'
        `,
        [
            usuarioId
        ]
    );

    let graficoRows = [];

    if (periodo === 'ano') {
        const [rows] = await pool.query(
            `
            SELECT
                MONTH(iniciado_em) AS periodo,
                COALESCE(SUM(paginas_lidas), 0) AS paginas
            FROM sessoes_leitura
            WHERE usuario_id = ?
              AND iniciado_em BETWEEN ? AND ?
              AND finalizado_em IS NOT NULL
            GROUP BY MONTH(iniciado_em)
            ORDER BY MONTH(iniciado_em)
            `,
            [
                usuarioId,
                inicioSql,
                fimSql
            ]
        );

        graficoRows = rows;
    } else {
        const [rows] = await pool.query(
            `
            SELECT
                DATE(iniciado_em) AS periodo,
                COALESCE(SUM(paginas_lidas), 0) AS paginas
            FROM sessoes_leitura
            WHERE usuario_id = ?
              AND iniciado_em BETWEEN ? AND ?
              AND finalizado_em IS NOT NULL
            GROUP BY DATE(iniciado_em)
            ORDER BY DATE(iniciado_em)
            `,
            [
                usuarioId,
                inicioSql,
                fimSql
            ]
        );

        graficoRows = rows;
    }

    const totalSessoes = Number(
        resumoBase.totalSessoes
    ) || 0;

    const tempoTotalSegundos = Number(
        resumoBase.tempoTotalSegundos
    ) || 0;

    const paginasLidas = Number(
        resumoBase.paginasLidas
    ) || 0;

    const diasAtivos = Number(
        resumoBase.diasAtivos
    ) || 0;

    return {
        periodo,
        inicio: dataSql(inicio),
        fim: dataSql(fim),
        diasAtivos,
        totalSessoes,
        tempoTotalSegundos,
        paginasLidas,
        mediaMinutosSessao: totalSessoes > 0
            ? Math.round(
                tempoTotalSegundos /
                totalSessoes /
                60
            )
            : 0,
        mediaPaginasSessao: totalSessoes > 0
            ? Math.round(
                paginasLidas /
                totalSessoes
            )
            : 0,
        paginasPorHora: tempoTotalSegundos > 0
            ? Math.round(
                paginasLidas /
                (
                    tempoTotalSegundos /
                    3600
                )
            )
            : 0,
        livrosConcluidos: Number(
            livrosConcluidosRows[0]?.total
        ) || 0,
        melhorDia: melhorDiaRows[0]
            ? {
                data: dataSql(
                    new Date(
                        melhorDiaRows[0].data
                    )
                ),
                paginas: Number(
                    melhorDiaRows[0].paginas
                ) || 0
            }
            : null,
        livroMaisLido: livroMaisLidoRows[0]
            ? {
                ...livroMaisLidoRows[0],
                paginasLidas: Number(
                    livroMaisLidoRows[0].paginasLidas
                ) || 0,
                tempoSegundos: Number(
                    livroMaisLidoRows[0].tempoSegundos
                ) || 0
            }
            : null,
        grafico: montarGrafico(
            periodo,
            inicio,
            fim,
            graficoRows
        )
    };
}

function montarGrafico(periodo, inicio, fim, rows) {
    if (periodo === 'ano') {
        const meses = [
            'Jan',
            'Fev',
            'Mar',
            'Abr',
            'Mai',
            'Jun',
            'Jul',
            'Ago',
            'Set',
            'Out',
            'Nov',
            'Dez'
        ];

        return meses.map((label, index) => {
            const encontrado = rows.find(
                item =>
                    Number(item.periodo) ===
                    index + 1
            );

            return {
                label,
                paginas: encontrado
                    ? Number(encontrado.paginas) || 0
                    : 0
            };
        });
    }

    const nomesSemana = [
        'Dom',
        'Seg',
        'Ter',
        'Qua',
        'Qui',
        'Sex',
        'Sáb'
    ];

    const resultado = [];

    const atual = new Date(
        inicio
    );

    while (atual <= fim) {
        const chave = dataSql(
            atual
        );

        const encontrado = rows.find(item => {
            return dataSql(
                new Date(item.periodo)
            ) === chave;
        });

        let label;

        if (periodo === 'semana') {
            label = nomesSemana[
                atual.getDay()
            ];
        } else {
            label = String(
                atual.getDate()
            );
        }

        resultado.push({
            label,
            paginas: encontrado
                ? Number(encontrado.paginas) || 0
                : 0
        });

        atual.setDate(
            atual.getDate() + 1
        );
    }

    return resultado;
}

module.exports = { resumo };