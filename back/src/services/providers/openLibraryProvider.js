const BASE_URL = 'https://openlibrary.org';
const COVERS_URL = 'https://covers.openlibrary.org';

let fila = Promise.resolve();
let ultimaRequisicao = 0;

function normalizarTexto(texto = '') {
    return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizarIsbn(valor = '') {
    return String(valor).replace(/[^0-9Xx]/g, '').toUpperCase();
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

function limparId(valor = '') {
    return String(valor).replace('/books/', '').replace('/works/', '').replace('/authors/', '').replace('/languages/', '').trim();
}

function extrairAno(valor = '') {
    const resultado = String(valor).match(/\d{4}/);
    return resultado ? Number(resultado[0]) : null;
}

function extrairDescricao(valor) {
    if (!valor) return null;
    if (typeof valor === 'string') return valor.trim() || null;
    if (typeof valor === 'object' && valor.value) return String(valor.value).trim() || null;
    return null;
}

function primeiroValor(valor) {
    if (Array.isArray(valor)) return valor[0] || null;
    return valor || null;
}

function idiomaNormalizado(valor) {
    const idiomas = Array.isArray(valor) ? valor : valor ? [valor] : [];
    const codigos = idiomas.map(item => {
        if (typeof item === 'string') return limparId(item).toLowerCase();
        if (item?.key) return limparId(item.key).toLowerCase();
        return '';
    }).filter(Boolean);

    if (codigos.includes('por') || codigos.includes('pt')) return 'pt';
    if (codigos.includes('eng') || codigos.includes('en')) return 'en';
    if (codigos.includes('spa') || codigos.includes('es')) return 'es';
    if (codigos.includes('fre') || codigos.includes('fra') || codigos.includes('fr')) return 'fr';

    return codigos[0] || null;
}

function escolherIsbns(lista = []) {
    const valores = Array.isArray(lista) ? lista : [lista];
    const normalizados = valores.map(normalizarIsbn).filter(Boolean);
    const isbn13 = normalizados.find(valor => valor.length === 13 && (valor.startsWith('978') || valor.startsWith('979'))) || null;
    const isbn10 = normalizados.find(valor => valor.length === 10) || null;

    return { isbn13, isbn10 };
}

function ehIsbnBrasileiro(isbn) {
    const valor = normalizarIsbn(isbn);

    if (valor.length === 13) return valor.startsWith('97885') || valor.startsWith('97865');
    if (valor.length === 10) return valor.startsWith('85') || valor.startsWith('65');

    return false;
}

function montarCapaPorId(coverId, tamanho = 'L') {
    if (!coverId || Number(coverId) <= 0) return null;
    return `${COVERS_URL}/b/id/${Number(coverId)}-${tamanho}.jpg?default=false`;
}

function headers() {
    const email = process.env.OPEN_LIBRARY_CONTACT_EMAIL?.trim();

    return {
        Accept: 'application/json',
        'User-Agent': email ? `Crownly/1.0 (${email})` : 'Crownly/1.0'
    };
}

function aguardar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function limitar(executor) {
    const identificado = Boolean(process.env.OPEN_LIBRARY_CONTACT_EMAIL?.trim());
    const intervalo = identificado ? 370 : 1100;

    const executar = async () => {
        const agora = Date.now();
        const espera = Math.max(0, ultimaRequisicao + intervalo - agora);

        if (espera > 0) await aguardar(espera);

        ultimaRequisicao = Date.now();
        return executor();
    };

    const proxima = fila.then(executar, executar);
    fila = proxima.catch(() => { });

    return proxima;
}

async function requisitarDireto(url, tentativa = 0) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
        const resposta = await fetch(url, {
            headers: headers(),
            redirect: 'follow',
            signal: controller.signal
        });

        if ((resposta.status === 429 || resposta.status === 503) && tentativa < 1) {
            const retryAfter = Number(resposta.headers.get('retry-after'));
            const espera = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 5000) : 1800;
            await aguardar(espera);
            return requisitarDireto(url, tentativa + 1);
        }

        if (!resposta.ok) {
            const texto = await resposta.text().catch(() => '');
            throw new Error(`Open Library respondeu com status ${resposta.status}${texto ? `: ${texto.slice(0, 180)}` : ''}.`);
        }

        return resposta.json();
    } finally {
        clearTimeout(timeout);
    }
}

async function requisitar(url) {
    return limitar(() => requisitarDireto(url));
}

