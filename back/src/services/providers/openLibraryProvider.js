const BASE_URL = 'https://openlibrary.org';
const COVERS_URL = 'https://covers.openlibrary.org';

let fila = Promise.resolve();
let ultimaRequisicao = 0;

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

function limparId(valor = '') {
    return String(valor)
        .replace('/books/', '')
        .replace('/works/', '')
        .replace('/authors/', '')
        .replace('/languages/', '')
        .trim();
}

function extrairAno(valor = '') {
    const resultado = String(valor).match(/\d{4}/);

    return resultado ? Number(resultado[0]) : null;
}

function extrairDescricao(valor) {
    if (!valor) {
        return null;
    }

    if (typeof valor === 'string') {
        return valor.trim() || null;
    }

    if (typeof valor === 'object' && valor.value) {
        return String(valor.value).trim() || null;
    }

    return null;
}

function primeiroValor(valor) {
    if (Array.isArray(valor)) {
        return valor[0] || null;
    }

    return valor || null;
}

function idiomaNormalizado(valor) {
    const idiomas = Array.isArray(valor) ? valor : valor ? [valor] : [];

    const codigos = idiomas
        .map(item => {
            if (typeof item === 'string') {
                return limparId(item).toLowerCase();
            }

            if (item?.key) {
                return limparId(item.key).toLowerCase();
            }

            return '';
        })
        .filter(Boolean);

    if (codigos.includes('por') || codigos.includes('pt')) return 'pt';
    if (codigos.includes('eng') || codigos.includes('en')) return 'en';
    if (codigos.includes('spa') || codigos.includes('es')) return 'es';
    if (codigos.includes('fre') || codigos.includes('fra') || codigos.includes('fr')) return 'fr';

    return codigos[0] || null;
}

function escolherIsbns(lista = []) {
    const valores = Array.isArray(lista) ? lista : [lista];

    const normalizados = valores
        .map(normalizarIsbn)
        .filter(Boolean);

    const isbn13 = normalizados.find(valor => {
        return valor.length === 13 && (valor.startsWith('978') || valor.startsWith('979'));
    }) || null;

    const isbn10 = normalizados.find(valor => valor.length === 10) || null;

    return {
        isbn13,
        isbn10
    };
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

function montarCapaPorId(coverId, tamanho = 'M') {
    if (!coverId || Number(coverId) <= 0) {
        return null;
    }

    return `${COVERS_URL}/b/id/${coverId}-${tamanho}.jpg?default=false`;
}

function montarCapaPorIsbn(isbn, tamanho = 'M') {
    const valor = normalizarIsbn(isbn);

    if (valor.length !== 10 && valor.length !== 13) {
        return null;
    }

    return `${COVERS_URL}/b/isbn/${valor}-${tamanho}.jpg?default=false`;
}

function montarCapaPorOlid(olid, tamanho = 'M') {
    const id = limparId(olid);

    if (!id || !id.startsWith('OL')) {
        return null;
    }

    return `${COVERS_URL}/b/olid/${id}-${tamanho}.jpg?default=false`;
}

function headers() {
    const email = process.env.OPEN_LIBRARY_CONTACT_EMAIL?.trim();

    return {
        Accept: 'application/json',
        'User-Agent': email ? `Crownly/1.0 (${email})` : 'Crownly/1.0'
    };
}

function aguardar(ms) {
    return new Promise(resolve => {
        setTimeout(resolve, ms);
    });
}

function limitar(executor) {
    const identificado = Boolean(process.env.OPEN_LIBRARY_CONTACT_EMAIL?.trim());
    const intervalo = identificado ? 370 : 1100;

    const executar = async () => {
        const agora = Date.now();
        const espera = Math.max(0, ultimaRequisicao + intervalo - agora);

        if (espera > 0) {
            await aguardar(espera);
        }

        ultimaRequisicao = Date.now();

        return executor();
    };

    const proxima = fila.then(executar, executar);

    fila = proxima.catch(() => { });

    return proxima;
}

async function requisitar(url) {
    return limitar(async () => {
        const resposta = await fetch(url, {
            headers: headers(),
            redirect: 'follow'
        });

        if (!resposta.ok) {
            const texto = await resposta.text().catch(() => '');

            throw new Error(`Open Library respondeu com status ${resposta.status}${texto ? `: ${texto}` : ''}.`);
        }

        return resposta.json();
    });
}

function obterIsbnsPesquisa(edicao = {}, doc = {}) {
    return escolherIsbns([
        ...(Array.isArray(edicao.isbn) ? edicao.isbn : []),
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : []),
        ...(Array.isArray(doc.isbn) ? doc.isbn : [])
    ]);
}

