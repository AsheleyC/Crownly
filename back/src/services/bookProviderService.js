const OpenLibraryProvider = require('./providers/openLibraryProvider');
const BrasilApiProvider = require('./providers/brasilApiProvider');
const { encontrarAliasPorBusca, aplicarAlias } = require('./bookAliases');

const CACHE_TEMPO = 10 * 60 * 1000;
const cachePesquisa = new Map();

function normalizarTexto(texto = '') {
    return String(texto)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function tokens(texto = '') {
    const ignorar = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'um', 'uma']);

    return normalizarTexto(texto)
        .split(' ')
        .filter(token => token.length > 1 && !ignorar.has(token));
}

function similaridade(a = '', b = '') {
    const textoA = normalizarTexto(a);
    const textoB = normalizarTexto(b);

    if (!textoA || !textoB) return 0;
    if (textoA === textoB) return 1;
    if (textoB.startsWith(textoA)) return 0.98;
    if (textoB.includes(textoA)) return 0.93;
    if (textoA.includes(textoB)) return 0.84;

    const tokensA = new Set(tokens(textoA));
    const tokensB = new Set(tokens(textoB));

    if (!tokensA.size || !tokensB.size) {
        return 0;
    }

    let comuns = 0;

    for (const token of tokensA) {
        if (tokensB.has(token)) {
            comuns++;
        }
    }

    return comuns / tokensA.size;
}

function autorCompativel(a = '', b = '') {
    if (!a || !b) {
        return false;
    }

    const autorA = normalizarTexto(a);
    const autorB = normalizarTexto(b);

    if (autorA === autorB) {
        return true;
    }

    if (autorA.includes(autorB) || autorB.includes(autorA)) {
        return true;
    }

    const sobrenomeA = autorA.split(' ').filter(Boolean).pop();
    const sobrenomeB = autorB.split(' ').filter(Boolean).pop();

    return Boolean(sobrenomeA && sobrenomeB && sobrenomeA === sobrenomeB);
}

function relevanciaBusca(termo, livro) {
    const titulo = similaridade(termo, livro.titulo);
    const original = similaridade(termo, livro.titulo_original);
    const autor = similaridade(termo, livro.autor);

    return Math.max(titulo, original, autor);
}

function pontuarLivro(livro, termo = '') {
    let pontos = relevanciaBusca(termo, livro) * 3000;

    if (livro.idioma === 'pt') pontos += 1000;
    if (BrasilApiProvider.ehIsbnBrasileiro(livro.isbn_13 || livro.isbn_10 || livro.isbn)) pontos += 900;
    if (livro.capa_url) pontos += 300;
    if (livro.isbn_13) pontos += 150;
    if (livro.autor) pontos += 100;
    if (livro.total_paginas) pontos += 50;

    return pontos;
}

function pontuarEdicao(edicao) {
    let pontos = 0;

    if (edicao.brasileira && edicao.idioma === 'pt') {
        pontos += 5000;
    } else if (edicao.brasileira) {
        pontos += 4000;
    } else if (edicao.idioma === 'pt') {
        pontos += 2500;
    }

    if (edicao.isbn_13) pontos += 600;
    if (edicao.capa_url) pontos += 300;
    if (edicao.total_paginas) pontos += 100;
    if (edicao.editora) pontos += 50;

    return pontos;
}

function prepararAlias(livro, alias) {
    if (!livro) {
        return null;
    }

    return {
        ...livro,
        titulo: livro.idioma === 'pt' ? livro.titulo : alias.titulo,
        titulo_original: livro.titulo_original || alias.tituloOriginal,
        autor: livro.autor || alias.autor,
        alias_crownly: true
    };
}

function removerDuplicados(livros) {
    const mapa = new Map();

    for (const livro of livros) {
        if (!livro?.provider_id) {
            continue;
        }

        const chave = livro.open_library_work_id
            ? `work:${livro.open_library_work_id}`
            : livro.isbn_13
                ? `isbn:${livro.isbn_13}`
                : `${normalizarTexto(livro.titulo)}|${normalizarTexto(livro.autor)}`;

        const existente = mapa.get(chave);

        if (!existente || pontuarLivro(livro) > pontuarLivro(existente)) {
            mapa.set(chave, livro);
        }
    }

    return Array.from(mapa.values());
}

function buscarCache(chave) {
    const item = cachePesquisa.get(chave);

    if (!item) {
        return null;
    }

    if (Date.now() - item.criadoEm > CACHE_TEMPO) {
        cachePesquisa.delete(chave);
        return null;
    }

    return item.valor;
}

