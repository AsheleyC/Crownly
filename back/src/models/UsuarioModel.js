const pool = require('../database/connection');

async function buscarPorEmail(email) {
    const valor = String(email || '').trim().toLowerCase();

    if (!valor) return null;

    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, criado_em, atualizado_em
         FROM usuarios
         WHERE LOWER(email) = LOWER(?)
         LIMIT 1`,
        [valor]
    );

    return usuarios[0] || null;
}

async function buscarPorUsername(username) {
    const valor = String(username || '').trim();

    if (!valor) return null;

    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, criado_em, atualizado_em
         FROM usuarios
         WHERE LOWER(username) = LOWER(?)
         LIMIT 1`,
        [valor]
    );

    return usuarios[0] || null;
}

async function buscarPorEmailOuUsername(identificador) {
    const valor = String(identificador || '').trim();

    if (!valor) return null;

    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, criado_em, atualizado_em
         FROM usuarios
         WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)
         LIMIT 1`,
        [valor, valor]
    );

    return usuarios[0] || null;
}

async function criar({ nome, username, email, senha_hash }) {
    const [resultado] = await pool.query(
        `INSERT INTO usuarios (nome, username, email, senha_hash)
         VALUES (?, ?, ?, ?)`,
        [nome, username, email, senha_hash]
    );

    return resultado.insertId;
}

async function buscarPorId(id) {
    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, foto_url, tema, criado_em, atualizado_em
         FROM usuarios
         WHERE id = ?
         LIMIT 1`,
        [id]
    );

    return usuarios[0] || null;
}

module.exports = { buscarPorEmail, buscarPorUsername, buscarPorEmailOuUsername, criar, buscarPorId };