function obterIsbnsBrasileiros(edicao = {}, doc = {}) {
    const todos = [
        ...(Array.isArray(edicao.isbn) ? edicao.isbn : []),
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : []),
        ...(Array.isArray(doc.isbn) ? doc.isbn : [])
    ]
        .map(normalizarIsbn)
        .filter(Boolean)
        .filter(ehIsbnBrasileiro);

    return Array.from(new Set(todos));
}

function obterCoverIdEdicao(edicao = {}) {
    if (edicao.cover_i && Number(edicao.cover_i) > 0) {
        return Number(edicao.cover_i);
    }

    if (Array.isArray(edicao.covers)) {
        const coverId = edicao.covers.find(id => Number(id) > 0);

        if (coverId) {
            return Number(coverId);
        }
    }

    return null;
}

function pontuarEdicaoPesquisa(edicao = {}) {
    const { isbn13, isbn10 } = escolherIsbns([
        ...(Array.isArray(edicao.isbn) ? edicao.isbn : []),
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : [])
    ]);

    const idioma = idiomaNormalizado(edicao.language || edicao.languages);
    const coverId = obterCoverIdEdicao(edicao);

    let pontos = 0;

    if (idioma === 'pt' && ehIsbnBrasileiro(isbn13 || isbn10)) {
        pontos += 7000;
    } else if (ehIsbnBrasileiro(isbn13 || isbn10)) {
        pontos += 5000;
    } else if (idioma === 'pt') {
        pontos += 3000;
    }

    if (coverId) pontos += 1000;
    if (isbn13) pontos += 400;
    if (isbn10) pontos += 150;
    if (edicao.number_of_pages) pontos += 100;

    return pontos;
}

function escolherEdicaoPesquisa(doc = {}) {
    const edicoes = Array.isArray(doc.editions?.docs)
        ? [...doc.editions.docs]
        : [];

    if (!edicoes.length) {
        return {};
    }

    edicoes.sort((a, b) => {
        return pontuarEdicaoPesquisa(b) - pontuarEdicaoPesquisa(a);
    });

    return edicoes[0] || {};
}

function montarCapasPesquisa(edicao, doc, editionId) {
    const fontes = [];

    const brasileiros = obterIsbnsBrasileiros(
        edicao,
        doc
    );

    const isbnEdicao = escolherIsbns([
        ...(Array.isArray(edicao.isbn) ? edicao.isbn : []),
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : [])
    ]);

    const isbnSelecionado =
        isbnEdicao.isbn13 ||
        isbnEdicao.isbn10;

    const edicaoBrasileira = ehIsbnBrasileiro(
        isbnSelecionado
    );

    const idiomaEdicao = idiomaNormalizado(
        edicao.language ||
        edicao.languages
    );

    const coverIdEdicao = obterCoverIdEdicao(
        edicao
    );

    if (
        edicaoBrasileira &&
        coverIdEdicao
    ) {
        fontes.push(
            montarCapaPorId(coverIdEdicao)
        );
    }

    for (const isbn of brasileiros) {
        fontes.push(
            montarCapaPorIsbn(isbn)
        );
    }

    if (
        idiomaEdicao === 'pt' &&
        coverIdEdicao
    ) {
        fontes.push(
            montarCapaPorId(coverIdEdicao)
        );
    }

    if (
        idiomaEdicao === 'pt' &&
        editionId
    ) {
        fontes.push(
            montarCapaPorOlid(editionId)
        );
    }

    return Array.from(
        new Set(
            fontes.filter(Boolean)
        )
    );
}

