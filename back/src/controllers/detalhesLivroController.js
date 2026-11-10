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

    if (!extensao) return null;

    const buffer = Buffer.from(base64, 'base64');

    if (!buffer.length) return null;

    return { buffer, extensao };
}

function idValido(req) {
    const id = Number(req.params.id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function erroValidacao(mensagem) {
    const erro = new Error(mensagem);
    erro.status = 400;
    return erro;
}

function campoTexto(objeto, nome, limite, obrigatorio = false) {
    if (typeof objeto?.[nome] !== 'string') {
        throw erroValidacao(
            `Informe um valor de texto para ${nome}.`
        );
    }

    const valor = objeto[nome].trim();

    if (obrigatorio && !valor) {
        throw erroValidacao('O título do livro é obrigatório.');
    }

    if (valor.length > limite) {
        throw erroValidacao(
            `O campo ${nome} aceita no máximo ${limite} caracteres.`
        );
    }

    return valor;
}

function campoNumero(objeto, nome, maximo) {
    const valor = objeto?.[nome];

    if (valor === '' || valor === null) return null;

    if (valor === undefined || typeof valor === 'boolean') {
        throw erroValidacao(
            `Informe um número válido para ${nome}, ou deixe em branco.`
        );
    }

    const numero = Number(valor);

    if (
        !Number.isSafeInteger(numero) ||
        numero < 1 ||
        numero > maximo
    ) {
        throw erroValidacao(
            `O campo ${nome} deve ser um número inteiro entre 1 e ${maximo}.`
        );
    }

    return numero;
}

function validarInformacoes(body) {
    if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body)
    ) {
        throw erroValidacao(
            'Dados inválidos para a edição do livro.'
        );
    }

    const isbn = campoTexto(
        body,
        'isbn',
        25
    ).replace(/[\s-]/g, '').toUpperCase();

    if (
        isbn &&
        !(
            /^[0-9]{13}$/.test(isbn) ||
            /^[0-9]{9}[0-9X]$/.test(isbn)
        )
    ) {
        throw erroValidacao(
            'O ISBN deve ter 10 ou 13 caracteres válidos.'
        );
    }

    return {
        titulo: campoTexto(body, 'titulo', 200, true),
        autor: campoTexto(body, 'autor', 150),
        total_paginas: campoNumero(body, 'total_paginas', 100000),
        total_capitulos: campoNumero(body, 'total_capitulos', 100000),
        genero: campoTexto(body, 'genero', 5000),
        descricao: campoTexto(body, 'descricao', 20000),
        isbn,
        editora: campoTexto(body, 'editora', 150),
        ano_publicacao: campoNumero(body, 'ano_publicacao', 2100),
        idioma: campoTexto(body, 'idioma', 50)
    };
}

async function buscarDetalhes(req, res) {
    try {
        const livroId = idValido(req);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const livro = await DetalhesLivroModel.buscar(
            req.usuarioId,
            livroId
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

async function salvarInformacoes(req, res) {
    try {
        const livroId = idValido(req);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const informacoes = validarInformacoes(req.body);

        await DetalhesLivroModel.salvarInformacoes(
            req.usuarioId,
            livroId,
            informacoes
        );

        const livro = await DetalhesLivroModel.buscar(
            req.usuarioId,
            livroId
        );

        return res.json({
            mensagem: 'Informações pessoais salvas.',
            livro
        });
    } catch (error) {
        console.error('Erro ao salvar informações:', error);

        return res.status(error.status || 500).json({
            mensagem: error.status
                ? error.message
                : 'Não foi possível salvar as informações.'
        });
    }
}

async function restaurarInformacoes(req, res) {
    try {
        const livroId = idValido(req);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        await DetalhesLivroModel.restaurarInformacoes(
            req.usuarioId,
            livroId
        );

        const livro = await DetalhesLivroModel.buscar(
            req.usuarioId,
            livroId
        );

        return res.json({
            mensagem: 'Informações originais restauradas.',
            livro
        });
    } catch (error) {
        console.error('Erro ao restaurar informações:', error);

        return res.status(error.status || 500).json({
            mensagem: error.status
                ? error.message
                : 'Não foi possível restaurar as informações.'
        });
    }
}

// Datas independentes das sessões: YYYY-MM-DD ou null.
function validarDataLeitura(valor, nomeCampo) {
    if (valor === null) return null;

    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
        throw erroValidacao(`${nomeCampo}: use uma data válida ou deixe em branco.`);
    }

    const [ano, mes, dia] = valor.split('-').map(Number);
    const bissexto = ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0);
    const diasMes = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

    if (ano < 1000 || mes < 1 || mes > 12 || dia < 1 || dia > diasMes[mes - 1]) {
        throw erroValidacao(`${nomeCampo}: data inválida.`);
    }

    return valor;
}

async function salvarDatasLeitura(req, res) {
    try {
        const livroId = idValido(req);
        if (!livroId) {
            return res.status(400).json({ mensagem: 'Livro inválido.' });
        }

        const dataInicio = validarDataLeitura(req.body?.data_inicio, 'Início');
        const dataFim = validarDataLeitura(req.body?.data_fim, 'Término');

        if (dataInicio && dataFim && dataFim < dataInicio) {
            return res.status(400).json({
                mensagem: 'A data de término não pode ser anterior à data de início.'
            });
        }

        const atualizou = await DetalhesLivroModel.salvarDatasLeitura(
            req.usuarioId, livroId, dataInicio, dataFim
        );

        if (!atualizou) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        const livro = await DetalhesLivroModel.buscar(req.usuarioId, livroId);
        return res.json({ mensagem: 'Datas de leitura atualizadas.', livro });
    } catch (error) {
        console.error('Erro ao salvar datas de leitura:', error);
        return res.status(error.status || 500).json({
            mensagem: error.status ? error.message : 'Não foi possível salvar as datas.'
        });
    }
}

async function salvarResenha(req, res) {
    try {
        const livroId = idValido(req);

        if (!livroId) {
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
            mensagem: resenha
                ? 'Opinião salva.'
                : 'Opinião removida.',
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
        const livroId = idValido(req);
        const tipo = String(req.body?.tipo || '').trim();
        const imagemBase64 = req.body?.imagem_base64;
        const mime = req.body?.mime;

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

        const imagem = prepararImagem(
            imagemBase64,
            mime
        );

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
        const livroId = idValido(req);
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
        const livroId = idValido(req);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const removeu = await DetalhesLivroModel.removerDaBiblioteca(
            req.usuarioId,
            livroId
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
    salvarDatasLeitura,
    salvarAparencia,
    restaurarAparencia,
    removerDaBiblioteca,
    salvarResenha,
    salvarInformacoes,
    restaurarInformacoes
};