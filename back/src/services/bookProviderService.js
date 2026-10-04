const GoogleBooksProvider = require('./providers/googleBooksProvider');
const OpenLibraryProvider = require('./providers/openLibraryProvider');
const BrasilApiProvider = require('./providers/brasilApiProvider');

const CACHE_TEMPO = 10 * 60 * 1000;
const cachePesquisa = new Map();

const EDICOES_CANONICAS = [
    {
        buscas: ['a hipotese do amor', 'the love hypothesis'],
        titulo: 'A hipótese do amor',
        tituloOriginal: 'The Love Hypothesis',
        autor: 'Ali Hazelwood',
        googleBooksId: 'qLptEAAAQBAJ',
        isbn13: '9786555653304',
        editora: 'Arqueiro',
        paginas: 336,
        ano: 2022
    }
];

function normalizarTexto(texto = '') {
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) return valor.startsWith('97865') || valor.startsWith('97885');
    if (valor.length === 10) return valor.startsWith('65') || valor.startsWith('85');

    return false;
}

function consultaCategoria(consulta = '') {
    return /(?:subject|language)\s*:/i.test(consulta);
}

function converterConsultaGoogle(consulta = '') {
    if (!consultaCategoria(consulta)) return consulta;

    const texto = normalizarTexto(consulta);

    if (texto.includes('subject romance') && texto.includes('subject fantasy')) return 'romantasy fantasia romance';
    if (texto.includes('subject romance')) return 'romance';
    if (texto.includes('subject fantasy')) return 'fantasia';
    if (texto.includes('classic literature') || texto.includes('subject classics')) return 'clássicos literatura';
    if (texto.includes('subject mystery') || texto.includes('subject detective')) return 'mistério suspense';
    if (texto.includes('science fiction')) return 'ficção científica';
    if (texto.includes('subject biography') || texto.includes('subject autobiography')) return 'biografia';
    if (texto.includes('subject history')) return 'história';
    if (texto.includes('subject technology') || texto.includes('subject computers') || texto.includes('subject programming')) return 'tecnologia programação';
    if (texto.includes('young adult') || texto.includes('juvenile fiction')) return 'jovem adulto';
    if (texto.includes('subject fiction')) return 'ficção romance fantasia';

    return 'livros';
}

function encontrarCanonicaPorConsulta(consulta = '') {
    if (!consulta || consultaCategoria(consulta)) return null;

    const normalizada = normalizarTexto(consulta);

    return EDICOES_CANONICAS.find(edicao => {
        return edicao.buscas.some(busca => normalizarTexto(busca) === normalizada);
    }) || null;
}

function encontrarCanonicaPorIdentificador(provider, providerId) {
    const id = String(providerId || '');

    return EDICOES_CANONICAS.find(edicao => {
        if (provider === 'google_books' && edicao.googleBooksId === id) return true;
        if (provider === 'brasil_api' && edicao.isbn13 === normalizarIsbn(id)) return true;

        return false;
    }) || null;
}

function encontrarCanonicaPorLivro(livro) {
    if (!livro?.titulo) return null;

    const titulo = normalizarTexto(livro.titulo);
    const autor = normalizarTexto(livro.autor);

    return EDICOES_CANONICAS.find(edicao => {
        const tituloCorreto = edicao.buscas.some(busca => {
            const valor = normalizarTexto(busca);

            return titulo === valor || titulo.includes(valor) || valor.includes(titulo);
        });

        if (!tituloCorreto) return false;
        if (!autor) return true;

        const autorCanonico = normalizarTexto(edicao.autor);

        return autor === autorCanonico || autor.includes(autorCanonico) || autorCanonico.includes(autor);
    }) || null;
}

