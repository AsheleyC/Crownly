const pool = require('../database/connection');

async function buscarAtividadeAno(usuarioId, ano) {
    const [dias] = await pool.query(
        `SELECT
            DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data,
            COUNT(*) AS sessoes,
            COALESCE(SUM(paginas_lidas), 0) AS paginas_lidas,
            COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         AND YEAR(iniciado_em) = ?
         GROUP BY DATE(iniciado_em)
         ORDER BY DATE(iniciado_em)`,
        [usuarioId, ano]
    );

    return dias.map(dia => ({
        data: dia.data,
        sessoes: Number(dia.sessoes) || 0,
        paginasLidas: Number(dia.paginas_lidas) || 0,
        tempoSegundos: Number(dia.tempo_segundos) || 0
    }));
}

async function buscarTodosDiasLeitura(usuarioId) {
    const [dias] = await pool.query(
        `SELECT DISTINCT DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data
         FROM sessoes_leitura
         WHERE usuario_id = ?
         AND finalizado_em IS NOT NULL
         ORDER BY DATE(iniciado_em)`,
        [usuarioId]
    );

    return dias.map(item => item.data);
}

async function buscarSessoesDia(usuarioId, data) {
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
            s.duracao_segundos,
            s.tempo_pausado_segundos,
            DATE_FORMAT(s.iniciado_em, '%Y-%m-%dT%H:%i:%s') AS iniciado_em,
            DATE_FORMAT(s.finalizado_em, '%Y-%m-%dT%H:%i:%s') AS finalizado_em
         FROM sessoes_leitura s
         INNER JOIN livros l ON l.id = s.livro_id
         LEFT JOIN biblioteca b ON b.usuario_id = s.usuario_id AND b.livro_id = s.livro_id
         WHERE s.usuario_id = ?
         AND s.finalizado_em IS NOT NULL
         AND DATE(s.iniciado_em) = ?
         ORDER BY s.iniciado_em ASC`,
        [usuarioId, data]
    );

    return sessoes.map(sessao => ({
        id: sessao.id,
        livroId: sessao.livro_id,
        titulo: sessao.titulo,
        autor: sessao.autor,
        isbn: sessao.isbn,
        capa_url: sessao.capa_url,
        paginaInicial: Number(sessao.pagina_inicial) || 0,
        paginaFinal: Number(sessao.pagina_final) || 0,
        paginasLidas: Number(sessao.paginas_lidas) || 0,
        duracaoSegundos: Number(sessao.duracao_segundos) || 0,
        tempoPausadoSegundos: Number(sessao.tempo_pausado_segundos) || 0,
        iniciadoEm: sessao.iniciado_em,
        finalizadoEm: sessao.finalizado_em
    }));
}

module.exports = { buscarAtividadeAno, buscarTodosDiasLeitura, buscarSessoesDia };