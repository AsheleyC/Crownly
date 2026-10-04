const BASE_URL = 'https://www.googleapis.com/books/v1/volumes';

const CACHE_TEMPO = 30 * 60 * 1000;
const cache = new Map();

let fila = Promise.resolve();
let ultimaRequisicao = 0;

function normalizarTexto(texto = '') {
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function extrairAno(valor = '') {
    const resultado = String(valor).match(/\d{4}/);
    return resultado ? Number(resultado[0]) : null;
}

function limparHtml(valor = '') {
    if (!valor) return null;

    const texto = String(valor)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    return texto || null;
}

function normalizarCapa(url) {
    if (!url || typeof url !== 'string') return null;

    const limpa = url.trim().replace(/^http:\/\//i, 'https://');

    if (!limpa.startsWith('https://')) return null;

    return limpa;
}

function obterCapa(imageLinks = {}) {
    return normalizarCapa(
        imageLinks.extraLarge ||
        imageLinks.large ||
        imageLinks.medium ||
        imageLinks.small ||
        imageLinks.thumbnail ||
        imageLinks.smallThumbnail
    );
}

function obterIsbns(identificadores = []) {
    const lista = Array.isArray(identificadores) ? identificadores : [];

    let isbn10 = null;
    let isbn13 = null;

    for (const item of lista) {
        const valor = normalizarIsbn(item?.identifier);

        if (item?.type === 'ISBN_13' && valor.length === 13) isbn13 = valor;
        if (item?.type === 'ISBN_10' && valor.length === 10) isbn10 = valor;
    }

    return {
        isbn10,
        isbn13
    };
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) return valor.startsWith('97865') || valor.startsWith('97885');
    if (valor.length === 10) return valor.startsWith('65') || valor.startsWith('85');

    return false;
}

function livroBrasileiro(livro) {
    return ehIsbnBrasileiro(livro?.isbn_13 || livro?.isbn_10 || livro?.isbn);
}

function mapearLivro(item) {
    if (!item?.id || !item?.volumeInfo?.title) return null;

    const info = item.volumeInfo;
    const autores = Array.isArray(info.authors) ? info.authors.map(autor => String(autor || '').trim()).filter(Boolean) : [];
    const { isbn10, isbn13 } = obterIsbns(info.industryIdentifiers);
    const capa = obterCapa(info.imageLinks);

    if (!autores.length) return null;

    return {
        provider: 'google_books',
        provider_id: item.id,
        titulo: String(info.title).trim(),
        titulo_original: null,
        autor: autores.join(', '),
        capa_url: capa,
        total_paginas: Number(info.pageCount) || null,
        genero: Array.isArray(info.categories) ? info.categories[0] || null : null,
        descricao: limparHtml(info.description),
        isbn: isbn13 || isbn10,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: typeof info.publisher === 'string' ? info.publisher.trim() || null : null,
        ano_publicacao: extrairAno(info.publishedDate),
        idioma: info.language || null,
        google_books_id: item.id,
        open_library_work_id: null,
        open_library_edition_id: null,
        capa_fonte: capa ? 'google_books' : null,
        dados_fonte: 'google_books'
    };
}

function tokens(texto = '') {
    const ignorar = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'um', 'uma', 'para', 'por']);

    return normalizarTexto(texto).split(' ').filter(token => token.length > 1 && !ignorar.has(token));
}

function similaridade(a = '', b = '') {
    const textoA = normalizarTexto(a);
    const textoB = normalizarTexto(b);

    if (!textoA || !textoB) return 0;
    if (textoA === textoB) return 1;
    if (textoB.startsWith(textoA)) return 0.98;
    if (textoB.includes(textoA)) return 0.92;
    if (textoA.includes(textoB)) return 0.82;

    const tokensA = new Set(tokens(textoA));
    const tokensB = new Set(tokens(textoB));

    if (!tokensA.size || !tokensB.size) return 0;

    let comuns = 0;

    for (const token of tokensA) {
        if (tokensB.has(token)) comuns++;
    }

    return comuns / tokensA.size;
}

function pontuarLivro(livro, termo = '') {
    let pontos = 0;

    const termoNormalizado = normalizarTexto(termo);
    const tituloNormalizado = normalizarTexto(livro.titulo);

    const relevancia = Math.max(
        similaridade(termo, livro.titulo),
        similaridade(termo, livro.autor)
    );

    pontos += relevancia * 5000;

    if (tituloNormalizado === termoNormalizado) pontos += 4000;
    if (livroBrasileiro(livro)) pontos += 3500;
    if (String(livro.idioma || '').toLowerCase().startsWith('pt')) pontos += 800;
    if (livro.capa_url) pontos += 700;
    if (livro.isbn_13) pontos += 350;
    if (livro.editora) pontos += 250;

    const paginas = Number(livro.total_paginas) || 0;

    if (paginas >= 100) pontos += 300;
    if (paginas > 0 && paginas < 60) pontos -= 900;

    return pontos;
}

function buscarCache(chave) {
    const item = cache.get(chave);

    if (!item) return null;

    if (Date.now() - item.criadoEm > CACHE_TEMPO) {
        cache.delete(chave);
        return null;
    }

    return item.valor;
}

function salvarCache(chave, valor) {
    cache.set(chave, {
        criadoEm: Date.now(),
        valor
    });
}