function mapearResultadoPesquisa(doc) {
    const edicao = escolherEdicaoPesquisa(
        doc
    );

    const editionId = limparId(
        edicao.key ||
        doc.cover_edition_key ||
        doc.edition_key?.[0] ||
        ''
    );

    if (!editionId) {
        return null;
    }

    const { isbn13, isbn10 } = obterIsbnsPesquisa(
        edicao,
        doc
    );

    const isbnBrasileiros = obterIsbnsBrasileiros(
        edicao,
        doc
    );

    const capas = montarCapasPesquisa(
        edicao,
        doc,
        editionId
    );

    const tituloObra = doc.title?.trim() || null;
    const tituloEdicao = edicao.title?.trim() || tituloObra;

    const tituloOriginal =
        tituloObra &&
            tituloEdicao &&
            normalizarTexto(tituloObra) !== normalizarTexto(tituloEdicao)
            ? tituloObra
            : null;

    const autor = Array.isArray(doc.author_name)
        ? doc.author_name.join(', ')
        : null;

    return {
        provider: 'open_library',
        provider_id: editionId,
        titulo: tituloEdicao,
        titulo_original: tituloOriginal,
        autor,
        capa_url: capas.length ? capas : null,
        total_paginas: Number(edicao.number_of_pages || doc.number_of_pages_median) || null,
        genero: Array.isArray(doc.subject) ? doc.subject[0] : null,
        descricao: null,
        isbn: isbn13 || isbn10 || null,
        isbn_10: isbn10,
        isbn_13: isbn13,
        isbn_brasileiros: isbnBrasileiros,
        editora: primeiroValor(edicao.publisher) || primeiroValor(doc.publisher),
        ano_publicacao: extrairAno(edicao.publish_date || doc.first_publish_year),
        idioma: idiomaNormalizado(edicao.language || edicao.languages || doc.language),
        google_books_id: null,
        open_library_work_id: doc.key ? limparId(doc.key) : null,
        open_library_edition_id: editionId,
        capa_fonte: capas.length ? 'open_library_brazilian_editions' : null,
        dados_fonte: 'open_library'
    };
}

async function buscarAutorPorId(id) {
    if (!id) {
        return null;
    }

    try {
        const dados = await requisitar(`${BASE_URL}/authors/${encodeURIComponent(limparId(id))}.json`);

        return dados.name?.trim() || null;
    } catch {
        return null;
    }
}

async function buscarWorkPorId(id) {
    if (!id) {
        return null;
    }

    try {
        return await requisitar(`${BASE_URL}/works/${encodeURIComponent(limparId(id))}.json`);
    } catch {
        return null;
    }
}

