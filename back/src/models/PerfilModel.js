const pool = require('../database/connection');

async function buscarEstatisticas(usuarioId) {
  const [livros] = await pool.query(`SELECT COUNT(*) AS total FROM biblioteca WHERE usuario_id = ? AND status = 'lido'`, [usuarioId]);

  const [sessoes] = await pool.query(
    `SELECT COUNT(*) AS total_sessoes, COALESCE(SUM(duracao_segundos), 0) AS tempo_total_segundos, COALESCE(SUM(paginas_lidas), 0) AS paginas_lidas
     FROM sessoes_leitura
     WHERE usuario_id = ?`,
    [usuarioId]
  );

  const [dias] = await pool.query(
    `SELECT DISTINCT DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data
     FROM sessoes_leitura
     WHERE usuario_id = ?
     ORDER BY data DESC`,
    [usuarioId]
  );

  return {
    livrosFinalizados: Number(livros[0].total) || 0,
    totalSessoes: Number(sessoes[0].total_sessoes) || 0,
    tempoTotalSegundos: Number(sessoes[0].tempo_total_segundos) || 0,
    paginasLidas: Number(sessoes[0].paginas_lidas) || 0,
    diasLeitura: dias.map(item => item.data)
  };
}

async function buscarAtividadeAno(usuarioId, ano) {
  const [dias] = await pool.query(
    `SELECT
      DATE_FORMAT(iniciado_em, '%Y-%m-%d') AS data,
      COUNT(*) AS sessoes,
      COALESCE(SUM(duracao_segundos), 0) AS tempo_segundos,
      COALESCE(SUM(paginas_lidas), 0) AS paginas
     FROM sessoes_leitura
     WHERE usuario_id = ?
     AND YEAR(iniciado_em) = ?
     GROUP BY DATE(iniciado_em)
     ORDER BY data`,
    [usuarioId, ano]
  );

  return dias.map(item => ({
    data: item.data,
    sessoes: Number(item.sessoes) || 0,
    tempoSegundos: Number(item.tempo_segundos) || 0,
    paginas: Number(item.paginas) || 0
  }));
}

module.exports = { buscarEstatisticas, buscarAtividadeAno }; 