function capaValida(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function capaDoLivro(livro) {
    if (!livro) return null;

    if (capaValida(livro.capa_url)) return livro.capa_url;

    if (Array.isArray(livro.capa_url)) {
        return livro.capa_url.find(capaValida) || null;
    }

    return null;
}

function normalizarLivro(livro) {
    if (!livro) return null;

    return {
        ...livro,
        capa_url: capaDoLivro(livro)
    };
}

async function buscarBrasilSeguro(isbn) {
    if (!ehIsbnBrasileiro(isbn)) return null;

    try {
        return await BrasilApiProvider.buscarPorIsbn(isbn);
    } catch (error) {
        console.error('BrasilAPI:', error.message);
        return null;
    }
}

async function buscarGoogleIdSeguro(id) {
    if (!id) return null;

    try {
        return await GoogleBooksProvider.buscarPorId(id);
    } catch (error) {
        console.error('Google Books ID:', error.message);
        return null;
    }
}

async function buscarGoogleIsbnSeguro(isbn) {
    if (!isbn) return null;

    try {
        return await GoogleBooksProvider.buscarPorIsbn(isbn);
    } catch (error) {
        console.error('Google Books ISBN:', error.message);
        return null;
    }
}

async function carregarCanonica(edicao) {
    if (!edicao) return null;

    const [brasil, google] = await Promise.all([
        buscarBrasilSeguro(edicao.isbn13),
        buscarGoogleIdSeguro(edicao.googleBooksId)
    ]);

    const base = brasil || google;

    if (!base) return null;

    const capaBrasil = capaDoLivro(brasil);
    const capaGoogle = capaDoLivro(google);
    const capa = capaBrasil || capaGoogle;

    const provider = brasil ? 'brasil_api' : 'google_books';
    const providerId = brasil ? edicao.isbn13 : edicao.googleBooksId;

    return {
        ...base,
        provider,
        provider_id: providerId,
        titulo: edicao.titulo,
        titulo_original: edicao.tituloOriginal,
        autor: edicao.autor,
        capa_url: capa,
        total_paginas: edicao.paginas || base.total_paginas,
        isbn: edicao.isbn13,
        isbn_10: null,
        isbn_13: edicao.isbn13,
        editora: edicao.editora || base.editora,
        ano_publicacao: edicao.ano || base.ano_publicacao,
        idioma: 'pt',
        google_books_id: edicao.googleBooksId,
        capa_fonte: capaBrasil ? brasil.capa_fonte : google?.capa_fonte || null,
        dados_fonte: brasil && google ? 'brasil_api+google_books+canonica' : brasil ? 'brasil_api+canonica' : 'google_books+canonica'
    };
}

function livroBrasileiro(livro) {
    if (!livro) return false;

    return ehIsbnBrasileiro(
        livro.isbn_13 ||
        livro.isbn_10 ||
        livro.isbn
    );
}

function chaveLivro(livro) {
    if (livro.isbn_13) return `isbn:${normalizarIsbn(livro.isbn_13)}`;
    if (livro.google_books_id) return `google:${livro.google_books_id}`;
    if (livro.provider_id) return `${livro.provider}:${livro.provider_id}`;

    return `${normalizarTexto(livro.titulo)}:${normalizarTexto(livro.autor)}`;
}

function removerDuplicados(livros = []) {
    const mapa = new Map();

    for (const bruto of livros) {
        const livro = normalizarLivro(bruto);

        if (!livro?.titulo || !livro?.autor) continue;

        const chave = chaveLivro(livro);

        if (!mapa.has(chave)) mapa.set(chave, livro);
    }

    return Array.from(mapa.values());
}

function prepararResultados(livros = [], limite = 8) {
    return removerDuplicados(livros)
        .filter(livro => livroBrasileiro(livro))
        .filter(livro => livro.capa_url)
        .slice(0, limite);
}

function buscarCache(chave) {
    const item = cachePesquisa.get(chave);

    if (!item) return null;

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

async function pesquisarGoogleSeguro(termo, limite, pagina) {
    try {
        return await GoogleBooksProvider.pesquisarPaginado(termo, limite, pagina, true);
    } catch (error) {
        console.error('Google Books catálogo:', error.message);

        return {
            resultados: [],
            pagina,
            total: 0,
            temMais: false
        };
    }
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

    const chaveCache = `${normalizarTexto(consulta)}:${quantidade}:${paginaAtual}:br-v5`;
    const cache = buscarCache(chaveCache);

    if (cache) return cache;

    const canonica = encontrarCanonicaPorConsulta(consulta);

    if (canonica && paginaAtual === 1) {
        const livro = await carregarCanonica(canonica);

        if (livro) {
            const resposta = {
                resultados: [livro],
                pagina: 1,
                total: 1,
                temMais: false
            };

            salvarCache(chaveCache, resposta);

            return resposta;
        }
    }

    const consultaGoogle = converterConsultaGoogle(consulta);
    const dados = await pesquisarGoogleSeguro(consultaGoogle, quantidade, paginaAtual);
    const resultados = prepararResultados(dados.resultados || [], quantidade);

    const resposta = {
        resultados,
        pagina: paginaAtual,
        total: resultados.length,
        temMais: Boolean(dados.temMais)
    };

    salvarCache(chaveCache, resposta);

    return resposta;
}

async function pesquisar(termo, limite = 8) {
    const dados = await pesquisarPaginado(termo, limite, 1);

    return dados.resultados;
}

async function buscarPorIsbn(isbn) {
    const valor = normalizarIsbn(isbn);

    const canonica = EDICOES_CANONICAS.find(edicao => edicao.isbn13 === valor);

    if (canonica) {
        const livro = await carregarCanonica(canonica);

        if (livro) return livro;
    }

    if (ehIsbnBrasileiro(valor)) {
        const [brasil, google] = await Promise.all([
            buscarBrasilSeguro(valor),
            buscarGoogleIsbnSeguro(valor)
        ]);

        if (brasil || google) {
            const base = brasil || google;

            return {
                ...base,
                capa_url: capaDoLivro(brasil) || capaDoLivro(google),
                idioma: 'pt',
                dados_fonte: brasil && google ? 'brasil_api+google_books' : base.dados_fonte
            };
        }

        return null;
    }

    const google = await buscarGoogleIsbnSeguro(valor);

    if (google) return google;

    try {
        return await OpenLibraryProvider.buscarPorIsbn(valor);
    } catch (error) {
        console.error('Open Library ISBN:', error.message);
        return null;
    }
}

async function buscarSelecionado(provider, providerId) {
    if (!provider || !providerId) return null;

    const canonica = encontrarCanonicaPorIdentificador(provider, providerId);

    if (canonica) {
        const livro = await carregarCanonica(canonica);

        if (livro) return livro;
    }

    if (provider === 'google_books') {
        const google = await buscarGoogleIdSeguro(providerId);

        if (!google) return null;

        const canonicaLivro = encontrarCanonicaPorLivro(google);

        if (canonicaLivro) {
            const livro = await carregarCanonica(canonicaLivro);

            if (livro) return livro;
        }

        const isbn = normalizarIsbn(
            google.isbn_13 ||
            google.isbn_10 ||
            google.isbn
        );

        if (ehIsbnBrasileiro(isbn)) {
            const brasil = await buscarBrasilSeguro(isbn);

            if (brasil) {
                return {
                    ...google,
                    titulo: brasil.titulo || google.titulo,
                    autor: brasil.autor || google.autor,
                    capa_url: capaDoLivro(brasil) || capaDoLivro(google),
                    total_paginas: brasil.total_paginas || google.total_paginas,
                    isbn: brasil.isbn || google.isbn,
                    isbn_10: brasil.isbn_10 || google.isbn_10,
                    isbn_13: brasil.isbn_13 || google.isbn_13,
                    editora: brasil.editora || google.editora,
                    ano_publicacao: brasil.ano_publicacao || google.ano_publicacao,
                    idioma: 'pt',
                    dados_fonte: 'google_books+brasil_api'
                };
            }
        }

        return google;
    }

    if (provider === 'brasil_api') {
        const brasil = await buscarBrasilSeguro(providerId);

        if (!brasil) return null;

        const canonicaLivro = encontrarCanonicaPorLivro(brasil);

        if (canonicaLivro) {
            const livro = await carregarCanonica(canonicaLivro);

            if (livro) return livro;
        }

        const google = await buscarGoogleIsbnSeguro(providerId);

        return {
            ...brasil,
            capa_url: capaDoLivro(brasil) || capaDoLivro(google),
            descricao: brasil.descricao || google?.descricao || null,
            genero: brasil.genero || google?.genero || null,
            google_books_id: google?.google_books_id || null,
            idioma: 'pt',
            dados_fonte: google ? 'brasil_api+google_books' : brasil.dados_fonte
        };
    }

    if (provider === 'open_library') {
        try {
            return await OpenLibraryProvider.buscarPorId(providerId);
        } catch (error) {
            console.error('Open Library selecionado:', error.message);
            return null;
        }
    }

    return null;
}

async function buscarPorTituloAutor(titulo, autor = '') {
    const canonica = encontrarCanonicaPorConsulta(titulo);

    if (canonica) {
        const autorConsulta = normalizarTexto(autor);
        const autorCanonico = normalizarTexto(canonica.autor);

        if (!autorConsulta || autorConsulta === autorCanonico || autorCanonico.includes(autorConsulta)) {
            const livro = await carregarCanonica(canonica);

            if (livro) return livro;
        }
    }

    try {
        const google = await GoogleBooksProvider.buscarPorTituloAutor(titulo, autor);

        if (google && livroBrasileiro(google)) return google;
    } catch (error) {
        console.error('Google Books título/autor:', error.message);
    }

    return null;
}

module.exports = { pesquisar, pesquisarPaginado, buscarPorIsbn, buscarSelecionado, buscarPorTituloAutor };