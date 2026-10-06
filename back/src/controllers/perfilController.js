const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const PerfilModel = require('../models/PerfilModel');
const UsuarioModel = require('../models/UsuarioModel');

const PASTA_PERFIL = path.join(__dirname, '..', '..', 'uploads', 'perfil');
const TAMANHO_MAXIMO_FOTO = 5 * 1024 * 1024;

function dataLocal(data = new Date()) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    return `${ano}-${mes}-${dia}`;
}

function adicionarDias(data, quantidade) {
    const novaData = new Date(data);
    novaData.setDate(novaData.getDate() + quantidade);

    return novaData;
}

function calcularOfensiva(datas) {
    if (!datas?.length) return 0;

    const conjunto = new Set(datas);
    const hoje = new Date();
    const ontem = adicionarDias(hoje, -1);

    let referencia;

    if (conjunto.has(dataLocal(hoje))) {
        referencia = hoje;
    } else if (conjunto.has(dataLocal(ontem))) {
        referencia = ontem;
    } else {
        return 0;
    }

    let ofensiva = 0;
    let atual = new Date(referencia);

    while (conjunto.has(dataLocal(atual))) {
        ofensiva++;
        atual = adicionarDias(atual, -1);
    }

    return ofensiva;
}

function fotoPublica(req, foto_url) {
    if (!foto_url) return null;

    if (/^https?:\/\//i.test(foto_url)) return foto_url;

    const caminho = foto_url.startsWith('/') ? foto_url : `/${foto_url}`;

    return `${req.protocol}://${req.get('host')}${caminho}`;
}

function usuarioSeguro(req, usuario) {
    return {
        id: usuario.id,
        nome: usuario.nome,
        username: usuario.username,
        email: usuario.email,
        foto_url: fotoPublica(req, usuario.foto_url),
        tema: usuario.tema || 'light'
    };
}

async function removerArquivoFoto(foto_url) {
    if (!foto_url) return;

    const marcador = '/uploads/perfil/';
    const indice = foto_url.indexOf(marcador);

    if (indice === -1) return;

    const nomeArquivo = path.basename(foto_url.slice(indice + marcador.length));

    if (!nomeArquivo) return;

    const caminho = path.join(PASTA_PERFIL, nomeArquivo);

    try {
        await fs.unlink(caminho);
    } catch (error) {
        if (error?.code !== 'ENOENT') {
            console.error('Erro ao remover foto antiga:', error);
        }
    }
}

async function estatisticas(req, res) {
    try {
        const dados = await PerfilModel.buscarEstatisticas(req.usuarioId);

        return res.json({
            livrosFinalizados: dados.livrosFinalizados,
            totalSessoes: dados.totalSessoes,
            tempoTotalSegundos: dados.tempoTotalSegundos,
            paginasLidas: dados.paginasLidas,
            ofensivaAtual: calcularOfensiva(dados.diasLeitura)
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao carregar estatísticas.'
        });
    }
}

async function calendario(req, res) {
    try {
        const anoAtual = new Date().getFullYear();
        const ano = Number(req.query.ano) || anoAtual;

        if (ano < 2000 || ano > 2100) {
            return res.status(400).json({
                mensagem: 'Ano inválido.'
            });
        }

        const dias = await PerfilModel.buscarAtividadeAno(req.usuarioId, ano);

        return res.json({
            ano,
            dias
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao carregar calendário de leitura.'
        });
    }
}

async function atualizarPerfil(req, res) {
    try {
        const nome = String(req.body.nome || '').trim();
        const username = String(req.body.username || '').trim().replace(/^@+/, '');

        if (!nome) {
            return res.status(400).json({
                mensagem: 'Informe seu nome.'
            });
        }

        if (nome.length < 2 || nome.length > 100) {
            return res.status(400).json({
                mensagem: 'O nome deve ter entre 2 e 100 caracteres.'
            });
        }

        if (!username) {
            return res.status(400).json({
                mensagem: 'Informe seu nome de usuário.'
            });
        }

        if (username.length < 3 || username.length > 30) {
            return res.status(400).json({
                mensagem: 'O nome de usuário deve ter entre 3 e 30 caracteres.'
            });
        }

        if (!/^[a-zA-Z0-9._]+$/.test(username)) {
            return res.status(400).json({
                mensagem: 'O nome de usuário pode conter apenas letras, números, ponto e underline.'
            });
        }

        const usuarioMesmoUsername = await UsuarioModel.buscarPorUsername(username);

        if (usuarioMesmoUsername && Number(usuarioMesmoUsername.id) !== Number(req.usuarioId)) {
            return res.status(409).json({
                mensagem: 'Esse nome de usuário já está em uso.'
            });
        }

        const usuario = await UsuarioModel.atualizarPerfil(req.usuarioId, {
            nome,
            username
        });

        return res.json({
            mensagem: 'Perfil atualizado com sucesso.',
            usuario: usuarioSeguro(req, usuario)
        });
    } catch (error) {
        console.error('Erro ao atualizar perfil:', error);

        if (error?.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensagem: 'Esse nome de usuário já está em uso.'
            });
        }

        return res.status(500).json({
            mensagem: 'Não foi possível atualizar seu perfil.'
        });
    }
}

