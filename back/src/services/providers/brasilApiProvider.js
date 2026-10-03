const BASE_URL = 'https://brasilapi.com.br/api/isbn/v1';

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function ehIsbnValido(isbn) {
    return isbn.length === 10 || isbn.length === 13;
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) {
        return valor.startsWith('97885') || valor.startsWith('97865');
    }

    if (valor.length === 10) {
        return valor.startsWith('85') || valor.startsWith('65');
    }

    return false;
}

function normalizarCapa(url) {
    if (!url || typeof url !== 'string') {
        return null;
    }

    const limpa = url.trim();

    if (!limpa.startsWith('http://') && !limpa.startsWith('https://')) {
        return null;
    }

    return limpa;
}

function normalizarAutores(autores) {
    if (!Array.isArray(autores)) {
        return null;
    }

    const nomes = autores
        .map(autor => String(autor || '').trim())
        .filter(Boolean);

    return nomes.length ? nomes.join(', ') : null;
}

function primeiroAssunto(assuntos) {
    if (!Array.isArray(assuntos)) {
        return null;
    }

    return assuntos.find(Boolean) || null;
}

function mapearLivro(dados, isbnPesquisado) {
    if (!dados?.title) {
        return null;
    }

    const isbnResposta = normalizarIsbn(dados.isbn || isbnPesquisado);
    const isbn13 = isbnResposta.length === 13 ? isbnResposta : null;
    const isbn10 = isbnResposta.length === 10 ? isbnResposta : null;
    const capa = normalizarCapa(dados.cover_url);

    return {
        provider: 'brasil_api',
        provider_id: isbnResposta,
        titulo: String(dados.title).trim(),
        titulo_original: null,
        autor: normalizarAutores(dados.authors),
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

    if (!ehIsbnValido(isbnLimpo) || !ehIsbnBrasileiro(isbnLimpo)) {
        return null;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
        const params = new URLSearchParams({
            providers: 'cbl,mercado-editorial'
        });

        const resposta = await fetch(`${BASE_URL}/${encodeURIComponent(isbnLimpo)}?${params.toString()}`, {
            headers: {
                Accept: 'application/json',
                'User-Agent': 'Crownly/1.0'
            },
            signal: controller.signal
        });

        if (resposta.status === 404 || resposta.status === 400) {
            return null;
        }

        if (!resposta.ok) {
            throw new Error(`BrasilAPI respondeu com status ${resposta.status}.`);
        }

        const dados = await resposta.json();

        return mapearLivro(dados, isbnLimpo);
    } catch (error) {
        if (error.name !== 'AbortError') {
            console.error('BrasilAPI buscarPorIsbn:', error.message);
        }

        return null;
    } finally {
        clearTimeout(timeout);
    }
}

module.exports = { buscarPorIsbn, ehIsbnBrasileiro };