function aguardar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function limitar(executor) {
    const executar = async () => {
        const agora = Date.now();
        const espera = Math.max(0, ultimaRequisicao + 350 - agora);

        if (espera > 0) await aguardar(espera);

        ultimaRequisicao = Date.now();

        return executor();
    };

    const proxima = fila.then(executar, executar);

    fila = proxima.catch(() => { });

    return proxima;
}

function adicionarChave(params) {
    const chave = process.env.GOOGLE_BOOKS_API_KEY?.trim();

    if (chave) params.set('key', chave);

    return params;
}

async function requisitarDireto(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    try {
        const resposta = await fetch(url, {
            headers: {
                Accept: 'application/json'
            },
            signal: controller.signal
        });

        if (!resposta.ok) {
            const texto = await resposta.text().catch(() => '');

            throw new Error(`Google Books respondeu com status ${resposta.status}${texto ? `: ${texto.slice(0, 150)}` : ''}.`);
        }

        return resposta.json();
    } finally {
        clearTimeout(timeout);
    }
}

async function requisitar(url) {
    return limitar(() => requisitarDireto(url));
}

async function pesquisarPaginado(termo, limite = 8, pagina = 1, somenteBrasil = true) {
    const consulta = String(termo || '').trim();

    if (!consulta) {
        return {
            resultados: [],
            total: 0,
            pagina: 1,
            temMais: false
        };
    }

    const quantidade = Math.min(Math.max(Number(limite) || 8, 1), 12);
    const tamanhoBusca = 40;
    const paginaAtual = Math.max(Number(pagina) || 1, 1);
    const startIndex = (paginaAtual - 1) * tamanhoBusca;
    const chaveCache = `${normalizarTexto(consulta)}:${paginaAtual}:${somenteBrasil}:br-v3`;

    const existente = buscarCache(chaveCache);

    if (existente) return existente;

    const params = adicionarChave(new URLSearchParams({
        q: consulta,
        startIndex: String(startIndex),
        maxResults: String(tamanhoBusca),
        printType: 'books',
        projection: 'full',
        orderBy: 'relevance',
        langRestrict: 'pt'
    }));

    const dados = await requisitar(`${BASE_URL}?${params.toString()}`);

    let resultados = (dados.items || [])
        .map(mapearLivro)
        .filter(Boolean);

    if (somenteBrasil) {
        resultados = resultados.filter(livroBrasileiro);
    }

    resultados = resultados
        .filter(livro => livro.capa_url)
        .sort((a, b) => pontuarLivro(b, consulta) - pontuarLivro(a, consulta))
        .slice(0, quantidade);

    const total = Number(dados.totalItems) || 0;

    const resposta = {
        resultados,
        total,
        pagina: paginaAtual,
        temMais: startIndex + tamanhoBusca < total
    };

    salvarCache(chaveCache, resposta);

    return resposta;
}

async function buscarPorId(id) {
    if (!id) return null;

    const params = adicionarChave(new URLSearchParams());
    const query = params.toString();

    try {
        const dados = await requisitar(`${BASE_URL}/${encodeURIComponent(id)}${query ? `?${query}` : ''}`);

        return mapearLivro(dados);
    } catch (error) {
        console.error('Google Books buscarPorId:', error.message);

        return null;
    }
}

async function buscarPorIsbn(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length !== 10 && valor.length !== 13) return null;

    const params = adicionarChave(new URLSearchParams({
        q: `isbn:${valor}`,
        maxResults: '10',
        printType: 'books',
        projection: 'full'
    }));

    try {
        const dados = await requisitar(`${BASE_URL}?${params.toString()}`);

        const resultados = (dados.items || [])
            .map(mapearLivro)
            .filter(Boolean);

        return resultados.find(livro => {
            return normalizarIsbn(livro.isbn_13) === valor || normalizarIsbn(livro.isbn_10) === valor;
        }) || resultados[0] || null;
    } catch (error) {
        console.error('Google Books buscarPorIsbn:', error.message);

        return null;
    }
}

async function buscarPorTituloAutor(titulo, autor = '') {
    if (!titulo?.trim()) return null;

    const tituloSeguro = titulo.trim().replace(/"/g, '');
    const autorSeguro = String(autor || '').trim().replace(/"/g, '');

    const consulta = autorSeguro
        ? `intitle:"${tituloSeguro}" inauthor:"${autorSeguro}"`
        : `intitle:"${tituloSeguro}"`;

    const params = adicionarChave(new URLSearchParams({
        q: consulta,
        maxResults: '40',
        printType: 'books',
        projection: 'full',
        orderBy: 'relevance',
        langRestrict: 'pt'
    }));

    try {
        const dados = await requisitar(`${BASE_URL}?${params.toString()}`);

        const resultados = (dados.items || [])
            .map(mapearLivro)
            .filter(Boolean)
            .filter(livroBrasileiro)
            .filter(livro => livro.capa_url)
            .sort((a, b) => pontuarLivro(b, titulo) - pontuarLivro(a, titulo));

        return resultados[0] || null;
    } catch (error) {
        console.error('Google Books buscarPorTituloAutor:', error.message);

        return null;
    }
}

module.exports = { pesquisarPaginado, buscarPorId, buscarPorIsbn, buscarPorTituloAutor, ehIsbnBrasileiro };