function salvarCache(chave, valor) {
    cachePesquisa.set(chave, {
        criadoEm: Date.now(),
        valor
    });
}

function mesclarBrasilApi(openLibrary, brasilApi) {
    if (!openLibrary) {
        return brasilApi;
    }

    if (!brasilApi) {
        return openLibrary;
    }

    return {
        ...openLibrary,
        provider: 'open_library',
        provider_id: openLibrary.provider_id,
        titulo: brasilApi.titulo || openLibrary.titulo,
        titulo_original: openLibrary.titulo_original,
        autor: brasilApi.autor || openLibrary.autor,
        capa_url: brasilApi.capa_url || openLibrary.capa_url,
        total_paginas: brasilApi.total_paginas || openLibrary.total_paginas,
        genero: brasilApi.genero || openLibrary.genero,
        descricao: brasilApi.descricao || openLibrary.descricao,
        isbn: brasilApi.isbn || openLibrary.isbn,
        isbn_10: brasilApi.isbn_10 || openLibrary.isbn_10,
        isbn_13: brasilApi.isbn_13 || openLibrary.isbn_13,
        editora: brasilApi.editora || openLibrary.editora,
        ano_publicacao: brasilApi.ano_publicacao || openLibrary.ano_publicacao,
        idioma: 'pt',
        open_library_work_id: openLibrary.open_library_work_id,
        open_library_edition_id: openLibrary.open_library_edition_id,
        capa_fonte: brasilApi.capa_url ? brasilApi.capa_fonte : openLibrary.capa_fonte,
        dados_fonte: `${brasilApi.dados_fonte}+open_library`
    };
}

function organizarResultados(resultados, termo, limite) {
    return removerDuplicados(
        resultados
            .filter(Boolean)
            .filter(livro => livro?.provider_id && livro?.titulo)
    )
        .sort((a, b) => pontuarLivro(b, termo) - pontuarLivro(a, termo))
        .slice(0, limite);
}

async function pesquisarComAlias(alias, limite, pagina) {
    let dados = await OpenLibraryProvider.pesquisarPaginado(alias.tituloOriginal, limite, pagina, true);

    if (!dados.resultados.length) {
        dados = await OpenLibraryProvider.pesquisarPaginado(alias.tituloOriginal, limite, pagina, false);
    }

    const resultados = dados.resultados
        .filter(livro => {
            if (!livro?.provider_id || !livro?.titulo) {
                return false;
            }

            if (livro.autor && !autorCompativel(alias.autor, livro.autor)) {
                return false;
            }

            return true;
        })
        .map(livro => prepararAlias(livro, alias));

    return {
        resultados: organizarResultados(resultados, alias.tituloOriginal, limite),
        pagina: dados.pagina,
        total: dados.total,
        temMais: dados.temMais
    };
}

async function pesquisarPaginado(termo, limite = 8, pagina = 1) {
    const consulta = String(termo || '').trim();
    const quantidade = Math.min(Math.max(Number(limite) || 8, 1), 12);
    const paginaAtual = Math.max(Number(pagina) || 1, 1);

    if (!consulta) {
        return {
            resultados: [],
            pagina: paginaAtual,
            total: 0,
            temMais: false
        };
    }

    const chaveCache = `${normalizarTexto(consulta)}:${quantidade}:${paginaAtual}:pt`;
    const cache = buscarCache(chaveCache);

    if (cache) {
        return cache;
    }

    const alias = encontrarAliasPorBusca(consulta);

    if (alias) {
        const respostaAlias = await pesquisarComAlias(alias, quantidade, paginaAtual);

        salvarCache(chaveCache, respostaAlias);

        return respostaAlias;
    }

    let dados = await OpenLibraryProvider.pesquisarPaginado(consulta, quantidade, paginaAtual, true);

    if (!dados.resultados.length) {
        dados = await OpenLibraryProvider.pesquisarPaginado(consulta, quantidade, paginaAtual, false);
    }

    const preparados = dados.resultados
        .map(aplicarAlias)
        .filter(Boolean);

    const resposta = {
        resultados: organizarResultados(preparados, consulta, quantidade),
        pagina: dados.pagina,
        total: dados.total,
        temMais: dados.temMais
    };

    salvarCache(chaveCache, resposta);

    return resposta;
}

async function pesquisar(termo, limite = 8) {
    const dados = await pesquisarPaginado(termo, limite, 1);

    return dados.resultados;
}

