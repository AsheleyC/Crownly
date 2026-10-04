const BASE_URL = 'https://brasilapi.com.br/api/isbn/v1';
const CACHE_TEMPO = 12 * 60 * 60 * 1000;
const CACHE_NEGATIVO_TEMPO = 30 * 60 * 1000;
const cacheIsbn = new Map();

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function ehIsbnValido(isbn) {
    return isbn.length === 10 || isbn.length === 13;
}

function isbn10Para13(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length !== 10) return null;

    const base = `978${valor.slice(0, 9)}`;
    let soma = 0;

    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (i % 2 === 0 ? 1 : 3);

    return `${base}${(10 - (soma % 10)) % 10}`;
}

function isbnsEquivalentes(a, b) {
    const valorA = normalizarIsbn(a);
    const valorB = normalizarIsbn(b);

    if (!valorA || !valorB) return false;
    if (valorA === valorB) return true;

    const isbn13A = valorA.length === 10 ? isbn10Para13(valorA) : valorA;
    const isbn13B = valorB.length === 10 ? isbn10Para13(valorB) : valorB;

    return Boolean(isbn13A && isbn13B && isbn13A === isbn13B);
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) return valor.startsWith('97885') || valor.startsWith('97865');
    if (valor.length === 10) return valor.startsWith('85') || valor.startsWith('65');

    return false;
}

function normalizarCapa(url) {
    if (!url || typeof url !== 'string') return null;

    const limpa = url.trim().replace(/^http:\/\//i, 'https://');

    if (!limpa.startsWith('https://')) return null;

    return limpa;
}

function normalizarAutores(autores) {
    if (!Array.isArray(autores)) return null;

    const nomes = autores.map(autor => String(autor || '').trim()).filter(Boolean);
    return nomes.length ? nomes.join(', ') : null;
}

function primeiroAssunto(assuntos) {
    if (!Array.isArray(assuntos)) return null;

    const assunto = assuntos.map(item => String(item || '').trim()).find(Boolean);
    return assunto || null;
}

function buscarCache(isbn) {
    const item = cacheIsbn.get(isbn);

    if (!item) return undefined;

    const limite = item.valor ? CACHE_TEMPO : CACHE_NEGATIVO_TEMPO;

    if (Date.now() - item.criadoEm > limite) {
        cacheIsbn.delete(isbn);
        return undefined;
    }

    return item.valor;
}

function salvarCache(isbn, valor) {
    cacheIsbn.set(isbn, { criadoEm: Date.now(), valor });
}

function mapearLivro(dados, isbnPesquisado) {
    if (!dados?.title) return null;

    const isbnResposta = normalizarIsbn(dados.isbn || isbnPesquisado);
    const isbn13 = isbnResposta.length === 13 ? isbnResposta : null;
    const isbn10 = isbnResposta.length === 10 ? isbnResposta : null;
    const capa = normalizarCapa(dados.cover_url);
    const autor = normalizarAutores(dados.authors);

    if (!autor) return null;

    return {
        provider: 'brasil_api',
        provider_id: isbnResposta,
        titulo: String(dados.title).trim(),
        titulo_original: null,
        autor,
        capa_url: capa,
        total_paginas: Number(dados.page_count) || null,
        genero: primeiroAssunto(dados.subjects),
        descricao: typeof dados.synopsis === 'string' ? dados.synopsis.trim() || null : null,
        isbn: isbn13 || isbn10,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: typeof dados.publisher === 'string' ? dados.publisher.trim() || null : null,
        ano_publicacao: Number(dados.year) || null,
        idioma: 'pt',
        google_books_id: null,
        open_library_work_id: null,
        open_library_edition_id: null,
        capa_fonte: capa ? `brasil_api:${dados.provider || 'brasil'}` : null,
        dados_fonte: `brasil_api:${dados.provider || 'brasil'}`,
        brasil_api_provider: dados.provider || null
    };
}

async function buscarPorIsbn(isbn) {
    const isbnLimpo = normalizarIsbn(isbn);

    if (!ehIsbnValido(isbnLimpo) || !ehIsbnBrasileiro(isbnLimpo)) return null;

    const cache = buscarCache(isbnLimpo);

    if (cache !== undefined) return cache;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
        const params = new URLSearchParams({ providers: 'cbl,mercado-editorial' });
        const resposta = await fetch(`${BASE_URL}/${encodeURIComponent(isbnLimpo)}?${params.toString()}`, {
            headers: { Accept: 'application/json', 'User-Agent': 'Crownly/1.0' },
            signal: controller.signal
        });

        if (resposta.status === 404 || resposta.status === 400) {
            salvarCache(isbnLimpo, null);
            return null;
        }

        if (!resposta.ok) throw new Error(`BrasilAPI respondeu com status ${resposta.status}.`);

        const dados = await resposta.json();
        const livro = mapearLivro(dados, isbnLimpo);

        if (livro) {
            const isbnRetornado = normalizarIsbn(livro.isbn_13 || livro.isbn_10 || livro.isbn);

            if (isbnRetornado && !isbnsEquivalentes(isbnRetornado, isbnLimpo)) {
                salvarCache(isbnLimpo, null);
                return null;
            }
        }

        salvarCache(isbnLimpo, livro);
        return livro;
    } catch (error) {
        if (error.name !== 'AbortError') console.error('BrasilAPI buscarPorIsbn:', error.message);
        return null;
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = { buscarPorIsbn, ehIsbnBrasileiro };