async function montarEdicao(edicao) {
    if (!edicao) {
        return null;
    }

    const editionId = limparId(edicao.key);
    const workId = limparId(edicao.works?.[0]?.key || '');

    const work = workId
        ? await buscarWorkPorId(workId)
        : null;

    const autoresEdicao = (edicao.authors || [])
        .map(item => item.key)
        .filter(Boolean);

    const autoresWork = (work?.authors || [])
        .map(item => item.author?.key)
        .filter(Boolean);

    const chavesAutores = autoresEdicao.length
        ? autoresEdicao
        : autoresWork;

    const autores = [];

    for (const key of chavesAutores.slice(0, 3)) {
        const nome = await buscarAutorPorId(key);

        if (nome) {
            autores.push(nome);
        }
    }

    const { isbn13, isbn10 } = escolherIsbns([
        ...(Array.isArray(edicao.isbn_13) ? edicao.isbn_13 : []),
        ...(Array.isArray(edicao.isbn_10) ? edicao.isbn_10 : [])
    ]);

    const coverId = Array.isArray(edicao.covers)
        ? edicao.covers.find(id => Number(id) > 0)
        : null;

    let capa = null;
    let capaFonte = null;

    if (coverId) {
        capa = montarCapaPorId(
            coverId
        );

        capaFonte = 'open_library_edition_cover_id';
    } else if (isbn13 || isbn10) {
        capa = montarCapaPorIsbn(
            isbn13 ||
            isbn10
        );

        capaFonte = 'open_library_edition_isbn';
    } else if (editionId) {
        capa = montarCapaPorOlid(
            editionId
        );

        capaFonte = 'open_library_edition_olid';
    }

    const tituloEdicao =
        edicao.title?.trim() ||
        work?.title?.trim() ||
        null;

    const tituloWork =
        work?.title?.trim() ||
        null;

    const tituloOriginal =
        tituloWork &&
            tituloEdicao &&
            normalizarTexto(tituloWork) !== normalizarTexto(tituloEdicao)
            ? tituloWork
            : null;

    return {
        provider: 'open_library',
        provider_id: editionId || null,
        titulo: tituloEdicao,
        titulo_original: tituloOriginal,
        autor: autores.length ? autores.join(', ') : null,
        capa_url: capa,
        total_paginas: Number(edicao.number_of_pages) || null,
        genero: Array.isArray(work?.subjects) ? work.subjects[0] : null,
        descricao: extrairDescricao(edicao.description) || extrairDescricao(work?.description),
        isbn: isbn13 || isbn10 || null,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: primeiroValor(edicao.publishers),
        ano_publicacao: extrairAno(edicao.publish_date),
        idioma: idiomaNormalizado(edicao.languages || edicao.language),
        google_books_id: null,
        open_library_work_id: workId || null,
        open_library_edition_id: editionId || null,
        capa_fonte: capaFonte,
        dados_fonte: 'open_library'
    };
}

async function buscarPorId(editionId) {
    if (!editionId) {
        return null;
    }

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

    if (isbnLimpo.length !== 10 && isbnLimpo.length !== 13) {
        return null;
    }

    try {
        const edicao = await requisitar(`${BASE_URL}/isbn/${encodeURIComponent(isbnLimpo)}.json`);

        return montarEdicao(edicao);
    } catch (error) {
        console.error('Open Library buscarPorIsbn:', error.message);

        return null;
    }
}

const CAMPOS_PESQUISA = [
    'key',
    'title',
    'author_name',
    'cover_edition_key',
    'edition_key',
    'first_publish_year',
    'publisher',
    'language',
    'number_of_pages_median',
    'subject',
    'isbn',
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

    if (!consulta) {
        return {
            resultados: [],
            total: 0,
            pagina: 1,
            temMais: false
        };
    }

    const quantidade = Math.min(Math.max(Number(limite) || 8, 1), 20);
    const paginaAtual = Math.max(Number(pagina) || 1, 1);

    const jaPossuiFiltroIdioma = /language\s*:/i.test(
        consulta
    );

    const consultaFinal =
        somentePortugues &&
            !jaPossuiFiltroIdioma
            ? `${consulta} language:por`
            : consulta;

    const params = new URLSearchParams({
        q: consultaFinal,
        lang: 'pt',
        limit: String(quantidade),
        page: String(paginaAtual),
        fields: CAMPOS_PESQUISA
    });

    const dados = await requisitar(`${BASE_URL}/search.json?${params.toString()}`);

    const resultados = (dados.docs || [])
        .map(mapearResultadoPesquisa)
        .filter(Boolean);

    const total = Number(
        dados.numFound ??
        dados.num_found
    ) || 0;

    return {
        resultados,
        total,
        pagina: paginaAtual,
        temMais: paginaAtual * quantidade < total
    };
}

async function pesquisar(termo, limite = 8, somentePortugues = true) {
    const dados = await pesquisarPaginado(
        termo,
        limite,
        1,
        somentePortugues
    );

    return dados.resultados;
}