async function buscarPorIsbn(isbn) {
    const isbnLimpo = normalizarIsbn(isbn);

    if (BrasilApiProvider.ehIsbnBrasileiro(isbnLimpo)) {
        const brasil = await BrasilApiProvider.buscarPorIsbn(isbnLimpo);
        const openLibrary = await OpenLibraryProvider.buscarPorIsbn(isbnLimpo);

        if (brasil && openLibrary) {
            return aplicarAlias(mesclarBrasilApi(openLibrary, brasil));
        }

        if (brasil) {
            return aplicarAlias(brasil);
        }

        if (openLibrary) {
            return aplicarAlias(openLibrary);
        }

        return null;
    }

    const livro = await OpenLibraryProvider.buscarPorIsbn(isbnLimpo);

    return aplicarAlias(livro);
}

async function enriquecerEdicaoBrasileira(edicoes) {
    const brasileiras = edicoes
        .filter(edicao => edicao.brasileira)
        .sort((a, b) => pontuarEdicao(b) - pontuarEdicao(a))
        .slice(0, 4);

    if (!brasileiras.length) {
        return null;
    }

    const consultas = brasileiras.map(async edicao => {
        const isbn = edicao.isbn_13 || edicao.isbn_10;

        if (!isbn) {
            return {
                edicao,
                brasil: null
            };
        }

        const brasil = await BrasilApiProvider.buscarPorIsbn(isbn);

        return {
            edicao,
            brasil
        };
    });

    const respostas = await Promise.all(consultas);

    const confirmada = respostas.find(item => item.brasil);

    return confirmada || {
        edicao: brasileiras[0],
        brasil: null
    };
}

async function buscarSelecionado(provider, providerId) {
    if (!provider || !providerId) {
        return null;
    }

    if (provider === 'brasil_api') {
        const brasil = await BrasilApiProvider.buscarPorIsbn(providerId);

        if (!brasil) {
            return null;
        }

        const openLibrary = await OpenLibraryProvider.buscarPorIsbn(providerId);

        if (openLibrary) {
            return aplicarAlias(mesclarBrasilApi(openLibrary, brasil));
        }

        return aplicarAlias(brasil);
    }

    if (provider !== 'open_library') {
        return null;
    }

    const selecionado = await OpenLibraryProvider.buscarPorId(providerId);

    if (!selecionado) {
        return null;
    }

    if (!selecionado.open_library_work_id) {
        return aplicarAlias(selecionado);
    }

    const edicoes = await OpenLibraryProvider.listarEdicoesDoWork(selecionado.open_library_work_id, 300);

    if (!edicoes.length) {
        return aplicarAlias(selecionado);
    }

    const brasileira = await enriquecerEdicaoBrasileira(edicoes);

    if (brasileira?.edicao) {
        const edicaoOpenLibrary = await OpenLibraryProvider.buscarPorId(brasileira.edicao.edition_id);

        if (edicaoOpenLibrary) {
            const final = brasileira.brasil
                ? mesclarBrasilApi(edicaoOpenLibrary, brasileira.brasil)
                : edicaoOpenLibrary;

            return aplicarAlias(final);
        }
    }

    const portuguesas = edicoes
        .filter(edicao => edicao.idioma === 'pt')
        .sort((a, b) => pontuarEdicao(b) - pontuarEdicao(a));

    if (portuguesas.length) {
        const melhorPortuguesa = await OpenLibraryProvider.buscarPorId(portuguesas[0].edition_id);

        if (melhorPortuguesa) {
            return aplicarAlias(melhorPortuguesa);
        }
    }

    return aplicarAlias(selecionado);
}

async function buscarPorTituloAutor(titulo, autor = '') {
    const alias = encontrarAliasPorBusca(titulo);

    const tituloBusca = alias?.tituloOriginal || titulo;
    const autorBusca = alias?.autor || autor;

    let resultados = await OpenLibraryProvider.buscarPorTituloAutor(tituloBusca, autorBusca, 12, 1, true);

    if (!resultados.length) {
        resultados = await OpenLibraryProvider.buscarPorTituloAutor(tituloBusca, autorBusca, 12, 1, false);
    }

    const candidatos = resultados
        .filter(livro => {
            if (!livro?.provider_id || !livro?.titulo) {
                return false;
            }

            if (autorBusca && livro.autor && !autorCompativel(autorBusca, livro.autor)) {
                return false;
            }

            return true;
        })
        .map(livro => {
            return alias
                ? prepararAlias(livro, alias)
                : aplicarAlias(livro);
        })
        .filter(Boolean);

    const organizados = organizarResultados(candidatos, tituloBusca, 12);

    return organizados[0] || null;
}

module.exports = { pesquisar, pesquisarPaginado, buscarPorIsbn, buscarSelecionado, buscarPorTituloAutor };