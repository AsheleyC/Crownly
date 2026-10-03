const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const UsuarioModel = require('../models/UsuarioModel');

function usuarioSeguro(usuario) {
    return {
        id: usuario.id,
        nome: usuario.nome,
        username: usuario.username,
        email: usuario.email,
        foto_url: usuario.foto_url || null,
        tema: usuario.tema || null
    };
}

async function cadastro(req, res) {
    try {
        const nome = String(req.body.nome || '').trim();
        const username = String(req.body.username || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const senha = String(req.body.senha || '');

        if (!nome) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe seu nome.'
            });
        }

        if (!username) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe um nome de usuário.'
            });
        }

        if (!email) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe seu e-mail.'
            });
        }

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

        if (!emailValido) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe um e-mail válido.'
            });
        }

        if (!senha) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe uma senha.'
            });
        }

        if (senha.length < 6) {
            return res.status(400).json({
                status: false,
                mensagem: 'A senha deve ter pelo menos 6 caracteres.'
            });
        }

        const usuarioEmail = await UsuarioModel.buscarPorEmailOuUsername(email);

        if (usuarioEmail) {
            return res.status(409).json({
                status: false,
                mensagem: 'Já existe uma conta cadastrada com esse e-mail.'
            });
        }

        const usuarioUsername = await UsuarioModel.buscarPorEmailOuUsername(username);

        if (usuarioUsername) {
            return res.status(409).json({
                status: false,
                mensagem: 'Esse nome de usuário já está em uso.'
            });
        }

        const senha_hash = await bcrypt.hash(senha, 10);

        const novoUsuario = await UsuarioModel.criar({
            nome,
            username,
            email,
            senha_hash
        });

        const usuario = await UsuarioModel.buscarPorId(novoUsuario.id || novoUsuario);

        const token = jwt.sign(
            {
                id: usuario.id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '7d'
            }
        );

        return res.status(201).json({
            status: true,
            mensagem: 'Conta criada com sucesso.',
            token,
            usuario: usuarioSeguro(usuario)
        });
    } catch (error) {
        console.error('Erro no cadastro:', error);

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível criar sua conta. Tente novamente.'
        });
    }
}

async function login(req, res) {
    try {
        const identificador = String(
            req.body.identificador ||
            req.body.emailOuUsername ||
            req.body.email ||
            req.body.username ||
            ''
        ).trim();

        const senha = String(req.body.senha || '');

        if (!identificador && !senha) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe seu e-mail ou usuário e sua senha.'
            });
        }

        if (!identificador) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe seu e-mail ou nome de usuário.'
            });
        }

        if (!senha) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe sua senha.'
            });
        }

        const usuario = await UsuarioModel.buscarPorEmailOuUsername(identificador);

        if (!usuario) {
            return res.status(401).json({
                status: false,
                mensagem: 'E-mail, usuário ou senha incorretos.'
            });
        }

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha_hash
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                status: false,
                mensagem: 'E-mail, usuário ou senha incorretos.'
            });
        }

        const token = jwt.sign(
            {
                id: usuario.id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '7d'
            }
        );

        return res.status(200).json({
            status: true,
            mensagem: 'Login realizado com sucesso.',
            token,
            usuario: usuarioSeguro(usuario)
        });
    } catch (error) {
        console.error('Erro no login:', error);

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível entrar na sua conta. Tente novamente.'
        });
    }
}

async function me(req, res) {
    try {
        const usuario = await UsuarioModel.buscarPorId(
            req.usuarioId
        );

        if (!usuario) {
            return res.status(404).json({
                status: false,
                mensagem: 'Usuário não encontrado.'
            });
        }

        return res.json({
            status: true,
            usuario: usuarioSeguro(usuario)
        });
    } catch (error) {
        console.error('Erro ao buscar usuário:', error);

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível carregar sua conta.'
        });
    }
}

module.exports = { cadastro, login, me };