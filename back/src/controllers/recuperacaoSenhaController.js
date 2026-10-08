const crypto = require('crypto');
const bcrypt = require('bcrypt');
const pool = require('../database/connection');
const UsuarioModel = require('../models/UsuarioModel');
const { enviarCodigoRecuperacao } = require('../services/emailService');

const VALIDADE_MINUTOS = 10;
const MAX_TENTATIVAS = 5;
const INTERVALO_SOLICITACAO_SEGUNDOS = 60;

const MENSAGEM_SOLICITACAO = 'Se o e-mail estiver cadastrado, você receberá um código de recuperação.';

function gerarCodigo() {
    return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

function gerarHash(email, codigo) {
    const segredo = process.env.JWT_SECRET;

    if (!segredo) {
        throw new Error('JWT_SECRET não configurado.');
    }

    return crypto
        .createHmac('sha256', segredo)
        .update(`${email.toLowerCase()}:${codigo}`)
        .digest('hex');
}

function codigoCorreto(codigoRecebido, codigoHash, email) {
    const recebido = Buffer.from(gerarHash(email, codigoRecebido), 'hex');
    const armazenado = Buffer.from(codigoHash, 'hex');

    return recebido.length === armazenado.length &&
        crypto.timingSafeEqual(recebido, armazenado);
}

function validarCodigoFormato(codigo) {
    return /^\d{6}$/.test(String(codigo || ''));
}

async function solicitarCodigo(req, res) {
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!email || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            mensagem: 'Informe um e-mail válido.'
        });
    }

    try {
        const usuario = await UsuarioModel.buscarPorEmail(email);

        if (!usuario) {
            return res.json({
                mensagem: MENSAGEM_SOLICITACAO
            });
        }

        const [anteriores] = await pool.query(
            `SELECT criado_em
             FROM recuperacao_senha
             WHERE usuario_id = ?
             LIMIT 1`,
            [usuario.id]
        );

        if (anteriores.length) {
            const ultimaSolicitacao = new Date(anteriores[0].criado_em).getTime();
            const segundosPassados = (Date.now() - ultimaSolicitacao) / 1000;

            if (segundosPassados < INTERVALO_SOLICITACAO_SEGUNDOS) {
                return res.json({
                    mensagem: MENSAGEM_SOLICITACAO
                });
            }
        }

        const codigo = gerarCodigo();
        const codigoHash = gerarHash(usuario.email, codigo);

        await pool.query(
            `INSERT INTO recuperacao_senha (usuario_id, codigo_hash, tentativas, expira_em)
             VALUES (?, ?, 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE))
             ON DUPLICATE KEY UPDATE
                 codigo_hash = VALUES(codigo_hash),
                 tentativas = 0,
                 expira_em = VALUES(expira_em),
                 criado_em = NOW()`,
            [usuario.id, codigoHash]
        );

        await enviarCodigoRecuperacao(usuario.email, codigo);

        return res.json({
            mensagem: MENSAGEM_SOLICITACAO
        });
    } catch (error) {
        console.error('Erro ao solicitar recuperação:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível processar a solicitação. Tente novamente.'
        });
    }
}

async function validarCodigo(req, res) {
    const email = String(req.body.email || '').trim().toLowerCase();
    const codigo = String(req.body.codigo || '').trim();

    if (!email || !validarCodigoFormato(codigo)) {
        return res.status(400).json({
            mensagem: 'Informe o e-mail e o código de seis dígitos.'
        });
    }

    let connection;

    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [registros] = await connection.query(
            `SELECT r.codigo_hash, r.tentativas, r.expira_em, u.email, u.id AS usuario_id
             FROM recuperacao_senha r
             INNER JOIN usuarios u ON u.id = r.usuario_id
             WHERE u.email = ?
             FOR UPDATE`,
            [email]
        );

        const registro = registros[0];

        if (!registro) {
            await connection.rollback();

            return res.status(400).json({
                mensagem: 'Código inválido ou expirado.'
            });
        }

        const expirado = new Date(registro.expira_em).getTime() <= Date.now();
        const esgotado = registro.tentativas >= MAX_TENTATIVAS;

        if (expirado || esgotado) {
            await connection.query(
                'DELETE FROM recuperacao_senha WHERE usuario_id = ?',
                [registro.usuario_id]
            );

            await connection.commit();

            return res.status(400).json({
                mensagem: 'Código inválido ou expirado. Solicite outro.'
            });
        }

        if (!codigoCorreto(codigo, registro.codigo_hash, registro.email)) {
            await connection.query(
                `UPDATE recuperacao_senha
                 SET tentativas = tentativas + 1
                 WHERE usuario_id = ?`,
                [registro.usuario_id]
            );

            await connection.commit();

            return res.status(400).json({
                mensagem: 'Código inválido ou expirado.'
            });
        }

        await connection.commit();

        return res.json({
            mensagem: 'Código válido. Você já pode cadastrar uma nova senha.'
        });
    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch { }
        }

        console.error('Erro ao validar código:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível validar o código.'
        });
    } finally {
        connection?.release();
    }
}

