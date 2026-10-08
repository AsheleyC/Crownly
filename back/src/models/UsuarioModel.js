
const pool = require('../database/connection');

async function buscarPorEmail(email) {
    const valor = String(email || '').trim().toLowerCase();

    if (!valor) return null;

    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, onboarding_concluido, criado_em, atualizado_em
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
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, onboarding_concluido, criado_em, atualizado_em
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
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, onboarding_concluido, criado_em, atualizado_em
         FROM usuarios
         WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)
         LIMIT 1`,
        [valor, valor]
    );

    return usuarios[0] || null;
}

async function criar({ nome, username, email, senha_hash }) {
    const [resultado] = await pool.query(
        `INSERT INTO usuarios (nome, username, email, senha_hash, onboarding_concluido)
         VALUES (?, ?, ?, ?, 0)`,
        [nome, username, email, senha_hash]
    );

    return resultado.insertId;
}

async function buscarPorId(id) {
    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, foto_url, tema, onboarding_concluido, criado_em, atualizado_em
         FROM usuarios
         WHERE id = ?
         LIMIT 1`,
        [id]
    );

    return usuarios[0] || null;
}

async function buscarPorIdComSenha(id) {
    const [usuarios] = await pool.query(
        `SELECT id, nome, username, email, senha_hash, foto_url, tema, onboarding_concluido, criado_em, atualizado_em
         FROM usuarios
         WHERE id = ?
         LIMIT 1`,
        [id]
    );

    return usuarios[0] || null;
}

async function atualizarPerfil(id, { nome, username }) {
    await pool.query(
        `UPDATE usuarios
         SET nome = ?, username = ?
         WHERE id = ?`,
        [nome, username, id]
    );

    return buscarPorId(id);
}

async function atualizarEmail(id, email) {
    await pool.query(
        `UPDATE usuarios
         SET email = ?
         WHERE id = ?`,
        [email, id]
    );

    return buscarPorId(id);
}

async function atualizarSenha(id, senha_hash) {
    await pool.query(
        `UPDATE usuarios
         SET senha_hash = ?
         WHERE id = ?`,
        [senha_hash, id]
    );

    return true;
}

async function atualizarFoto(id, foto_url) {
    await pool.query(
        `UPDATE usuarios
         SET foto_url = ?
         WHERE id = ?`,
        [foto_url, id]
    );

    return buscarPorId(id);
}

module.exports = { buscarPorEmail, buscarPorUsername, buscarPorEmailOuUsername, criar, buscarPorId, buscarPorIdComSenha, atualizarPerfil, atualizarEmail, atualizarSenha, atualizarFoto };