function obterIsbnsEdicao(edicao = {}) {
    return escolherIsbns([
        ...(Array.isArray(edicao.isbn) ? edicao.isbn : []),
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : [])
    ]);
}

function obterCoverIdEdicao(edicao = {}) {
    if (edicao.cover_i && Number(edicao.cover_i) > 0) return Number(edicao.cover_i);

    if (Array.isArray(edicao.covers)) {
        const coverId = edicao.covers.find(id => Number(id) > 0);

        if (coverId) return Number(coverId);
    }

    return null;
}

function pontuarEdicaoPesquisa(edicao = {}) {
    const { isbn13, isbn10 } = obterIsbnsEdicao(edicao);
    const idioma = idiomaNormalizado(edicao.language || edicao.languages);
    const coverId = obterCoverIdEdicao(edicao);
    const isbn = isbn13 || isbn10;

    let pontos = 0;

    if (idioma === 'pt' && ehIsbnBrasileiro(isbn)) pontos += 9000;
    else if (ehIsbnBrasileiro(isbn)) pontos += 6500;
    else if (idioma === 'pt') pontos += 4500;

    if (coverId) pontos += 2200;
    if (isbn13) pontos += 700;
    if (isbn10) pontos += 250;
    if (edicao.number_of_pages) pontos += 180;
    if (primeiroValor(edicao.publisher)) pontos += 100;
    if (edicao.publish_date) pontos += 40;

    return pontos;
}

function escolherEdicaoPesquisa(doc = {}) {
    const edicoes = Array.isArray(doc.editions?.docs) ? doc.editions.docs.filter(edicao => edicao?.key) : [];

    if (!edicoes.length) return null;

    edicoes.sort((a, b) => pontuarEdicaoPesquisa(b) - pontuarEdicaoPesquisa(a));

    return edicoes[0] || null;
}

function mapearResultadoPesquisa(doc) {
    const edicao = escolherEdicaoPesquisa(doc);

    if (!edicao) return null;

    const editionId = limparId(edicao.key || '');

    if (!editionId) return null;

    const { isbn13, isbn10 } = obterIsbnsEdicao(edicao);
    const isbn = isbn13 || isbn10;
    const coverId = obterCoverIdEdicao(edicao);
    const capa = coverId ? montarCapaPorId(coverId) : null;
    const tituloObra = doc.title?.trim() || null;
    const tituloEdicao = edicao.title?.trim() || tituloObra;
    const tituloOriginal = tituloObra && tituloEdicao && normalizarTexto(tituloObra) !== normalizarTexto(tituloEdicao) ? tituloObra : null;
    const autor = Array.isArray(doc.author_name) ? doc.author_name.map(nome => String(nome || '').trim()).filter(Boolean).join(', ') || null : null;

    if (!tituloEdicao || !autor) return null;

    return {
        provider: 'open_library',
        provider_id: editionId,
        titulo: tituloEdicao,
        titulo_original: tituloOriginal,
        autor,
        capa_url: capa,
        total_paginas: Number(edicao.number_of_pages || doc.number_of_pages_median) || null,
        genero: Array.isArray(doc.subject) ? doc.subject.find(Boolean) || null : null,
        descricao: null,
        isbn: isbn || null,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: primeiroValor(edicao.publisher),
        ano_publicacao: extrairAno(edicao.publish_date || doc.first_publish_year),
        idioma: idiomaNormalizado(edicao.language || edicao.languages),
        google_books_id: null,
        open_library_work_id: doc.key ? limparId(doc.key) : null,
        open_library_edition_id: editionId,
        capa_fonte: capa ? 'open_library_edition_cover_id' : null,
        dados_fonte: 'open_library'
    };
}

async function buscarAutorPorId(id) {
    if (!id) return null;

    try {
        const dados = await requisitar(`${BASE_URL}/authors/${encodeURIComponent(limparId(id))}.json`);

        return dados.name?.trim() || null;
    } catch {
        return null;
    }
}

async function buscarWorkPorId(id) {
    if (!id) return null;

    try {
        return await requisitar(`${BASE_URL}/works/${encodeURIComponent(limparId(id))}.json`);
    } catch {
        return null;
    }
}

