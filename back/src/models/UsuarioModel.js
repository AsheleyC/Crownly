const pool = require('../database/connection');

async function buscarPorEmailOuUsername(email, username) {
    const [usuarios] = await pool.query(
        `
      SELECT id, nome, username, email, senha_hash, foto_url, tema
      FROM usuarios
      WHERE email = ? OR username = ?
      LIMIT 1
    `,
        [email, username]
    );

    return usuarios[0];
}

async function criar(nome, username, email, senhaHash) {
    const [resultado] = await pool.query(
        `
      INSERT INTO usuarios
      (nome, username, email, senha_hash)
      VALUES (?, ?, ?, ?)
    `,
        [nome, username, email, senhaHash]
    );

    return resultado.insertId;
}

async function buscarPorId(id) {
    const [usuarios] = await pool.query(
        `
      SELECT
        id,
        nome,
        username,
        email,
        foto_url,
        tema,
        criado_em
      FROM usuarios
      WHERE id = ?
    `,
        [id]
    );

    return usuarios[0];
}

module.exports = {
    buscarPorEmailOuUsername,
    criar,
    buscarPorId
};