async function buscarPorTituloAutor(titulo, autor = '', limite = 12, pagina = 1, somentePortugues = true) {
    const partes = [];

    if (titulo?.trim()) {
        const tituloSeguro = titulo
            .trim()
            .replace(/"/g, '\\"');

        partes.push(
            `title:"${tituloSeguro}"`
        );
    }

    if (autor?.trim()) {
        const autorSeguro = autor
            .trim()
            .replace(/"/g, '\\"');

        partes.push(
            `author:"${autorSeguro}"`
        );
    }

    if (somentePortugues) {
        partes.push(
            'language:por'
        );
    }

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

    return (dados.docs || [])
        .map(mapearResultadoPesquisa)
        .filter(Boolean);
}

function resumirEdicao(entry, workId = null) {
    const editionId = limparId(
        entry?.key ||
        ''
    );

    if (!editionId) {
        return null;
    }

    const { isbn13, isbn10 } = escolherIsbns([
        ...(Array.isArray(entry.isbn_13) ? entry.isbn_13 : []),
        ...(Array.isArray(entry.isbn_10) ? entry.isbn_10 : [])
    ]);

    const coverId = Array.isArray(entry.covers)
        ? entry.covers.find(id => Number(id) > 0)
        : null;

    const capa = coverId
        ? montarCapaPorId(coverId)
        : null;

    return {
        edition_id: editionId,
        work_id: limparId(
            workId ||
            entry.works?.[0]?.key ||
            ''
        ),
        titulo: entry.title?.trim() || null,
        idioma: idiomaNormalizado(
            entry.languages ||
            entry.language
        ),
        isbn_10: isbn10,
        isbn_13: isbn13,
        brasileira: ehIsbnBrasileiro(
            isbn13 ||
            isbn10
        ),
        capa_url: capa,
        total_paginas: Number(entry.number_of_pages) || null,
        editora: primeiroValor(entry.publishers),
        ano_publicacao: extrairAno(entry.publish_date)
    };
}

function pontuarResumoEdicao(edicao) {
    let pontos = 0;

    if (
        edicao.brasileira &&
        edicao.idioma === 'pt'
    ) {
        pontos += 5000;
    } else if (edicao.brasileira) {
        pontos += 4000;
    } else if (edicao.idioma === 'pt') {
        pontos += 2500;
    }

    if (edicao.capa_url) pontos += 900;
    if (edicao.isbn_13) pontos += 600;
    if (edicao.total_paginas) pontos += 100;
    if (edicao.editora) pontos += 50;

    return pontos;
}

async function listarEdicoesDoWork(workId, maximo = 300) {
    const id = limparId(workId);

    if (!id) {
        return [];
    }

    const todas = [];
    const limite = 100;

    let offset = 0;
    let total = Infinity;

    try {
        while (
            offset < total &&
            todas.length < maximo
        ) {
            const quantidade = Math.min(
                limite,
                maximo - todas.length
            );

            const params = new URLSearchParams({
                limit: String(quantidade),
                offset: String(offset)
            });

            const dados = await requisitar(
                `${BASE_URL}/works/${encodeURIComponent(id)}/editions.json?${params.toString()}`
            );

            const entries = Array.isArray(dados.entries)
                ? dados.entries
                : [];

            total = Number(dados.size) || entries.length;

            const pagina = entries
                .map(entry => resumirEdicao(entry, id))
                .filter(Boolean);

            todas.push(
                ...pagina
            );

            if (
                !entries.length ||
                entries.length < quantidade
            ) {
                break;
            }

            offset += entries.length;
        }

        return todas
            .sort((a, b) => {
                return pontuarResumoEdicao(b) - pontuarResumoEdicao(a);
            })
            .slice(0, maximo);
    } catch (error) {
        console.error(
            'Open Library listarEdicoesDoWork:',
            error.message
        );

        return [];
    }
}

module.exports = {
    buscarPorId,
    buscarPorIsbn,
    pesquisar,
    pesquisarPaginado,
    buscarPorTituloAutor,
    listarEdicoesDoWork
};