async function montarEdicao(edicao) {
    if (!edicao) return null;

    const editionId = limparId(edicao.key);
    const workId = limparId(edicao.works?.[0]?.key || '');
    const work = workId ? await buscarWorkPorId(workId) : null;
    const autoresEdicao = (edicao.authors || []).map(item => item.key).filter(Boolean);
    const autoresWork = (work?.authors || []).map(item => item.author?.key).filter(Boolean);
    const chavesAutores = autoresEdicao.length ? autoresEdicao : autoresWork;
    const autores = [];

    for (const key of chavesAutores.slice(0, 3)) {
        const nome = await buscarAutorPorId(key);

        if (nome) autores.push(nome);
    }

    const { isbn13, isbn10 } = escolherIsbns([
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : [])
    ]);

    const coverId = Array.isArray(edicao.covers) ? edicao.covers.find(id => Number(id) > 0) : null;
    const capa = coverId ? montarCapaPorId(coverId) : null;
    const tituloEdicao = edicao.title?.trim() || work?.title?.trim() || null;
    const tituloWork = work?.title?.trim() || null;
    const tituloOriginal = tituloWork && tituloEdicao && normalizarTexto(tituloWork) !== normalizarTexto(tituloEdicao) ? tituloWork : null;

    if (!editionId || !tituloEdicao) return null;

    return {
        provider: 'open_library',
        provider_id: editionId,
        titulo: tituloEdicao,
        titulo_original: tituloOriginal,
        autor: autores.length ? autores.join(', ') : null,
        capa_url: capa,
        total_paginas: Number(edicao.number_of_pages) || null,
        genero: Array.isArray(work?.subjects) ? work.subjects.find(Boolean) || null : null,
        descricao: extrairDescricao(edicao.description) || extrairDescricao(work?.description),
        isbn: isbn13 || isbn10 || null,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: primeiroValor(edicao.publishers),
        ano_publicacao: extrairAno(edicao.publish_date),
        idioma: idiomaNormalizado(edicao.languages || edicao.language),
        google_books_id: null,
        open_library_work_id: workId || null,
        open_library_edition_id: editionId,
        capa_fonte: capa ? 'open_library_edition_cover_id' : null,
        dados_fonte: 'open_library'
    };
}

async function buscarPorId(editionId) {
    if (!editionId) return null;

    try {
        const id = limparId(editionId);
        const edicao = await requisitar(`${BASE_URL}/books/${encodeURIComponent(id)}.json`);

        return montarEdicao(edicao);
    } catch (error) {
        console.error('Open Library buscarPorId:', error.message);

        return null;
    }
}

async function buscarPorIsbn(isbn) {
    const isbnLimpo = normalizarIsbn(isbn);

    if (isbnLimpo.length !== 10 && isbnLimpo.length !== 13) return null;

    try {
        const edicao = await requisitar(`${BASE_URL}/isbn/${encodeURIComponent(isbnLimpo)}.json`);
        const livro = await montarEdicao(edicao);

        if (!livro) return null;

        const isbnCorrespondente = isbnLimpo.length === 13
            ? normalizarIsbn(livro.isbn_13 || livro.isbn)
            : normalizarIsbn(livro.isbn_10 || livro.isbn);

        if (isbnCorrespondente && !isbnsEquivalentes(isbnCorrespondente, isbnLimpo)) return null;

        return livro;
    } catch (error) {
        console.error('Open Library buscarPorIsbn:', error.message);

        return null;
    }
}

const CAMPOS_PESQUISA = [
    'key',
    'title',
    'author_name',
    'first_publish_year',
    'number_of_pages_median',
    'subject',
    'editions',
    'editions.key',
    'editions.title',
    'editions.language',
    'editions.languages',
    'editions.isbn',
    'editions.isbn_10',
    'editions.isbn_13',
    'editions.cover_i',
    'editions.covers',
    'editions.publisher',
    'editions.publish_date',
    'editions.number_of_pages'
].join(',');

async function pesquisarPaginado(termo, limite = 8, pagina = 1, somentePortugues = true) {
    const consulta = String(termo || '').trim();

    if (!consulta) return { resultados: [], total: 0, pagina: 1, temMais: false };

    const quantidade = Math.min(Math.max(Number(limite) || 8, 1), 20);
    const paginaAtual = Math.max(Number(pagina) || 1, 1);
    const jaPossuiFiltroIdioma = /language\s*:/i.test(consulta);
    const consultaFinal = somentePortugues && !jaPossuiFiltroIdioma ? `${consulta} language:por` : consulta;
    const params = new URLSearchParams({
        q: consultaFinal,
        lang: 'pt',
        limit: String(quantidade),
        page: String(paginaAtual),
        fields: CAMPOS_PESQUISA
    });

    const dados = await requisitar(`${BASE_URL}/search.json?${params.toString()}`);
    const resultados = (dados.docs || []).map(mapearResultadoPesquisa).filter(Boolean);
    const total = Number(dados.numFound ?? dados.num_found) || 0;

    return {
        resultados,
        total,
        pagina: paginaAtual,
        temMais: paginaAtual * quantidade < total
    };
}

