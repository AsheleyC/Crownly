const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const UsuarioModel = require('../models/UsuarioModel');

function gerarToken(usuarioId) {
    return jwt.sign(
        { id: usuarioId },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );
}

async function cadastrar(req, res) {
    try {
        const { nome, username, email, senha } = req.body;

        if (!nome || !username || !email || !senha) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos.'
            });
        }

        if (senha.length < 6) {
            return res.status(400).json({
                mensagem: 'A senha deve ter pelo menos 6 caracteres.'
            });
        }

        const emailFormatado = email.trim().toLowerCase();
        const usernameFormatado = username.trim().toLowerCase();

        const existente = await UsuarioModel.buscarPorEmailOuUsername(
            emailFormatado,
            usernameFormatado
        );

        if (existente) {
            if (existente.email === emailFormatado) {
                return res.status(409).json({
                    mensagem: 'Este e-mail já está cadastrado.'
                });
            }

            return res.status(409).json({
                mensagem: 'Este nome de usuário já está em uso.'
            });
        }

        const senhaHash = await bcrypt.hash(senha, 10);

        const usuarioId = await UsuarioModel.criar(
            nome.trim(),
            usernameFormatado,
            emailFormatado,
            senhaHash
        );

        const token = gerarToken(usuarioId);

        res.status(201).json({
            mensagem: 'Conta criada com sucesso.',
            token,
            usuario: {
                id: usuarioId,
                nome: nome.trim(),
                username: usernameFormatado,
                email: emailFormatado
            }
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao criar conta.'
        });
    }
}

async function login(req, res) {
    try {
        const { login, senha } = req.body;

        if (!login || !senha) {
            return res.status(400).json({
                mensagem: 'Informe seu e-mail ou usuário e sua senha.'
            });
        }

        const loginFormatado = login.trim().toLowerCase();

        const usuario = await UsuarioModel.buscarPorEmailOuUsername(
            loginFormatado,
            loginFormatado
        );

        if (!usuario) {
            return res.status(401).json({
                mensagem: 'E-mail, usuário ou senha incorretos.'
            });
        }

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha_hash
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'E-mail, usuário ou senha incorretos.'
            });
        }

        const token = gerarToken(usuario.id);

        res.json({
            mensagem: 'Login realizado com sucesso.',
            token,
            usuario: {
                id: usuario.id,
                nome: usuario.nome,
                username: usuario.username,
                email: usuario.email,
                foto_url: usuario.foto_url,
                tema: usuario.tema
            }
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao realizar login.'
        });
    }
}

async function perfil(req, res) {
    try {
        const usuario = await UsuarioModel.buscarPorId(req.usuarioId);

        if (!usuario) {
            return res.status(404).json({
                mensagem: 'Usuário não encontrado.'
            });
        }

        res.json(usuario);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao buscar usuário.'
        });
    }
}

module.exports = {
    cadastrar,
    login,
    perfil
};