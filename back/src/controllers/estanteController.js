const EstanteModel = require('../models/EstanteModel');

async function listar(req, res) {
    try {
        const linhas = await EstanteModel.listarComLivros(req.usuarioId);

        const mapa = new Map();

        for (const linha of linhas) {
            if (!mapa.has(linha.estante_id)) {
                mapa.set(linha.estante_id, {
                    id: linha.estante_id,
                    nome: linha.estante_nome,
                    descricao: linha.estante_descricao,
                    ordem: linha.estante_ordem,
                    livros: []
                });
            }

            if (linha.livro_id) {
                mapa.get(linha.estante_id).livros.push({
                    livro_id: linha.livro_id,
                    biblioteca_id: linha.biblioteca_id,
                    titulo: linha.titulo,
                    autor: linha.autor,
                    capa_url: linha.capa_url,
                    total_paginas: linha.total_paginas,
                    genero: linha.genero,
                    isbn: linha.isbn,
                    editora: linha.editora,
                    ano_publicacao: linha.ano_publicacao,
                    status: linha.status,
                    pagina_atual: linha.pagina_atual,
                    capitulo_atual: linha.capitulo_atual,
                    favorito: linha.favorito,
                    formato: linha.formato,
                    visualizacao: linha.visualizacao || 'capa',
                    ordem: linha.livro_ordem
                });
            }
        }

        res.json(Array.from(mapa.values()));
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao carregar as prateleiras.'
        });
    }
}

async function criar(req, res) {
    try {
        const nome = String(req.body.nome || '').trim();

        if (!nome) {
            return res.status(400).json({
                mensagem: 'Informe um nome para a prateleira.'
            });
        }

        const id = await EstanteModel.criar(req.usuarioId, nome);

        res.status(201).json({
            id,
            nome
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao criar prateleira.'
        });
    }
}

async function renomear(req, res) {
    try {
        const nome = String(req.body.nome || '').trim();

        if (!nome) {
            return res.status(400).json({
                mensagem: 'Informe o novo nome.'
            });
        }

        const alterada = await EstanteModel.renomear(
            req.usuarioId,
            Number(req.params.id),
            nome
        );

        if (!alterada) {
            return res.status(404).json({
                mensagem: 'Prateleira não encontrada.'
            });
        }

        res.json({
            mensagem: 'Prateleira atualizada.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao renomear prateleira.'
        });
    }
}

async function excluir(req, res) {
    try {
        const excluida = await EstanteModel.excluir(
            req.usuarioId,
            Number(req.params.id)
        );

        if (!excluida) {
            return res.status(404).json({
                mensagem: 'Prateleira não encontrada.'
            });
        }

        res.json({
            mensagem: 'Prateleira excluída.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao excluir prateleira.'
        });
    }
}

async function reordenar(req, res) {
    try {
        const ordem = req.body.ordem;

        if (!Array.isArray(ordem)) {
            return res.status(400).json({
                mensagem: 'Ordem inválida.'
            });
        }

        await EstanteModel.reordenar(
            req.usuarioId,
            ordem.map(Number)
        );

        res.json({
            mensagem: 'Prateleiras reordenadas.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao reordenar prateleiras.'
        });
    }
}

async function adicionarLivro(req, res) {
    try {
        const livroId = Number(req.body.livro_id);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const adicionou = await EstanteModel.adicionarLivro(
            req.usuarioId,
            Number(req.params.id),
            livroId,
            req.body.visualizacao || 'capa'
        );

        if (!adicionou) {
            return res.status(404).json({
                mensagem: 'Prateleira ou livro não encontrado.'
            });
        }

        res.json({
            mensagem: 'Livro movido para a prateleira.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao adicionar livro à prateleira.'
        });
    }
}

async function alterarLivro(req, res) {
    try {
        const visualizacao = req.body.visualizacao;

        if (!['capa', 'lombada', 'deitado'].includes(visualizacao)) {
            return res.status(400).json({
                mensagem: 'Visualização inválida.'
            });
        }

        const alterou = await EstanteModel.alterarVisualizacao(
            req.usuarioId,
            Number(req.params.id),
            Number(req.params.livroId),
            visualizacao
        );

        if (!alterou) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na prateleira.'
            });
        }

        res.json({
            mensagem: 'Visualização atualizada.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao atualizar o livro.'
        });
    }
}

async function removerLivro(req, res) {
    try {
        const removeu = await EstanteModel.removerLivro(
            req.usuarioId,
            Number(req.params.id),
            Number(req.params.livroId)
        );

        if (!removeu) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na prateleira.'
            });
        }

        res.json({
            mensagem: 'Livro removido da prateleira.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao remover livro da prateleira.'
        });
    }
}

module.exports = {
    listar,
    criar,
    renomear,
    excluir,
    reordenar,
    adicionarLivro,
    alterarLivro,
    removerLivro
};