async function pesquisar(termo, limite = 8, somentePortugues = true) {
    const dados = await pesquisarPaginado(termo, limite, 1, somentePortugues);

    return dados.resultados;
}

async function buscarPorTituloAutor(titulo, autor = '', limite = 12, pagina = 1, somentePortugues = true) {
    const partes = [];

    if (titulo?.trim()) {
        const tituloSeguro = titulo.trim().replace(/"/g, '\\"');
        partes.push(`title:"${tituloSeguro}"`);
    }

    if (autor?.trim()) {
        const autorSeguro = autor.trim().replace(/"/g, '\\"');
        partes.push(`author:"${autorSeguro}"`);
    }

    if (somentePortugues) partes.push('language:por');

    const quantidade = Math.min(Math.max(Number(limite) || 12, 1), 20);
    const paginaAtual = Math.max(Number(pagina) || 1, 1);
    const params = new URLSearchParams({
        q: partes.join(' '),
        lang: 'pt',
        limit: String(quantidade),
        page: String(paginaAtual),
        fields: CAMPOS_PESQUISA
    });

    const dados = await requisitar(`${BASE_URL}/search.json?${params.toString()}`);

    return (dados.docs || []).map(mapearResultadoPesquisa).filter(Boolean);
}

function resumirEdicao(entry, workId = null) {
    const editionId = limparId(entry?.key || '');

    if (!editionId) return null;

    const { isbn13, isbn10 } = escolherIsbns([
        ...(Array.isArray(entry.isbn_13) ? entry.isbn_13 : []),
        ...(Array.isArray(entry.isbn_10) ? entry.isbn_10 : [])
    ]);

    const coverId = Array.isArray(entry.covers) ? entry.covers.find(id => Number(id) > 0) : null;
    const capa = coverId ? montarCapaPorId(coverId) : null;

    return {
        edition_id: editionId,
        work_id: limparId(workId || entry.works?.[0]?.key || ''),
        titulo: entry.title?.trim() || null,
        idioma: idiomaNormalizado(entry.languages || entry.language),
        isbn_10: isbn10,
        isbn_13: isbn13,
        brasileira: ehIsbnBrasileiro(isbn13 || isbn10),
        capa_url: capa,
        total_paginas: Number(entry.number_of_pages) || null,
        editora: primeiroValor(entry.publishers),
        ano_publicacao: extrairAno(entry.publish_date)
    };
}

function pontuarResumoEdicao(edicao) {
    let pontos = 0;

    if (edicao.brasileira && edicao.idioma === 'pt') pontos += 7000;
    else if (edicao.brasileira) pontos += 5000;
    else if (edicao.idioma === 'pt') pontos += 3500;

    if (edicao.capa_url) pontos += 1500;
    if (edicao.isbn_13) pontos += 600;
    if (edicao.total_paginas) pontos += 100;
    if (edicao.editora) pontos += 50;

    return pontos;
}

async function listarEdicoesDoWork(workId, maximo = 300) {
    const id = limparId(workId);

    if (!id) return [];

    const todas = [];
    const limite = 100;
    let offset = 0;
    let total = Infinity;

    try {
        while (offset < total && todas.length < maximo) {
            const quantidade = Math.min(limite, maximo - todas.length);
            const params = new URLSearchParams({ limit: String(quantidade), offset: String(offset) });
            const dados = await requisitar(`${BASE_URL}/works/${encodeURIComponent(id)}/editions.json?${params.toString()}`);
            const entries = Array.isArray(dados.entries) ? dados.entries : [];

            total = Number(dados.size) || entries.length;
            todas.push(...entries.map(entry => resumirEdicao(entry, id)).filter(Boolean));

            if (!entries.length || entries.length < quantidade) break;

            offset += entries.length;
        }

        return todas.sort((a, b) => pontuarResumoEdicao(b) - pontuarResumoEdicao(a)).slice(0, maximo);
    } catch (error) {
        console.error('Open Library listarEdicoesDoWork:', error.message);

        return [];
    }
}

module.exports = { buscarPorId, buscarPorIsbn, pesquisar, pesquisarPaginado, buscarPorTituloAutor, listarEdicoesDoWork };