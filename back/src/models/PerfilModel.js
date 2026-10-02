const pool = require('../database/connection');

async function buscarEstatisticas(usuarioId) {
    const [[livros]] = await pool.query(`
    SELECT COUNT(*) AS total
    FROM biblioteca
    WHERE usuario_id = ? AND status = 'lido'
  `, [usuarioId]);

    const [[sessoes]] = await pool.query(`
    SELECT
      COUNT(*) AS total_sessoes,
      COALESCE(SUM(duracao_segundos), 0) AS tempo_total,
      COALESCE(SUM(paginas_lidas), 0) AS paginas_lidas
    FROM sessoes_leitura
    WHERE usuario_id = ?
  `, [usuarioId]);

    const [dias] = await pool.query(`
    SELECT DISTINCT DATE(iniciado_em) AS data
    FROM sessoes_leitura
    WHERE usuario_id = ?
    ORDER BY data DESC
  `, [usuarioId]);

    return {
        livrosFinalizados: Number(livros.total),
        totalSessoes: Number(sessoes.total_sessoes),
        tempoTotalSegundos: Number(sessoes.tempo_total),
        paginasLidas: Number(sessoes.paginas_lidas),
        diasLeitura: dias.map(item => item.data)
    };
}

module.exports = { buscarEstatisticas };