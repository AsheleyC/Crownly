const BASE_URL = 'https://www.googleapis.com/books/v1/volumes';
const CACHE_TEMPO = 30 * 60 * 1000;
const CACHE_LIMITE = 200;
const INTERVALO_REQUISICOES = 350;
const TAMANHO_LOTE = 40;
const TEMPO_MAXIMO_REQUISICAO = 15000;
const cache = new Map();
const pendentes = new Map();
let fila = Promise.resolve();
let ultimaRequisicao = 0;

function normalizarTexto(valor = '') {
    return String(valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
}

function isbn10Para13(isbn) {
    const valor = normalizarIsbn(isbn);
    if (!/^\d{9}[\dX]$/.test(valor)) return null;
    const base = `978${valor.slice(0, 9)}`;
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
    return `${base}${(10 - soma % 10) % 10}`;
}

function isbnsEquivalentes(a, b) {
    const isbnA = normalizarIsbn(a);
    const isbnB = normalizarIsbn(b);
    if (!isbnA || !isbnB) return false;
    if (isbnA === isbnB) return true;
    return (isbnA.length === 10 ? isbn10Para13(isbnA) : isbnA) === (isbnB.length === 10 ? isbn10Para13(isbnB) : isbnB);
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);
    const isbn13 = valor.length === 10 ? isbn10Para13(valor) : valor;
    return Boolean(isbn13 && (isbn13.startsWith('97865') || isbn13.startsWith('97885')));
}

function extrairAno(valor = '') {
    const ano = String(valor).match(/\d{4}/);
    return ano ? Number(ano[0]) : null;
}

function limparHtml(valor = '') {
    if (!valor) return null;
    return String(valor).replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/\n{3,}/g, '\n\n').trim() || null;
}

function normalizarCapa(url) {
    if (typeof url !== 'string') return null;
    const limpa = url.trim().replace(/^http:\/\//i, 'https://');
    return limpa.startsWith('https://') ? limpa : null;
}

function obterCapa(imagens = {}) {
    return normalizarCapa(imagens.medium || imagens.small || imagens.large || imagens.extraLarge || imagens.thumbnail || imagens.smallThumbnail);
}

function obterIsbns(lista = []) {
    let isbn10 = null;
    let isbn13 = null;
    for (const item of Array.isArray(lista) ? lista : []) {
        const valor = normalizarIsbn(item?.identifier);
        if (item?.type === 'ISBN_10' && /^\d{9}[\dX]$/.test(valor)) isbn10 = valor;
        if (item?.type === 'ISBN_13' && /^\d{13}$/.test(valor)) isbn13 = valor;
    }
    return { isbn10, isbn13 };
}

function mapearLivro(item) {
    const info = item?.volumeInfo;
    if (!item?.id || !info?.title) return null;
    const autores = Array.isArray(info.authors) ? info.authors.map(nome => String(nome || '').trim()).filter(Boolean) : [];
    if (!autores.length) return null;
    const { isbn10, isbn13 } = obterIsbns(info.industryIdentifiers);
    const capa = obterCapa(info.imageLinks);
    return {
        provider: 'google_books',
        provider_id: item.id,
        titulo: String(info.title).trim(),
        titulo_original: null,
        autor: autores.join(', '),
        capa_url: capa,
        total_paginas: Number(info.pageCount) || null,
        genero: info.mainCategory || (Array.isArray(info.categories) ? info.categories[0] || null : null),
        descricao: limparHtml(info.description),
        isbn: isbn13 || isbn10 || null,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: typeof info.publisher === 'string' ? info.publisher.trim() || null : null,
        ano_publicacao: extrairAno(info.publishedDate),
        idioma: info.language || null,
        google_books_id: item.id,
        open_library_work_id: null,
        open_library_edition_id: null,
        capa_fonte: capa ? 'google_books' : null,
        dados_fonte: 'google_books',
        avaliacoes_total: Number(info.ratingsCount) || 0,
        avaliacao_media: Number(info.averageRating) || null
    };
}

function termos(valor = '') {
    const ignorar = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'um', 'uma', 'para', 'por', 'the', 'of', 'and']);
    return normalizarTexto(valor).split(' ').filter(palavra => palavra.length > 1 && !ignorar.has(palavra));
}

function relevanciaTexto(consulta, livro) {
    const texto = normalizarTexto(`${livro.titulo} ${livro.autor}`);
    const palavras = termos(consulta);
    if (!palavras.length) return 0;
    const presentes = palavras.filter(palavra => texto.split(' ').some(item => item === palavra || (palavra.length >= 5 && item.startsWith(palavra))));
    return presentes.length / palavras.length;
}

function consultaEstruturada(consulta) {
    return /(?:subject|language|intitle|inauthor|isbn)\s*:/i.test(consulta);
}

