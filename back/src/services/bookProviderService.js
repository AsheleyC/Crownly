const GoogleBooksProvider = require('./providers/googleBooksProvider');
const OpenLibraryProvider = require('./providers/openLibraryProvider');
const BrasilApiProvider = require('./providers/brasilApiProvider');

const CACHE_TEMPO = 10 * 60 * 1000;
const CACHE_LIMITE = 200;

const cachePesquisa = new Map();
const requisicoesPendentes = new Map();

function normalizarTexto(valor = '') {
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizarIsbn(valor = '') {
    return String(valor)
        .replace(/[^0-9Xx]/g, '')
        .toUpperCase();
}

function isbn10Para13(isbn) {
    const valor = normalizarIsbn(isbn);

    if (!/^\d{9}[\dX]$/.test(valor)) {
        return null;
    }

    const base = `978${valor.slice(0, 9)}`;

    let soma = 0;

    for (let i = 0; i < base.length; i++) {
        soma += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
    }

    return `${base}${(10 - soma % 10) % 10}`;
}

function isbnsEquivalentes(a, b) {
    const primeiro = normalizarIsbn(a);
    const segundo = normalizarIsbn(b);

    if (!primeiro || !segundo) {
        return false;
    }

    if (primeiro === segundo) {
        return true;
    }

    const isbnA = primeiro.length === 10
        ? isbn10Para13(primeiro)
        : primeiro;

    const isbnB = segundo.length === 10
        ? isbn10Para13(segundo)
        : segundo;

    return Boolean(
        isbnA &&
        isbnB &&
        isbnA === isbnB
    );
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    const isbn13 = valor.length === 10
        ? isbn10Para13(valor)
        : valor;

    return Boolean(
        isbn13 &&
        (
            isbn13.startsWith('97865') ||
            isbn13.startsWith('97885')
        )
    );
}

function consultaCategoria(consulta = '') {
    return /(?:subject|language)\s*:/i.test(consulta);
}

function converterConsultaGoogle(consulta = '') {
    if (!consultaCategoria(consulta)) {
        return consulta;
    }

    const texto = normalizarTexto(consulta);

    if (
        texto.includes('subject romance') &&
        texto.includes('subject fantasy')
    ) {
        return 'subject:fantasy romance';
    }

    if (texto.includes('subject romance')) {
        return 'subject:romance';
    }

    if (texto.includes('subject fantasy')) {
        return 'subject:fantasy';
    }

    if (
        texto.includes('subject classics') ||
        texto.includes('classic literature')
    ) {
        return 'subject:classics';
    }

    if (
        texto.includes('subject mystery') ||
        texto.includes('subject detective')
    ) {
        return 'subject:mystery';
    }

    if (texto.includes('science fiction')) {
        return 'subject:"science fiction"';
    }

    if (
        texto.includes('subject biography') ||
        texto.includes('subject autobiography')
    ) {
        return 'subject:biography';
    }

    if (texto.includes('subject history')) {
        return 'subject:history';
    }

    if (
        texto.includes('subject technology') ||
        texto.includes('subject computers') ||
        texto.includes('subject programming')
    ) {
        return 'subject:technology';
    }

    if (
        texto.includes('young adult') ||
        texto.includes('juvenile fiction')
    ) {
        return 'subject:"young adult"';
    }

    if (texto.includes('subject fiction')) {
        return 'subject:fiction';
    }

    return consulta
        .replace(
            /\blanguage\s*:\s*(?:por|pt|pt-br)\b/gi,
            ''
        )
        .trim() || 'subject:fiction';
}

function capaDoLivro(livro) {
    const capa = Array.isArray(livro?.capa_url)
        ? livro.capa_url.find(
            url =>
                typeof url === 'string' &&
                /^https?:\/\//i.test(url)
        )
        : livro?.capa_url;

    return (
        typeof capa === 'string' &&
        /^https?:\/\//i.test(capa.trim())
    )
        ? capa.trim()
        : null;
}

function normalizarLivro(livro) {
    if (!livro) {
        return null;
    }

    const isbn10 = normalizarIsbn(livro.isbn_10);
    const isbn13 = normalizarIsbn(livro.isbn_13);

    return {
        ...livro,

        titulo: typeof livro.titulo === 'string'
            ? livro.titulo.trim()
            : livro.titulo,

        autor: typeof livro.autor === 'string'
            ? livro.autor.trim()
            : livro.autor,

        isbn_10: isbn10 || null,
        isbn_13: isbn13 || null,

        isbn:
            isbn13 ||
            isbn10 ||
            normalizarIsbn(livro.isbn) ||
            null,

        capa_url: capaDoLivro(livro)
    };
}

function pontuarLivro(livro, consulta = '') {
    let pontos = 0;

    const titulo = normalizarTexto(livro.titulo);
    const termo = normalizarTexto(consulta);

    if (termo && !consultaCategoria(consulta)) {
        if (titulo === termo) {
            pontos += 5000;
        } else if (titulo.includes(termo)) {
            pontos += 2500;
        } else if (
            termo.includes(titulo) &&
            titulo.length > 2
        ) {
            pontos += 1500;
        }
    }

    if (
        ehIsbnBrasileiro(
            livro.isbn_13 ||
            livro.isbn_10 ||
            livro.isbn
        )
    ) {
        pontos += 1200;
    }

    const idioma = String(
        livro.idioma || ''
    ).toLowerCase();

    if (
        ['pt', 'por', 'pt-br'].includes(idioma) ||
        idioma.startsWith('pt-')
    ) {
        pontos += 900;
    }

    if (livro.capa_url) pontos += 400;
    if (livro.isbn_13) pontos += 250;
    if (livro.editora) pontos += 100;
    if (livro.total_paginas > 0) pontos += 50;
    if (livro.descricao) pontos += 25;

    return pontos;
}

function chaveEdicao(livro) {
    const isbn = normalizarIsbn(
        livro.isbn_13 ||
        livro.isbn_10 ||
        livro.isbn
    );

    const isbn13 = isbn.length === 10
        ? isbn10Para13(isbn)
        : isbn;

    if (isbn13) {
        return `isbn:${isbn13}`;
    }

    if (livro.google_books_id) {
        return `google:${livro.google_books_id}`;
    }

    if (livro.open_library_edition_id) {
        return `openlibrary:${livro.open_library_edition_id}`;
    }

    if (livro.provider && livro.provider_id) {
        return `${livro.provider}:${livro.provider_id}`;
    }

    return `titulo:${normalizarTexto(livro.titulo)}:${normalizarTexto(livro.autor)}`;
}

function prepararResultados(
    livros = [],
    limite = 8,
    consulta = '',
    exigirCapa = true,
    manterOrdem = false
) {
    const mapa = new Map();

    for (const bruto of livros) {
        const livro = normalizarLivro(bruto);

        if (
            !livro?.titulo ||
            !livro?.autor ||
            (exigirCapa && !livro.capa_url)
        ) {
            continue;
        }

        const chave = chaveEdicao(livro);
        const anterior = mapa.get(chave);

        if (
            !anterior ||
            (
                !manterOrdem &&
                pontuarLivro(livro, consulta) >
                pontuarLivro(anterior, consulta)
            )
        ) {
            mapa.set(chave, livro);
        }
    }

    const resultados = Array.from(mapa.values());

    if (!manterOrdem) {
        resultados.sort(
            (a, b) =>
                pontuarLivro(b, consulta) -
                pontuarLivro(a, consulta)
        );
    }

    return resultados.slice(0, limite);
}

function buscarCache(chave) {
    const item = cachePesquisa.get(chave);

    if (!item) {
        return undefined;
    }

    if (
        Date.now() - item.criadoEm >=
        CACHE_TEMPO
    ) {
        cachePesquisa.delete(chave);
        return undefined;
    }

    cachePesquisa.delete(chave);
    cachePesquisa.set(chave, item);

    return item.valor;
}

function salvarCache(chave, valor) {
    cachePesquisa.delete(chave);

    cachePesquisa.set(chave, {
        criadoEm: Date.now(),
        valor
    });

    while (cachePesquisa.size > CACHE_LIMITE) {
        cachePesquisa.delete(
            cachePesquisa.keys().next().value
        );
    }
}

async function comCache(chave, executor) {
    const encontrado = buscarCache(chave);

    if (encontrado !== undefined) {
        return encontrado;
    }

    if (requisicoesPendentes.has(chave)) {
        return requisicoesPendentes.get(chave);
    }

    const promessa = Promise.resolve()
        .then(executor)
        .then(resultado => {
            salvarCache(chave, resultado);
            return resultado;
        })
        .finally(() => {
            requisicoesPendentes.delete(chave);
        });

    requisicoesPendentes.set(chave, promessa);

    return promessa;
}

async function buscarBrasilSeguro(isbn) {
    if (!ehIsbnBrasileiro(isbn)) {
        return null;
    }

    try {
        return await BrasilApiProvider.buscarPorIsbn(isbn);
    } catch (error) {
        console.error(
            'BrasilAPI:',
            error.message
        );

        return null;
    }
}

async function buscarGoogleIdSeguro(id) {
    if (!id) {
        return null;
    }

    try {
        return await GoogleBooksProvider.buscarPorId(id);
    } catch (error) {
        console.error(
            'Google Books ID:',
            error.message
        );

        return null;
    }
}

async function buscarGoogleIsbnSeguro(isbn) {
    if (!isbn) {
        return null;
    }

    try {
        return await GoogleBooksProvider.buscarPorIsbn(isbn);
    } catch (error) {
        console.error(
            'Google Books ISBN:',
            error.message
        );

        return null;
    }
}

async function buscarOpenLibraryIsbnSeguro(isbn) {
    if (!isbn) {
        return null;
    }

    try {
        return await OpenLibraryProvider.buscarPorIsbn(isbn);
    } catch (error) {
        console.error(
            'Open Library ISBN:',
            error.message
        );

        return null;
    }
}

function isbnConfere(livro, isbn) {
    return Boolean(
        livro &&
        [
            livro.isbn_13,
            livro.isbn_10,
            livro.isbn
        ].some(valor =>
            isbnsEquivalentes(valor, isbn)
        )
    );
}

async function pesquisarPaginado(
    termo,
    limite = 8,
    pagina = 1
) {
    const consulta = String(termo || '').trim();

    const quantidade = Math.min(
        Math.max(
            Math.floor(Number(limite)) || 8,
            1
        ),
        12
    );

    const paginaAtual = Math.max(
        Math.floor(Number(pagina)) || 1,
        1
    );

    if (!consulta) {
        return {
            resultados: [],
            pagina: paginaAtual,
            total: 0,
            temMais: false
        };
    }

    const chave =
        `catalogo-pt-relevante-v11:${normalizarTexto(consulta)}:${quantidade}:${paginaAtual}`;

    return comCache(chave, async () => {
        const dados =
            await GoogleBooksProvider.pesquisarPaginado(
                converterConsultaGoogle(consulta),
                quantidade,
                paginaAtual,
                false
            );

        const resultados = prepararResultados(
            dados.resultados || [],
            quantidade,
            '',
            true,
            true
        );

        return {
            resultados,
            pagina: paginaAtual,
            total: Number(dados.total) || 0,
            temMais: Boolean(dados.temMais)
        };
    });
}

async function pesquisar(termo, limite = 8) {
    const dados = await pesquisarPaginado(
        termo,
        limite,
        1
    );

    return dados.resultados;
}

async function buscarPorIsbn(isbn) {
    const valor = normalizarIsbn(isbn);

    if (
        valor.length !== 10 &&
        valor.length !== 13
    ) {
        return null;
    }

    return comCache(
        `isbn-edicoes-v4:${valor}`,
        async () => {
            const [brasil, google] = await Promise.all([
                buscarBrasilSeguro(valor),
                buscarGoogleIsbnSeguro(valor)
            ]);

            let correspondentes = [
                brasil,
                google
            ].filter(livro =>
                isbnConfere(livro, valor)
            );

            if (!correspondentes.length) {
                const openLibrary =
                    await buscarOpenLibraryIsbnSeguro(
                        valor
                    );

                if (
                    isbnConfere(openLibrary, valor)
                ) {
                    correspondentes = [
                        openLibrary
                    ];
                }
            }

            if (!correspondentes.length) {
                return null;
            }

            const resultados = prepararResultados(
                correspondentes,
                correspondentes.length,
                '',
                false
            );

            const base = resultados[0];

            const capa =
                base.capa_url ||
                correspondentes
                    .map(capaDoLivro)
                    .find(Boolean) ||
                null;

            return {
                ...base,

                capa_url: capa,

                isbn:
                    base.isbn_13 ||
                    base.isbn_10 ||
                    valor,

                dados_fonte: correspondentes
                    .map(livro =>
                        livro.dados_fonte ||
                        livro.provider
                    )
                    .filter(Boolean)
                    .join('+')
            };
        }
    );
}

async function buscarSelecionado(
    provider,
    providerId
) {
    if (!provider || !providerId) {
        return null;
    }

    if (provider === 'google_books') {
        const google = await buscarGoogleIdSeguro(
            providerId
        );

        if (!google) {
            return null;
        }

        const isbn = normalizarIsbn(
            google.isbn_13 ||
            google.isbn_10 ||
            google.isbn
        );

        const brasil = await buscarBrasilSeguro(
            isbn
        );

        if (!isbnConfere(brasil, isbn)) {
            return google;
        }

        return {
            ...google,

            capa_url:
                capaDoLivro(google) ||
                capaDoLivro(brasil),

            total_paginas:
                google.total_paginas ||
                brasil.total_paginas,

            descricao:
                google.descricao ||
                brasil.descricao,

            genero:
                google.genero ||
                brasil.genero,

            editora:
                google.editora ||
                brasil.editora,

            ano_publicacao:
                google.ano_publicacao ||
                brasil.ano_publicacao,

            dados_fonte:
                'google_books+brasil_api'
        };
    }

    if (provider === 'brasil_api') {
        const brasil = await buscarBrasilSeguro(
            providerId
        );

        if (!brasil) {
            return null;
        }

        const google =
            await buscarGoogleIsbnSeguro(
                providerId
            );

        if (
            !isbnConfere(google, providerId)
        ) {
            return brasil;
        }

        return {
            ...brasil,

            capa_url:
                capaDoLivro(brasil) ||
                capaDoLivro(google),

            descricao:
                brasil.descricao ||
                google.descricao,

            genero:
                brasil.genero ||
                google.genero,

            google_books_id:
                google.google_books_id ||
                null,

            dados_fonte:
                'brasil_api+google_books'
        };
    }

    if (provider === 'open_library') {
        try {
            return await OpenLibraryProvider.buscarPorId(
                providerId
            );
        } catch (error) {
            console.error(
                'Open Library selecionado:',
                error.message
            );

            return null;
        }
    }

    return null;
}

async function buscarPorTituloAutor(
    titulo,
    autor = ''
) {
    const consultaTitulo = String(
        titulo || ''
    ).trim();

    const consultaAutor = String(
        autor || ''
    ).trim();

    if (!consultaTitulo) {
        return null;
    }

    try {
        const google =
            await GoogleBooksProvider.buscarPorTituloAutor(
                consultaTitulo,
                consultaAutor
            );

        return normalizarLivro(google);
    } catch (error) {
        console.error(
            'Google Books título/autor:',
            error.message
        );

        return null;
    }
}

module.exports = {
    pesquisar,
    pesquisarPaginado,
    buscarPorIsbn,
    buscarSelecionado,
    buscarPorTituloAutor
};