const pool = require('../database/connection');
const LivroModel = require('../models/LivroModel');
const BookProviderService = require('../services/bookProviderService');

const TEMPO_CACHE_DESTAQUES = 60 * 60 * 1000;

let cacheDestaques = null;
let cacheDestaquesCriadoEm = 0;

function texto(valor) {
    if (typeof valor !== 'string') {
        return null;
    }

    const resultado = valor.trim();

    return resultado || null;
}

function numero(valor) {
    const resultado = Number(valor);

    return Number.isFinite(resultado)
        ? resultado
        : null;
}

async function buscarCatalogo(req, res) {
    try {
        const termo = String(req.query.q || '').trim();

        const limite = Math.min(
            Math.max(Number(req.query.limit) || 8, 1),
            12
        );

        const pagina = Math.max(
            Number(req.query.page) || 1,
            1
        );

        if (termo.length < 2) {
            return res.status(400).json({
                mensagem: 'Informe pelo menos 2 caracteres para pesquisar.'
            });
        }

        const dados = await BookProviderService.pesquisarPaginado(
            termo,
            limite,
            pagina
        );

        return res.json({
            resultados: dados.resultados,
            pagina: dados.pagina,
            total: dados.total,
            tem_mais: dados.temMais
        });
    } catch (error) {
        console.error(
            'Erro ao buscar catálogo:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível pesquisar o catálogo.'
        });
    }
}

async function buscarIsbn(req, res) {
    try {
        const isbn = String(req.params.isbn || '')
            .replace(/[^0-9Xx]/g, '');

        if (
            isbn.length !== 10 &&
            isbn.length !== 13
        ) {
            return res.status(400).json({
                mensagem: 'ISBN inválido.'
            });
        }

        const livro = await BookProviderService.buscarPorIsbn(
            isbn
        );

        if (!livro) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado.',
                livro: null
            });
        }

        return res.json({
            livro
        });
    } catch (error) {
        console.error(
            'Erro ao buscar ISBN:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível buscar o ISBN.'
        });
    }
}

async function buscarGrupoDestaque(termo, limite = 4) {
    try {
        const dados = await BookProviderService.pesquisarPaginado(
            termo,
            limite,
            1
        );

        return dados.resultados || [];
    } catch (error) {
        console.error(
            `Erro ao buscar destaque "${termo}":`,
            error.message
        );

        return [];
    }
}

async function destaques(req, res) {
    try {
        const agora = Date.now();

        if (
            cacheDestaques &&
            agora - cacheDestaquesCriadoEm < TEMPO_CACHE_DESTAQUES
        ) {
            return res.json(cacheDestaques);
        }

        const [
            romance,
            romantasia,
            fantasia
        ] = await Promise.all([
            buscarGrupoDestaque('Ali Hazelwood', 4),
            buscarGrupoDestaque('Rebecca Yarros', 4),
            buscarGrupoDestaque('J. K. Rowling', 4)
        ]);

        cacheDestaques = {
            romance,
            romantasia,
            fantasia
        };

        cacheDestaquesCriadoEm = Date.now();

        return res.json(
            cacheDestaques
        );
    } catch (error) {
        console.error(
            'Erro ao buscar destaques:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível carregar os destaques.'
        });
    }
}

async function detalhes(req, res) {
    try {
        const livroId = Number(req.params.id);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const livro = await LivroModel.buscarPorId(
            livroId
        );

        if (!livro) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado.'
            });
        }

        const biblioteca = await LivroModel.buscarNaBiblioteca(
            req.usuarioId,
            livroId
        );

        return res.json({
            livro,
            biblioteca
        });
    } catch (error) {
        console.error(
            'Erro ao carregar detalhes:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível carregar o livro.'
        });
    }
}