function pontuarLivro(livro, consulta, posicao) {
    let pontos = 0;
    const idioma = String(livro.idioma || '').toLowerCase();
    if (idioma === 'pt' || idioma === 'por' || idioma === 'pt-br') pontos += 1400;
    if (ehIsbnBrasileiro(livro.isbn_13 || livro.isbn_10 || livro.isbn)) pontos += 1600;
    if (livro.capa_url) pontos += 1200;
    if (livro.isbn_13) pontos += 400;
    if (livro.editora) pontos += 250;
    if (livro.total_paginas) pontos += 100;
    pontos += Math.max(0, 40 - posicao) * 18;
    pontos += Math.min(900, Math.log1p(livro.avaliacoes_total || 0) * 180);
    if (!consultaEstruturada(consulta)) {
        const texto = normalizarTexto(consulta);
        if (normalizarTexto(livro.titulo) === texto) pontos += 5000;
        pontos += relevanciaTexto(consulta, livro) * 3500;
    }
    return pontos;
}

function chaveEdicao(livro) {
    const isbn = normalizarIsbn(livro.isbn_13 || livro.isbn_10 || livro.isbn);
    const isbn13 = isbn.length === 10 ? isbn10Para13(isbn) : isbn;
    return isbn13 ? `isbn:${isbn13}` : `google:${livro.google_books_id}`;
}

function prepararResultados(items, consulta, quantidade, somenteBrasil) {
    const mapa = new Map();
    const livre = !consultaEstruturada(consulta);
    (items || []).forEach((item, posicao) => {
        const livro = mapearLivro(item);
        if (!livro?.capa_url || !livro.isbn) return;
        if (somenteBrasil && !ehIsbnBrasileiro(livro.isbn)) return;
        if (livre && relevanciaTexto(consulta, livro) < (termos(consulta).length > 1 ? 0.6 : 1)) return;
        const chave = chaveEdicao(livro);
        const pontos = pontuarLivro(livro, consulta, posicao);
        const anterior = mapa.get(chave);
        if (!anterior || pontos > anterior.pontos) mapa.set(chave, { livro, pontos });
    });
    return Array.from(mapa.values()).sort((a, b) => b.pontos - a.pontos).slice(0, quantidade).map(item => item.livro);
}

function buscarCache(chave) {
    const item = cache.get(chave);
    if (!item) return undefined;
    if (Date.now() - item.criadoEm >= CACHE_TEMPO) {
        cache.delete(chave);
        return undefined;
    }
    cache.delete(chave);
    cache.set(chave, item);
    return item.valor;
}

function salvarCache(chave, valor) {
    cache.delete(chave);
    cache.set(chave, { criadoEm: Date.now(), valor });
    while (cache.size > CACHE_LIMITE) cache.delete(cache.keys().next().value);
}

async function comCache(chave, executar) {
    const encontrado = buscarCache(chave);
    if (encontrado !== undefined) return encontrado;
    if (pendentes.has(chave)) return pendentes.get(chave);
    const promessa = Promise.resolve().then(executar).then(valor => {
        salvarCache(chave, valor);
        return valor;
    }).finally(() => pendentes.delete(chave));
    pendentes.set(chave, promessa);
    return promessa;
}

function aguardar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function limitar(executar) {
    const proxima = fila.catch(() => null).then(async () => {
        const espera = Math.max(0, ultimaRequisicao + INTERVALO_REQUISICOES - Date.now());
        if (espera) await aguardar(espera);
        ultimaRequisicao = Date.now();
        return executar();
    });
    fila = proxima.catch(() => null);
    return proxima;
}

function adicionarChave(parametros) {
    const chave = process.env.GOOGLE_BOOKS_API_KEY?.trim();
    if (chave && chave !== 'SUA_CHAVE_GOOGLE_BOOKS') parametros.set('key', chave);
    return parametros;
}