async function alterarEmail(req, res) {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const senhaAtual = String(req.body.senhaAtual || '');

        if (!email) {
            return res.status(400).json({
                mensagem: 'Informe o novo e-mail.'
            });
        }

        if (email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                mensagem: 'Informe um e-mail válido.'
            });
        }

        if (!senhaAtual) {
            return res.status(400).json({
                mensagem: 'Informe sua senha atual para alterar o e-mail.'
            });
        }

        const usuarioAtual = await UsuarioModel.buscarPorIdComSenha(req.usuarioId);

        if (!usuarioAtual) {
            return res.status(404).json({
                mensagem: 'Usuário não encontrado.'
            });
        }

        const senhaCorreta = await bcrypt.compare(senhaAtual, usuarioAtual.senha_hash);

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'A senha atual está incorreta.'
            });
        }

        const usuarioMesmoEmail = await UsuarioModel.buscarPorEmail(email);

        if (usuarioMesmoEmail && Number(usuarioMesmoEmail.id) !== Number(req.usuarioId)) {
            return res.status(409).json({
                mensagem: 'Já existe uma conta cadastrada com esse e-mail.'
            });
        }

        const usuario = await UsuarioModel.atualizarEmail(req.usuarioId, email);

        return res.json({
            mensagem: 'E-mail atualizado com sucesso.',
            usuario: usuarioSeguro(req, usuario)
        });
    } catch (error) {
        console.error('Erro ao alterar e-mail:', error);

        if (error?.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                mensagem: 'Já existe uma conta cadastrada com esse e-mail.'
            });
        }

        return res.status(500).json({
            mensagem: 'Não foi possível alterar seu e-mail.'
        });
    }
}

async function alterarSenha(req, res) {
    try {
        const senhaAtual = String(req.body.senhaAtual || '');
        const novaSenha = String(req.body.novaSenha || '');
        const confirmarNovaSenha = String(req.body.confirmarNovaSenha || '');

        if (!senhaAtual) {
            return res.status(400).json({
                mensagem: 'Informe sua senha atual.'
            });
        }

        if (!novaSenha) {
            return res.status(400).json({
                mensagem: 'Informe a nova senha.'
            });
        }

        if (novaSenha.length < 6) {
            return res.status(400).json({
                mensagem: 'A nova senha deve ter pelo menos 6 caracteres.'
            });
        }

        if (novaSenha.length > 72) {
            return res.status(400).json({
                mensagem: 'A nova senha deve ter no máximo 72 caracteres.'
            });
        }

        if (!confirmarNovaSenha) {
            return res.status(400).json({
                mensagem: 'Confirme a nova senha.'
            });
        }

        if (novaSenha !== confirmarNovaSenha) {
            return res.status(400).json({
                mensagem: 'As novas senhas não coincidem.'
            });
        }

        const usuario = await UsuarioModel.buscarPorIdComSenha(req.usuarioId);

        if (!usuario) {
            return res.status(404).json({
                mensagem: 'Usuário não encontrado.'
            });
        }

        const senhaCorreta = await bcrypt.compare(senhaAtual, usuario.senha_hash);

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'A senha atual está incorreta.'
            });
        }

        const mesmaSenha = await bcrypt.compare(novaSenha, usuario.senha_hash);

        if (mesmaSenha) {
            return res.status(400).json({
                mensagem: 'A nova senha deve ser diferente da senha atual.'
            });
        }

        const novaSenhaHash = await bcrypt.hash(novaSenha, 10);

        await UsuarioModel.atualizarSenha(req.usuarioId, novaSenhaHash);

        return res.json({
            mensagem: 'Senha atualizada com sucesso.'
        });
    } catch (error) {
        console.error('Erro ao alterar senha:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível alterar sua senha.'
        });
    }
}

