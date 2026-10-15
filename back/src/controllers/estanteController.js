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

            if (linha.livro_id && linha.biblioteca_id) {
                mapa.get(linha.estante_id).livros.push({
                    livro_id: linha.livro_id,
                    biblioteca_id: linha.biblioteca_id,
                    titulo: linha.titulo,
                    autor: linha.autor,
                    capa_original_url: linha.capa_original_url,
                    capa_personalizada_url: linha.capa_personalizada_url,
                    capa_url: linha.capa_url,
                    lombada_original_url: linha.lombada_original_url,
                    lombada_personalizada_url: linha.lombada_personalizada_url,
                    lombada_url: linha.lombada_url,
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
                    inicio_pilha: Number(linha.inicio_pilha) || 0,
                    ordem: linha.livro_ordem
                });
            }
        }

        return res.json(Array.from(mapa.values()));
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao carregar as prateleiras.'
        });
    }
}

async function listarBiblioteca(req, res) {
    try {
        const livros = await EstanteModel.listarBiblioteca(req.usuarioId);

        return res.json({
            livros
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao carregar sua biblioteca.'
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

        return res.status(201).json({
            id,
            nome
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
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

        return res.json({
            mensagem: 'Prateleira atualizada.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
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

        return res.json({
            mensagem: 'Prateleira excluída. Os livros continuam na sua biblioteca.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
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

        return res.json({
            mensagem: 'Prateleiras reordenadas.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao reordenar prateleiras.'
        });
    }
}

async function reordenarLivros(req, res) {
    try {
        const estanteId = Number(req.params.id);
        const ordem = req.body?.ordem;
        const inicioPilhas = req.body?.inicio_pilhas;

        if (!Number.isSafeInteger(estanteId) || estanteId <= 0) {
            return res.status(400).json({
                mensagem: 'Prateleira inválida.'
            });
        }

        if (!Array.isArray(ordem)) {
            return res.status(400).json({
                mensagem: 'Envie um array com a ordem dos livros.'
            });
        }

        const ids = ordem.map(Number);

        if (
            !ids.every(id => Number.isSafeInteger(id) && id > 0) ||
            new Set(ids).size !== ids.length
        ) {
            return res.status(400).json({
                mensagem: 'A ordem contém IDs inválidos ou repetidos.'
            });
        }

        if (
            inicioPilhas !== undefined &&
            (
                !Array.isArray(inicioPilhas) ||
                !inicioPilhas.every(
                    id =>
                        Number.isSafeInteger(Number(id)) &&
                        Number(id) > 0 &&
                        ids.includes(Number(id))
                ) ||
                new Set(inicioPilhas.map(Number)).size !== inicioPilhas.length
            )
        ) {
            return res.status(400).json({
                mensagem: 'Separação de pilhas inválida.'
            });
        }

        const resultado = await EstanteModel.reordenarLivros(
            req.usuarioId,
            estanteId,
            ids,
            inicioPilhas === undefined
                ? undefined
                : inicioPilhas.map(Number)
        );

        if (resultado === 'estante_nao_encontrada') {
            return res.status(404).json({
                mensagem: 'Prateleira não encontrada.'
            });
        }

        if (
            resultado === 'ordem_invalida' ||
            resultado === 'pilha_invalida'
        ) {
            return res.status(400).json({
                mensagem: 'Ordem ou formação de pilhas inválida.'
            });
        }

        return res.json({
            mensagem: 'Ordem dos livros salva com sucesso.',
            ordem: ids
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao salvar a ordem dos livros.'
        });
    }
}

function validarIdsUnicos(lista) {
    return (
        Array.isArray(lista) &&
        lista.every(id => Number.isSafeInteger(id) && id > 0) &&
        new Set(lista).size === lista.length
    );
}

async function transferirLivros(req, res) {
    try {
        const destinoId = Number(req.params.id);
        const origemId = Number(req.body?.origem_id);

        const campos = [
            'livro_ids',
            'ordem_origem',
            'ordem_destino',
            'inicio_pilhas_origem',
            'inicio_pilhas_destino'
        ];

        const dados = {};

        for (const campo of campos) {
            if (!Array.isArray(req.body?.[campo])) {
                return res.status(400).json({
                    mensagem: `Campo inválido: ${campo}.`
                });
            }

            dados[campo] = req.body[campo].map(Number);

            if (!validarIdsUnicos(dados[campo])) {
                return res.status(400).json({
                    mensagem: `IDs inválidos ou repetidos em ${campo}.`
                });
            }
        }

        if (
            !Number.isSafeInteger(destinoId) ||
            destinoId <= 0 ||
            !Number.isSafeInteger(origemId) ||
            origemId <= 0 ||
            destinoId === origemId ||
            !dados.livro_ids.length
        ) {
            return res.status(400).json({
                mensagem: 'Prateleiras ou livros inválidos.'
            });
        }

        const resultado = await EstanteModel.transferirLivros(
            req.usuarioId,
            origemId,
            destinoId,
            dados
        );

        if (resultado !== 'ok') {
            const mensagens = {
                estante_nao_encontrada: 'Prateleira não encontrada.',
                transferencia_invalida:
                    'A transferência não corresponde aos livros atuais das prateleiras.',
                pilha_invalida:
                    'A organização das pilhas é inválida ou excede quatro livros.'
            };

            return res.status(
                resultado === 'estante_nao_encontrada' ? 404 : 400
            ).json({
                mensagem:
                    mensagens[resultado] ||
                    'Não foi possível transferir os livros.'
            });
        }

        return res.json({
            mensagem: 'Livros transferidos com sucesso.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Não foi possível transferir os livros.'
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

        return res.json({
            mensagem: 'Livro adicionado à prateleira.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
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

        return res.json({
            mensagem: 'Visualização atualizada.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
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

        return res.json({
            mensagem:
                'Livro removido da prateleira. Ele continua na sua biblioteca.'
        });
    } catch (error) {
        console.error(error);

        return res.status(500).json({
            mensagem: 'Erro ao remover livro da prateleira.'
        });
    }
}

module.exports = {
    listar,
    listarBiblioteca,
    criar,
    renomear,
    excluir,
    reordenar,
    reordenarLivros,
    transferirLivros,
    adicionarLivro,
    alterarLivro,
    removerLivro
};