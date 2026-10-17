const fs = require('fs/promises');
const path = require('path');
const DetalhesLivroModel = require('../models/DetalhesLivroModel');

const extensoes = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
};

function prepararImagem(imagemBase64, mimeRecebido) {
    let base64 = String(imagemBase64 || '').trim();
    let mime = String(mimeRecebido || '').trim().toLowerCase();

    const dataUrl = base64.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (dataUrl) {
        mime = dataUrl[1].toLowerCase();
        base64 = dataUrl[2];
    }

    const extensao = extensoes[mime];

    if (!extensao) {
        return null;
    }

    const buffer = Buffer.from(base64, 'base64');

    if (!buffer.length) {
        return null;
    }

    return {
        buffer,
        extensao
    };
}

async function buscarDetalhes(req, res) {
    try {
        const livro = await DetalhesLivroModel.buscar(
            req.usuarioId,
            Number(req.params.id)
        );

        if (!livro) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        return res.json(livro);
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao carregar detalhes do livro.'
        });
    }
}

async function salvarResenha(req, res) {
    try {
        const livroId = Number(req.params.id);

        if (!Number.isSafeInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        if (typeof req.body?.resenha !== 'string') {
            return res.status(400).json({
                mensagem: 'Informe um texto válido para sua opinião.'
            });
        }

        const resenha = req.body.resenha.trim();

        if (resenha.length > 5000) {
            return res.status(400).json({
                mensagem: 'Sua opinião deve ter no máximo 5.000 caracteres.'
            });
        }

        const atualizou = await DetalhesLivroModel.salvarResenha(
            req.usuarioId,
            livroId,
            resenha
        );

        if (!atualizou) {
            return res.status(404).json({
                mensagem: 'Esse livro não está na sua biblioteca.'
            });
        }

        return res.json({
            mensagem: resenha ? 'Opinião salva.' : 'Opinião removida.',
            resenha
        });
    } catch (error) {
        console.error('Erro ao salvar resenha:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível salvar sua opinião.'
        });
    }
}

async function salvarAparencia(req, res) {
    let caminhoArquivo = null;

    try {
        const livroId = Number(req.params.id);
        const tipo = String(req.body.tipo || '').trim();
        const imagemBase64 = req.body.imagem_base64;
        const mime = req.body.mime;

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        if (!['capa', 'lombada'].includes(tipo)) {
            return res.status(400).json({
                mensagem: 'Tipo de imagem inválido.'
            });
        }

        if (!imagemBase64) {
            return res.status(400).json({
                mensagem: 'Selecione uma imagem.'
            });
        }

        const imagem = prepararImagem(imagemBase64, mime);

        if (!imagem) {
            return res.status(400).json({
                mensagem: 'Formato de imagem não suportado.'
            });
        }

        const limiteBytes = 8 * 1024 * 1024;

        if (imagem.buffer.length > limiteBytes) {
            return res.status(413).json({
                mensagem: 'A imagem deve ter no máximo 8 MB.'
            });
        }

        const pasta = path.join(
            process.cwd(),
            'uploads',
            'livros'
        );

        await fs.mkdir(pasta, {
            recursive: true
        });

        const nomeArquivo = [
            `usuario-${req.usuarioId}`,
            `livro-${livroId}`,
            tipo,
            Date.now()
        ].join('-') + `.${imagem.extensao}`;

        caminhoArquivo = path.join(
            pasta,
            nomeArquivo
        );

        await fs.writeFile(
            caminhoArquivo,
            imagem.buffer
        );

        const url = `${req.protocol}://${req.get('host')}/uploads/livros/${nomeArquivo}`;

        const resultado = await DetalhesLivroModel.salvarAparencia(
            req.usuarioId,
            livroId,
            tipo,
            url
        );

        if (!resultado) {
            await fs.unlink(caminhoArquivo).catch(() => {});

            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        const livro = await DetalhesLivroModel.buscar(
            req.usuarioId,
            livroId
        );

        return res.json({
            mensagem: resultado.escopo === 'global'
                ? `${tipo === 'capa' ? 'Capa' : 'Lombada'} salva para o livro.`
                : `${tipo === 'capa' ? 'Capa' : 'Lombada'} personalizada salva.`,
            escopo: resultado.escopo,
            livro
        });
    } catch (error) {
        console.error(error);

        if (caminhoArquivo) {
            await fs.unlink(caminhoArquivo).catch(() => {});
        }

        return res.status(500).json({
            mensagem: 'Não foi possível salvar a imagem.'
        });
    }
}

async function restaurarAparencia(req, res) {
    try {
        const livroId = Number(req.params.id);
        const tipo = String(req.params.tipo || '').trim();

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        if (!['capa', 'lombada'].includes(tipo)) {
            return res.status(400).json({
                mensagem: 'Tipo de imagem inválido.'
            });
        }

        const restaurou = await DetalhesLivroModel.restaurarAparencia(
            req.usuarioId,
            livroId,
            tipo
        );

        if (!restaurou) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        const livro = await DetalhesLivroModel.buscar(
            req.usuarioId,
            livroId
        );

        return res.json({
            mensagem: `${tipo === 'capa' ? 'Capa' : 'Lombada'} restaurada.`,
            livro
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Não foi possível restaurar a imagem.'
        });
    }
}

async function removerDaBiblioteca(req, res) {
    try {
        const removeu = await DetalhesLivroModel.removerDaBiblioteca(
            req.usuarioId,
            Number(req.params.id)
        );

        if (!removeu) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        return res.json({
            mensagem: 'Livro removido da biblioteca.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao remover livro da biblioteca.'
        });
    }
}

module.exports = {
    buscarDetalhes,
    salvarAparencia,
    restaurarAparencia,
    removerDaBiblioteca,
    salvarResenha
};