async function atualizarFoto(req, res) {
    let novoArquivo = null;

    try {
        const imagemBase64Recebida = String(req.body.imagemBase64 || '').trim();
        const mimeType = String(req.body.mimeType || '').trim().toLowerCase();

        if (!imagemBase64Recebida) {
            return res.status(400).json({
                mensagem: 'Selecione uma imagem.'
            });
        }

        const extensoes = {
            'image/jpeg': 'jpg',
            'image/jpg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp'
        };

        const extensao = extensoes[mimeType];

        if (!extensao) {
            return res.status(400).json({
                mensagem: 'Use uma imagem JPG, PNG ou WEBP.'
            });
        }

        const imagemBase64 = imagemBase64Recebida.includes(',')
            ? imagemBase64Recebida.split(',').pop()
            : imagemBase64Recebida;

        const buffer = Buffer.from(imagemBase64, 'base64');

        if (!buffer.length) {
            return res.status(400).json({
                mensagem: 'A imagem selecionada é inválida.'
            });
        }

        if (buffer.length > TAMANHO_MAXIMO_FOTO) {
            return res.status(400).json({
                mensagem: 'A foto deve ter no máximo 5 MB.'
            });
        }

        const usuarioAtual = await UsuarioModel.buscarPorId(req.usuarioId);

        if (!usuarioAtual) {
            return res.status(404).json({
                mensagem: 'Usuário não encontrado.'
            });
        }

        await fs.mkdir(PASTA_PERFIL, {
            recursive: true
        });

        const nomeArquivo = `${req.usuarioId}-${Date.now()}-${crypto.randomUUID()}.${extensao}`;
        novoArquivo = path.join(PASTA_PERFIL, nomeArquivo);

        await fs.writeFile(novoArquivo, buffer);

        const foto_url = `/uploads/perfil/${nomeArquivo}`;

        const usuario = await UsuarioModel.atualizarFoto(req.usuarioId, foto_url);

        await removerArquivoFoto(usuarioAtual.foto_url);

        return res.json({
            mensagem: 'Foto de perfil atualizada com sucesso.',
            usuario: usuarioSeguro(req, usuario)
        });
    } catch (error) {
        console.error('Erro ao atualizar foto:', error);

        if (novoArquivo) {
            try {
                await fs.unlink(novoArquivo);
            } catch { }
        }

        return res.status(500).json({
            mensagem: 'Não foi possível atualizar sua foto de perfil.'
        });
    }
}

async function removerFoto(req, res) {
    try {
        const usuarioAtual = await UsuarioModel.buscarPorId(req.usuarioId);

        if (!usuarioAtual) {
            return res.status(404).json({
                mensagem: 'Usuário não encontrado.'
            });
        }

        const fotoAntiga = usuarioAtual.foto_url;

        const usuario = await UsuarioModel.atualizarFoto(req.usuarioId, null);

        await removerArquivoFoto(fotoAntiga);

        return res.json({
            mensagem: 'Foto de perfil removida com sucesso.',
            usuario: usuarioSeguro(req, usuario)
        });
    } catch (error) {
        console.error('Erro ao remover foto:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível remover sua foto de perfil.'
        });
    }
}

module.exports = { estatisticas, calendario, atualizarPerfil, alterarEmail, alterarSenha, atualizarFoto, removerFoto };