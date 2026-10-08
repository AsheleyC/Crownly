const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const UsuarioModel = require('../models/UsuarioModel');

function fotoPublica(req, foto_url) {
    if (!foto_url) return null;

    if (/^https?:\/\//i.test(foto_url)) return foto_url;

    const caminho = foto_url.startsWith('/') ? foto_url : `/${foto_url}`;

    return `${req.protocol}://${req.get('host')}${caminho}`;
}

function usuarioSeguro(usuario, req) {
    return {
        id: usuario.id,
        nome: usuario.nome,
        username: usuario.username,
        email: usuario.email,
        foto_url: fotoPublica(req, usuario.foto_url),
        tema: usuario.tema || 'light',
        onboarding_concluido: Boolean(usuario.onboarding_concluido)
    };
}

function gerarToken(usuarioId) {
    const segredo = process.env.JWT_SECRET;

    if (!segredo) {
        throw new Error('JWT_SECRET não está configurado no backend.');
    }

    return jwt.sign(
        {
            id: usuarioId
        },
        segredo,
        {
            expiresIn: '7d'
        }
    );
}

async function cadastro(req, res) {
    try {
        const nome = String(req.body.nome || '').trim();
        const username = String(req.body.username || '').trim().replace(/^@+/, '');
        const email = String(req.body.email || '').trim().toLowerCase();
        const senha = String(req.body.senha || '');
        const confirmarSenha = String(req.body.confirmarSenha || '');

        if (!nome) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe seu nome.'
            });
        }

        if (nome.length < 2) {
            return res.status(400).json({
                status: false,
                mensagem: 'Seu nome deve ter pelo menos 2 caracteres.'
            });
        }

        if (nome.length > 100) {
            return res.status(400).json({
                status: false,
                mensagem: 'Seu nome é muito longo.'
            });
        }

        if (!username) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe um nome de usuário.'
            });
        }

        if (username.length < 3 || username.length > 30) {
            return res.status(400).json({
                status: false,
                mensagem: 'O nome de usuário deve ter entre 3 e 30 caracteres.'
            });
        }

        if (!/^[a-zA-Z0-9._]+$/.test(username)) {
            return res.status(400).json({
                status: false,
                mensagem: 'O nome de usuário pode conter apenas letras, números, ponto e underline.'
            });
        }

        if (!email) {
            return res.status(400).json({
                status: false,
                mensagem: 'Informe seu e-mail.'
            });
        }

        if (email.length > 150) {
            return res.status(400).json({
                status: false,
                mensagem: 'O e-mail informado é muito longo.'
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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

        if (senha.length > 72) {
            return res.status(400).json({
                status: false,
                mensagem: 'A senha deve ter no máximo 72 caracteres.'
            });
        }

        if (!confirmarSenha) {
            return res.status(400).json({
                status: false,
                mensagem: 'Confirme sua senha.'
            });
        }

        if (senha !== confirmarSenha) {
            return res.status(400).json({
                status: false,
                mensagem: 'As senhas não coincidem.'
            });
        }

        const usuarioEmail = await UsuarioModel.buscarPorEmail(email);

        if (usuarioEmail) {
            return res.status(409).json({
                status: false,
                mensagem: 'Já existe uma conta cadastrada com esse e-mail.'
            });
        }

        const usuarioUsername = await UsuarioModel.buscarPorUsername(username);

        if (usuarioUsername) {
            return res.status(409).json({
                status: false,
                mensagem: 'Esse nome de usuário já está em uso.'
            });
        }

        const senha_hash = await bcrypt.hash(senha, 10);

        const usuarioId = await UsuarioModel.criar({
            nome,
            username,
            email,
            senha_hash
        });

        const usuario = await UsuarioModel.buscarPorId(usuarioId);

        if (!usuario) {
            throw new Error('Usuário criado, mas não foi possível carregá-lo.');
        }

        const token = gerarToken(usuario.id);

        return res.status(201).json({
            status: true,
            mensagem: 'Conta criada com sucesso.',
            token,
            usuario: usuarioSeguro(usuario, req)
        });
    } catch (error) {
        console.error('Erro no cadastro:', error);

        if (error?.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                status: false,
                mensagem: 'Esse e-mail ou nome de usuário já está cadastrado.'
            });
        }

        return res.status(500).json({
            status: false,
            mensagem: 'Não foi possível criar sua conta. Tente novamente.'
        });
    }
}

async function login(req, res) {
    try {
        const identificador = String(req.body.identificador || '').trim();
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

        const senhaCorreta = await bcrypt.compare(senha, usuario.senha_hash);

        if (!senhaCorreta) {
            return res.status(401).json({
                status: false,
                mensagem: 'E-mail, usuário ou senha incorretos.'
            });
        }

        const token = gerarToken(usuario.id);

        return res.status(200).json({
            status: true,
            mensagem: 'Login realizado com sucesso.',
            token,
            usuario: usuarioSeguro(usuario, req)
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
        const usuario = await UsuarioModel.buscarPorId(req.usuarioId);

        if (!usuario) {
            return res.status(404).json({
                status: false,
                mensagem: 'Usuário não encontrado.'
            });
        }

        return res.status(200).json({
            status: true,
            usuario: usuarioSeguro(usuario, req)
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