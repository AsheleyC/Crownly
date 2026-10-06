const pool = require('../database/connection');

const diasSemana = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function doisDigitos(valor) {
    return String(valor).padStart(2, '0');
}

function dataLocal(data) {
    return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

function criarData(valor) {
    return new Date(`${valor}T12:00:00`);
}

function adicionarDias(data, quantidade) {
    const novaData = new Date(data);
    novaData.setDate(novaData.getDate() + quantidade);
    return novaData;
}

function obterIntervalo(periodo) {
    const hoje = new Date();

    hoje.setHours(12, 0, 0, 0);

    if (periodo === 'mes') {
        const inicio = new Date(
            hoje.getFullYear(),
            hoje.getMonth(),
            1,
            12
        );

        const fim = new Date(
            hoje.getFullYear(),
            hoje.getMonth() + 1,
            0,
            12
        );

        return {
            inicio: dataLocal(inicio),
            fim: dataLocal(fim)
        };
    }

    if (periodo === 'ano') {
        const inicio = new Date(
            hoje.getFullYear(),
            0,
            1,
            12
        );

        const fim = new Date(
            hoje.getFullYear(),
            11,
            31,
            12
        );

        return {
            inicio: dataLocal(inicio),
            fim: dataLocal(fim)
        };
    }

    const diaSemana = hoje.getDay();
    const distanciaSegunda = diaSemana === 0 ? -6 : 1 - diaSemana;
    const inicio = adicionarDias(hoje, distanciaSegunda);
    const fim = adicionarDias(inicio, 6);

    return {
        inicio: dataLocal(inicio),
        fim: dataLocal(fim)
    };
}

async function buscarResumoBase(usuarioId, inicio, fim) {
    const [resultado] = await pool.query(
        `SELECT
            COUNT(*) AS total_sessoes,
            COUNT(DISTINCT DATE(iniciado_em)) AS dias_ativos,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_total_segundos,
            COALESCE(SUM(paginas_lidas), 0) AS paginas_lidas
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND DATE(iniciado_em) BETWEEN ? AND ?`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    return resultado[0];
}

async function buscarLivrosConcluidos(usuarioId, inicio, fim) {
    const [resultado] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM biblioteca
         WHERE usuario_id = ?
         AND status = 'lido'
         AND data_fim IS NOT NULL
         AND DATE(data_fim) BETWEEN ? AND ?`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    return Number(resultado[0]?.total) || 0;
}

async function buscarMelhorDia(usuarioId, inicio, fim) {
    const [dias] = await pool.query(
        `SELECT
            DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data,
            COUNT(*) AS sessoes,
            COALESCE(SUM(paginas_lidas), 0) AS paginas_lidas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND DATE(iniciado_em) BETWEEN ? AND ?
         GROUP BY DATE(iniciado_em)
         ORDER BY paginas_lidas DESC, tempo_segundos DESC, data ASC
         LIMIT 1`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    if (!dias.length) return null;

    return {
        data: dias[0].data,
        sessoes: Number(dias[0].sessoes) || 0,
        paginasLidas: Number(dias[0].paginas_lidas) || 0,
        tempoSegundos: Number(dias[0].tempo_segundos) || 0
    };
}

async function buscarLivroMaisLido(usuarioId, inicio, fim) {
    const [livros] = await pool.query(
        `SELECT
            l.id AS livro_id,
            l.titulo,
            l.autor,
            l.isbn,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url,
            COUNT(s.id) AS sessoes,
            COALESCE(SUM(s.paginas_lidas), 0) AS paginas_lidas,
            COALESCE(SUM(s.duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura s
         INNER JOIN livros l ON l.id = s.livro_id
         LEFT JOIN biblioteca b ON b.usuario_id = s.usuario_id AND b.livro_id = s.livro_id
         WHERE s.usuario_id = ?
         AND s.finalizado_em IS NOT NULL
         AND DATE(s.iniciado_em) BETWEEN ? AND ?
         GROUP BY
            l.id,
            l.titulo,
            l.autor,
            l.isbn,
            b.capa_personalizada_url,
            l.capa_url
         ORDER BY paginas_lidas DESC, tempo_segundos DESC, sessoes DESC
         LIMIT 1`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    if (!livros.length) return null;

    return {
        livroId: livros[0].livro_id,
        titulo: livros[0].titulo,
        autor: livros[0].autor,
        isbn: livros[0].isbn,
        capa_url: livros[0].capa_url,
        sessoes: Number(livros[0].sessoes) || 0,
        paginasLidas: Number(livros[0].paginas_lidas) || 0,
        tempoSegundos: Number(livros[0].tempo_segundos) || 0
    };
}

async function buscarGraficoSemana(usuarioId, inicio, fim) {
    const [resultado] = await pool.query(
        `SELECT
            DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS chave,
            COUNT(*) AS sessoes,
            COALESCE(SUM(paginas_lidas), 0) AS paginas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND DATE(iniciado_em) BETWEEN ? AND ?
         GROUP BY DATE(iniciado_em)
         ORDER BY DATE(iniciado_em)`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    const mapa = new Map(
        resultado.map(item => [
            item.chave,
            item
        ])
    );

    const primeiraData = criarData(inicio);

    return Array.from({ length: 7 }, (_, index) => {
        const data = adicionarDias(primeiraData, index);
        const chave = dataLocal(data);
        const encontrado = mapa.get(chave);

        return {
            chave,
            label: diasSemana[index],
            paginas: Number(encontrado?.paginas) || 0,
            tempoSegundos: Number(encontrado?.tempo_segundos) || 0,
            sessoes: Number(encontrado?.sessoes) || 0
        };
    });
}

async function buscarGraficoMes(usuarioId, inicio, fim) {
    const [resultado] = await pool.query(
        `SELECT
            DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS chave,
            COUNT(*) AS sessoes,
            COALESCE(SUM(paginas_lidas), 0) AS paginas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND DATE(iniciado_em) BETWEEN ? AND ?
         GROUP BY DATE(iniciado_em)
         ORDER BY DATE(iniciado_em)`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    const mapa = new Map(
        resultado.map(item => [
            item.chave,
            item
        ])
    );

    const primeiraData = criarData(inicio);
    const ultimaData = criarData(fim);
    const totalDias = ultimaData.getDate();

    return Array.from({ length: totalDias }, (_, index) => {
        const data = new Date(
            primeiraData.getFullYear(),
            primeiraData.getMonth(),
            index + 1,
            12
        );

        const chave = dataLocal(data);
        const encontrado = mapa.get(chave);

        return {
            chave,
            label: String(index + 1),
            paginas: Number(encontrado?.paginas) || 0,
            tempoSegundos: Number(encontrado?.tempo_segundos) || 0,
            sessoes: Number(encontrado?.sessoes) || 0
        };
    });
}

async function buscarGraficoAno(usuarioId, inicio, fim) {
    const [resultado] = await pool.query(
        `SELECT
            MONTH(iniciado_em) AS bloco,
            COUNT(*) AS sessoes,
            COALESCE(SUM(paginas_lidas), 0) AS paginas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND DATE(iniciado_em) BETWEEN ? AND ?
         GROUP BY MONTH(iniciado_em)
         ORDER BY bloco`,
        [
            usuarioId,
            inicio,
            fim
        ]
    );

    const mapa = new Map(
        resultado.map(item => [
            Number(item.bloco),
            item
        ])
    );

    return meses.map((label, index) => {
        const bloco = index + 1;
        const encontrado = mapa.get(bloco);

        return {
            chave: String(bloco),
            label,
            paginas: Number(encontrado?.paginas) || 0,
            tempoSegundos: Number(encontrado?.tempo_segundos) || 0,
            sessoes: Number(encontrado?.sessoes) || 0
        };
    });
}

async function buscarGrafico(usuarioId, periodo, inicio, fim) {
    if (periodo === 'mes') {
        return buscarGraficoMes(
            usuarioId,
            inicio,
            fim
        );
    }

    if (periodo === 'ano') {
        return buscarGraficoAno(
            usuarioId,
            inicio,
            fim
        );
    }

    return buscarGraficoSemana(
        usuarioId,
        inicio,
        fim
    );
}

async function buscarResumo(usuarioId, periodo = 'semana') {
    const intervalo = obterIntervalo(periodo);

    const [
        base,
        livrosConcluidos,
        melhorDia,
        livroMaisLido,
        grafico
    ] = await Promise.all([
        buscarResumoBase(
            usuarioId,
            intervalo.inicio,
            intervalo.fim
        ),
        buscarLivrosConcluidos(
            usuarioId,
            intervalo.inicio,
            intervalo.fim
        ),
        buscarMelhorDia(
            usuarioId,
            intervalo.inicio,
            intervalo.fim
        ),
        buscarLivroMaisLido(
            usuarioId,
            intervalo.inicio,
            intervalo.fim
        ),
        buscarGrafico(
            usuarioId,
            periodo,
            intervalo.inicio,
            intervalo.fim
        )
    ]);

    const totalSessoes = Number(base.total_sessoes) || 0;
    const diasAtivos = Number(base.dias_ativos) || 0;
    const tempoTotalSegundos = Number(base.tempo_total_segundos) || 0;
    const paginasLidas = Number(base.paginas_lidas) || 0;

    const mediaMinutosSessao = totalSessoes > 0
        ? Number(
            (
                tempoTotalSegundos /
                60 /
                totalSessoes
            ).toFixed(1)
        )
        : 0;

    const mediaPaginasSessao = totalSessoes > 0
        ? Number(
            (
                paginasLidas /
                totalSessoes
            ).toFixed(1)
        )
        : 0;

    const paginasPorHora = tempoTotalSegundos > 0
        ? Number(
            (
                paginasLidas *
                3600 /
                tempoTotalSegundos
            ).toFixed(1)
        )
        : 0;

    return {
        periodo,
        inicio: intervalo.inicio,
        fim: intervalo.fim,
        diasAtivos,
        totalSessoes,
        tempoTotalSegundos,
        paginasLidas,
        mediaMinutosSessao,
        mediaPaginasSessao,
        paginasPorHora,
        livrosConcluidos,
        melhorDia,
        livroMaisLido,
        grafico
    };
}

async function buscarHistoricoSessoes(usuarioId, pagina = 1, limite = 20) {
    const offset = (pagina - 1) * limite;

    const [contagem] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL`,
        [usuarioId]
    );

    const total = Number(contagem[0]?.total) || 0;

    const [sessoes] = await pool.query(
        `SELECT
            s.id,
            s.livro_id,
            l.titulo,
            l.autor,
            l.isbn,
            COALESCE(NULLIF(b.capa_personalizada_url, ''), l.capa_url) AS capa_url,
            s.pagina_inicial,
            s.pagina_final,
            s.paginas_lidas,
            DATE_FORMAT(s.iniciado_em, '%Y-%m-%dT%H:%i:%s') AS iniciado_em,
            DATE_FORMAT(s.finalizado_em, '%Y-%m-%dT%H:%i:%s') AS finalizado_em,
            s.duracao_segundos,
            COALESCE(s.tempo_pausado_segundos, 0) AS tempo_pausado_segundos
         FROM sessoes_leitura s
         INNER JOIN livros l ON l.id = s.livro_id
         LEFT JOIN biblioteca b ON b.usuario_id = s.usuario_id AND b.livro_id = s.livro_id
         WHERE s.usuario_id = ?
         AND s.finalizado_em IS NOT NULL
         ORDER BY s.finalizado_em DESC, s.id DESC
         LIMIT ? OFFSET ?`,
        [
            usuarioId,
            limite,
            offset
        ]
    );

    const itens = sessoes.map(sessao => {
        const paginasLidas = Number(sessao.paginas_lidas) || 0;
        const duracaoSegundos = Number(sessao.duracao_segundos) || 0;

        return {
            id: sessao.id,
            livroId: sessao.livro_id,
            titulo: sessao.titulo,
            autor: sessao.autor,
            isbn: sessao.isbn,
            capa_url: sessao.capa_url,
            paginaInicial: Number(sessao.pagina_inicial) || 0,
            paginaFinal: Number(sessao.pagina_final) || 0,
            paginasLidas,
            iniciadoEm: sessao.iniciado_em,
            finalizadoEm: sessao.finalizado_em,
            duracaoSegundos,
            tempoPausadoSegundos: Number(sessao.tempo_pausado_segundos) || 0,
            paginasPorMinuto: duracaoSegundos > 0
                ? Number(
                    (
                        paginasLidas *
                        60 /
                        duracaoSegundos
                    ).toFixed(2)
                )
                : 0
        };
    });

    return {
        pagina,
        limite,
        total,
        temMais: offset + itens.length < total,
        sessoes: itens
    };
}

module.exports = { buscarResumo, buscarHistoricoSessoes };