async function adicionar(req, res) {
    try {
        const {
            livro_id,
            provider,
            provider_id,
            titulo,
            autor,
            capa_url,
            total_paginas,
            genero,
            descricao,
            isbn,
            isbn_10,
            isbn_13,
            editora,
            ano_publicacao,
            idioma,
            status = 'quero_ler',
            formato = 'fisico',
            pagina_atual = 0
        } = req.body;

        let livro = null;

        if (livro_id) {
            livro = await LivroModel.buscarPorId(
                Number(livro_id)
            );

            if (!livro) {
                return res.status(404).json({
                    mensagem: 'Livro não encontrado.'
                });
            }
        } else if (
            provider &&
            provider_id
        ) {
            const dadosExternos = await BookProviderService.buscarSelecionado(
                provider,
                provider_id
            );

            if (!dadosExternos) {
                return res.status(404).json({
                    mensagem: 'Não foi possível localizar a edição selecionada.'
                });
            }

            if (!dadosExternos.titulo) {
                return res.status(400).json({
                    mensagem: 'O livro encontrado não possui título válido.'
                });
            }

            if (!dadosExternos.autor) {
                return res.status(400).json({
                    mensagem: 'O livro encontrado não possui autor válido.'
                });
            }

            if (!dadosExternos.capa_url) {
                return res.status(400).json({
                    mensagem: 'Não encontramos uma capa válida para essa edição.'
                });
            }

            livro = await LivroModel.salvarLivro(
                dadosExternos
            );
        } else {
            const tituloManual = texto(titulo);
            const autorManual = texto(autor);
            const capaManual = texto(capa_url);

            if (!tituloManual) {
                return res.status(400).json({
                    mensagem: 'Informe o título.'
                });
            }

            if (!autorManual) {
                return res.status(400).json({
                    mensagem: 'Informe o autor.'
                });
            }

            let externo = null;

            const isbnBusca =
                texto(isbn_13) ||
                texto(isbn) ||
                texto(isbn_10);

            if (isbnBusca) {
                externo = await BookProviderService.buscarPorIsbn(
                    isbnBusca
                ).catch(() => null);
            }

            if (!externo) {
                externo = await BookProviderService.buscarPorTituloAutor(
                    tituloManual,
                    autorManual
                ).catch(() => null);
            }

            const dadosManual = {
                provider: externo?.provider || 'manual',
                provider_id: externo?.provider_id || null,
                titulo: tituloManual,
                titulo_original: externo?.titulo_original || null,
                autor: autorManual,
                capa_url: capaManual || externo?.capa_url || null,
                total_paginas: numero(total_paginas) || externo?.total_paginas || null,
                genero: texto(genero) || externo?.genero || null,
                descricao: texto(descricao) || externo?.descricao || null,
                isbn: texto(isbn) || externo?.isbn || null,
                isbn_10: texto(isbn_10) || externo?.isbn_10 || null,
                isbn_13: texto(isbn_13) || externo?.isbn_13 || null,
                editora: texto(editora) || externo?.editora || null,
                ano_publicacao: numero(ano_publicacao) || externo?.ano_publicacao || null,
                idioma: texto(idioma) || externo?.idioma || null,
                google_books_id: null,
                open_library_work_id: externo?.open_library_work_id || null,
                open_library_edition_id: externo?.open_library_edition_id || null,
                capa_fonte: capaManual
                    ? 'manual'
                    : externo?.capa_fonte || null,
                dados_fonte: externo
                    ? 'manual+open_library'
                    : 'manual'
            };

            if (!dadosManual.capa_url) {
                return res.status(400).json({
                    mensagem: 'Informe uma capa para o livro.'
                });
            }

            livro = await LivroModel.salvarLivro(
                dadosManual
            );
        }

        const existente = await LivroModel.buscarNaBiblioteca(
            req.usuarioId,
            livro.id
        );

        if (existente) {
            return res.status(409).json({
                mensagem: 'Esse livro já está na sua biblioteca.',
                livro,
                biblioteca: existente
            });
        }

        const bibliotecaId = await LivroModel.adicionarNaBiblioteca(
            req.usuarioId,
            livro.id,
            {
                status,
                formato,
                pagina_atual
            }
        );

        return res.status(201).json({
            mensagem: 'Livro adicionado à biblioteca.',
            livro,
            biblioteca_id: bibliotecaId
        });
    } catch (error) {
        console.error(
            'Erro ao adicionar livro:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível adicionar o livro.'
        });
    }
}

async function sincronizarLivro(req, res) {
    try {
        const livroId = Number(req.params.id);

        const livroAtual = await LivroModel.buscarPorId(
            livroId
        );

        if (!livroAtual) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado.'
            });
        }

        if (!livroAtual.open_library_edition_id) {
            return res.status(400).json({
                mensagem: 'Esse livro não possui uma edição da Open Library vinculada.'
            });
        }

        const atualizado = await BookProviderService.buscarSelecionado(
            'open_library',
            livroAtual.open_library_edition_id
        );

        if (!atualizado) {
            return res.status(404).json({
                mensagem: 'Não foi possível atualizar os dados desse livro.'
            });
        }

        const livro = await LivroModel.salvarLivro(
            atualizado
        );

        return res.json({
            mensagem: 'Livro atualizado.',
            livro
        });
    } catch (error) {
        console.error(
            'Erro ao sincronizar livro:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível sincronizar o livro.'
        });
    }
}

async function removerDaBiblioteca(req, res) {
    try {
        const livroId = Number(req.params.id);

        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const [resultado] = await pool.query(
            `DELETE FROM biblioteca
       WHERE usuario_id = ?
       AND livro_id = ?`,
            [
                req.usuarioId,
                livroId
            ]
        );

        if (!resultado.affectedRows) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        return res.json({
            mensagem: 'Livro removido da biblioteca.'
        });
    } catch (error) {
        console.error(
            'Erro ao remover livro:',
            error
        );

        return res.status(500).json({
            mensagem: 'Não foi possível remover o livro.'
        });
    }
}

module.exports = {
    buscarCatalogo,
    buscarIsbn,
    destaques,
    detalhes,
    adicionar,
    sincronizarLivro,
    removerDaBiblioteca
};