async function redefinirSenha(req, res) {
    const email = String(req.body.email || '').trim().toLowerCase();
    const codigo = String(req.body.codigo || '').trim();
    const novaSenha = String(req.body.novaSenha || '');
    const confirmarNovaSenha = String(req.body.confirmarNovaSenha || '');

    if (!email || !validarCodigoFormato(codigo)) {
        return res.status(400).json({
            mensagem: 'Informe o e-mail e um código válido.'
        });
    }

    if (novaSenha.length < 6 || novaSenha.length > 72) {
        return res.status(400).json({
            mensagem: 'A nova senha deve ter entre 6 e 72 caracteres.'
        });
    }

    if (novaSenha !== confirmarNovaSenha) {
        return res.status(400).json({
            mensagem: 'As senhas não coincidem.'
        });
    }

    let connection;

    try {
        const novaSenhaHash = await bcrypt.hash(novaSenha, 10);

        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [registros] = await connection.query(
            `SELECT r.codigo_hash, r.tentativas, r.expira_em, u.email, u.id AS usuario_id, u.senha_hash
             FROM recuperacao_senha r
             INNER JOIN usuarios u ON u.id = r.usuario_id
             WHERE u.email = ?
             FOR UPDATE`,
            [email]
        );

        const registro = registros[0];

        if (!registro) {
            await connection.rollback();

            return res.status(400).json({
                mensagem: 'Código inválido ou expirado.'
            });
        }

        const expirado = new Date(registro.expira_em).getTime() <= Date.now();
        const esgotado = registro.tentativas >= MAX_TENTATIVAS;

        if (expirado || esgotado) {
            await connection.query(
                'DELETE FROM recuperacao_senha WHERE usuario_id = ?',
                [registro.usuario_id]
            );

            await connection.commit();

            return res.status(400).json({
                mensagem: 'Código inválido ou expirado. Solicite outro.'
            });
        }

        if (!codigoCorreto(codigo, registro.codigo_hash, registro.email)) {
            await connection.query(
                `UPDATE recuperacao_senha
                 SET tentativas = tentativas + 1
                 WHERE usuario_id = ?`,
                [registro.usuario_id]
            );

            await connection.commit();

            return res.status(400).json({
                mensagem: 'Código inválido ou expirado.'
            });
        }

        const mesmaSenha = await bcrypt.compare(novaSenha, registro.senha_hash);

        if (mesmaSenha) {
            await connection.rollback();

            return res.status(400).json({
                mensagem: 'A nova senha deve ser diferente da anterior.'
            });
        }

        await connection.query(
            `UPDATE usuarios
             SET senha_hash = ?
             WHERE id = ?`,
            [novaSenhaHash, registro.usuario_id]
        );

        await connection.query(
            'DELETE FROM recuperacao_senha WHERE usuario_id = ?',
            [registro.usuario_id]
        );

        await connection.commit();

        return res.json({
            mensagem: 'Senha atualizada com sucesso. Entre com sua nova senha.'
        });
    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch { }
        }

        console.error('Erro ao redefinir senha:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível redefinir a senha.'
        });
    } finally {
        connection?.release();
    }
}

module.exports = { solicitarCodigo, validarCodigo, redefinirSenha };