async function requisitarDireto(url, tentativa = 0) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TEMPO_MAXIMO_REQUISICAO);
    try {
        const resposta = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
        if ((resposta.status === 429 || resposta.status === 503) && tentativa < 1) {
            const segundos = Number(resposta.headers?.get?.('retry-after'));
            const espera = Number.isFinite(segundos) && segundos > 0 ? Math.min(segundos * 1000, 4000) : 1500;
            await aguardar(espera);
            return requisitarDireto(url, tentativa + 1);
        }
        if (!resposta.ok) throw new Error(`Google Books respondeu com status ${resposta.status}.`);
        return await resposta.json();
    } catch (error) {
        if (error?.name === 'AbortError') {
            const falha = new Error('Google Books demorou mais de 15 segundos para responder. Verifique a conexão e tente novamente.');
            falha.code = 'GOOGLE_BOOKS_TIMEOUT';
            throw falha;
        }
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

function requisitar(url) {
    return limitar(() => requisitarDireto(url));
}

async function pesquisarPaginado(termo, limite = 8, pagina = 1, somenteBrasil = false) {
    const consulta = String(termo || '').trim();
    const quantidade = Math.min(Math.max(Math.floor(Number(limite)) || 8, 1), 12);
    const paginaAtual = Math.max(Math.floor(Number(pagina)) || 1, 1);
    if (!consulta) return { resultados: [], total: 0, pagina: paginaAtual, temMais: false };
    const chave = `pesquisa-multidioma-v13:${normalizarTexto(consulta)}:${quantidade}:${paginaAtual}:${somenteBrasil}`;
    return comCache(chave, async () => {
        const candidatos = [];
        const usados = new Set();
        const alvo = paginaAtual * quantidade;
        let total = 0;
        let proximoOffset = 0;
        let fimDosResultados = false;
        const maximoLotes = Math.min(4, paginaAtual + 1);
        for (let lote = 0; lote < maximoLotes; lote++) {
            const inicio = proximoOffset;
            const chaveLote = `lote-multidioma-v13:${normalizarTexto(consulta)}:${inicio}`;
            let dados;
            try {
                dados = await comCache(chaveLote, async () => {
                    const parametros = adicionarChave(new URLSearchParams({
                        q: consulta,
                        startIndex: String(inicio),
                        maxResults: String(TAMANHO_LOTE),
                        printType: 'books',
                        projection: 'full',
                        orderBy: 'relevance'
                    }));
                    return requisitar(`${BASE_URL}?${parametros.toString()}`);
                });
            } catch (error) {
                if (!candidatos.length) throw error;
                console.warn('Google Books: busca complementar interrompida:', error.message);
                break;
            }
            total = Number(dados.totalItems) || 0;
            const itens = Array.isArray(dados.items) ? dados.items : [];
            const livros = prepararResultados(itens, consulta, TAMANHO_LOTE, somenteBrasil);
            for (const livro of livros) {
                const identificador = chaveEdicao(livro);
                if (usados.has(identificador)) continue;
                usados.add(identificador);
                candidatos.push(livro);
            }
            proximoOffset += TAMANHO_LOTE;
            if (!itens.length || proximoOffset >= total) fimDosResultados = true;
            if (candidatos.length >= alvo || fimDosResultados) break;
        }
        const inicioPagina = (paginaAtual - 1) * quantidade;
        return {
            resultados: candidatos.slice(inicioPagina, inicioPagina + quantidade),
            total,
            pagina: paginaAtual,
            temMais: candidatos.length > inicioPagina + quantidade || (!fimDosResultados && proximoOffset < total)
        };
    });
}

async function buscarPorId(id) {
    if (!id) return null;
    try {
        return await comCache(`id:${id}`, async () => {
            const parametros = adicionarChave(new URLSearchParams());
            const query = parametros.toString();
            const url = `${BASE_URL}/${encodeURIComponent(id)}${query ? `?${query}` : ''}`;
            return mapearLivro(await requisitar(url));
        });
    } catch (error) {
        console.error('Google Books buscarPorId:', error.message);
        return null;
    }
}

async function buscarPorIsbn(isbn) {
    const valor = normalizarIsbn(isbn);
    if (!/^\d{13}$/.test(valor) && !/^\d{9}[\dX]$/.test(valor)) return null;
    try {
        return await comCache(`isbn:${valor}`, async () => {
            const parametros = adicionarChave(new URLSearchParams({ q: `isbn:${valor}`, maxResults: '10', printType: 'books', projection: 'full' }));
            const dados = await requisitar(`${BASE_URL}?${parametros.toString()}`);
            return (dados.items || []).map(mapearLivro).filter(Boolean).find(livro => [livro.isbn_13, livro.isbn_10, livro.isbn].some(item => isbnsEquivalentes(item, valor))) || null;
        });
    } catch (error) {
        console.error('Google Books buscarPorIsbn:', error.message);
        return null;
    }
}

async function buscarPorTituloAutor(titulo, autor = '') {
    const tituloSeguro = String(titulo || '').trim().replace(/"/g, '');
    const autorSeguro = String(autor || '').trim().replace(/"/g, '');
    if (!tituloSeguro) return null;
    try {
        const consulta = autorSeguro ? `intitle:"${tituloSeguro}" inauthor:"${autorSeguro}"` : `intitle:"${tituloSeguro}"`;
        const dados = await pesquisarPaginado(consulta, 12, 1);
        const lista = dados.resultados.filter(livro => {
            const tituloConfere = relevanciaTexto(tituloSeguro, { titulo: livro.titulo, autor: '' }) >= 0.7;
            const autorConfere = !autorSeguro || relevanciaTexto(autorSeguro, { titulo: '', autor: livro.autor }) >= 0.6;
            return tituloConfere && autorConfere;
        });
        return lista[0] || null;
    } catch (error) {
        console.error('Google Books buscarPorTituloAutor:', error.message);
        return null;
    }
}

module.exports = { pesquisarPaginado, buscarPorId, buscarPorIsbn, buscarPorTituloAutor, ehIsbnBrasileiro };