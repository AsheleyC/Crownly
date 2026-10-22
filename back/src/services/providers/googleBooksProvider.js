const BASE_URL = 'https://www.googleapis.com/books/v1/volumes';

const CACHE_TEMPO = 30 * 60 * 1000;
const CACHE_LIMITE = 200;
const ESPERA_ENTRE_REQUISICOES = 1500;
const ESPERA_PADRAO_429 = 5000;
const TEMPO_PAUSA_429 = 60 * 1000;
const MAX_TENTATIVAS_429 = 1;
const TIMEOUT_MS = 15000;
const TAMANHO_LOTE = 40;

const MAX_TENTATIVAS_503 = 2;
const ESPERA_INICIAL_503 = 2000;
const TEMPO_PAUSA_503 = 30000;
const CACHE_RESERVA_TEMPO = 24 * 60 * 60 * 1000;

const cacheReserva = new Map();
let bloqueado503Ate = 0;

const cache = new Map();
const pendentes = new Map();

let fila = Promise.resolve();
let ultimaChamada = 0;
let bloqueado429Ate = 0;

function textoNormalizado(valor = '') {
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function isbnNormalizado(valor = '') {
    return String(valor)
        .replace(/[^0-9Xx]/g, '')
        .toUpperCase();
}

function isbn10Para13(valor) {
    const isbn = isbnNormalizado(valor);

    if (!/^\d{9}[\dX]$/.test(isbn)) {
        return null;
    }

    const base = `978${isbn.slice(0, 9)}`;
    let soma = 0;

    for (let i = 0; i < 12; i++) {
        soma += Number(base[i]) * (i % 2 ? 3 : 1);
    }

    return `${base}${(10 - (soma % 10)) % 10}`;
}

function isbnsEquivalentes(a, b) {
    const primeiro = isbnNormalizado(a);
    const segundo = isbnNormalizado(b);

    if (!primeiro || !segundo) {
        return false;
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

function ehIsbnBrasileiro(valor) {
    const isbn = isbnNormalizado(valor);

    const convertido = isbn.length === 10
        ? isbn10Para13(isbn)
        : isbn;

    return Boolean(
        convertido &&
        (
            convertido.startsWith('97865') ||
            convertido.startsWith('97885')
        )
    );
}

function obterIsbns(identificadores = []) {
    let isbn10 = null;
    let isbn13 = null;

    for (
        const item of Array.isArray(identificadores)
            ? identificadores
            : []
    ) {
        const valor = isbnNormalizado(item?.identifier);

        if (
            item?.type === 'ISBN_10' &&
            /^\d{9}[\dX]$/.test(valor)
        ) {
            isbn10 = valor;
        }

        if (
            item?.type === 'ISBN_13' &&
            /^\d{13}$/.test(valor)
        ) {
            isbn13 = valor;
        }
    }

    return { isbn10, isbn13 };
}

function obterCapa(imagens = {}) {
    const url =
        imagens.extraLarge ||
        imagens.large ||
        imagens.medium ||
        imagens.small ||
        imagens.thumbnail ||
        imagens.smallThumbnail;

    if (typeof url !== 'string') {
        return null;
    }

    const normalizada = url.trim().replace(
        /^http:\/\//i,
        'https://'
    );

    return /^https:\/\//i.test(normalizada)
        ? normalizada
        : null;
}

function limparDescricao(valor) {
    if (!valor) return null;

    return String(valor)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/p>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .trim() || null;
}

function mapearLivro(item) {
    const info = item?.volumeInfo;

    if (
        !item?.id ||
        !info?.title ||
        !Array.isArray(info.authors) ||
        !info.authors.length
    ) {
        return null;
    }

    const { isbn10, isbn13 } = obterIsbns(
        info.industryIdentifiers
    );

    const capa = obterCapa(info.imageLinks);

    const ano = String(
        info.publishedDate || ''
    ).match(/^\d{4}/);

    return {
        provider: 'google_books',
        provider_id: item.id,
        titulo: String(info.title).trim(),
        titulo_original: null,
        autor: info.authors.join(', '),
        capa_url: capa,
        total_paginas: Number(info.pageCount) || null,
        genero: Array.isArray(info.categories) &&
            info.categories.length
                ? info.categories.join(' / ')
                : info.mainCategory || null,
        descricao: limparDescricao(info.description),
        isbn: isbn13 || isbn10 || null,
        isbn_10: isbn10,
        isbn_13: isbn13,
        editora: info.publisher || null,
        ano_publicacao: ano ? Number(ano[0]) : null,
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

function obterCache(chave) {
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

async function comCache(chave, carregar) {
    const existente = obterCache(chave);

    if (existente !== undefined) {
        return existente;
    }

    if (pendentes.has(chave)) {
        return pendentes.get(chave);
    }

    const tarefa = Promise.resolve()
        .then(carregar)
        .then(valor => {
            const agora = Date.now();

            cache.set(chave, {
                criadoEm: agora,
                valor
            });

            cacheReserva.set(chave, {
                criadoEm: agora,
                valor
            });

            while (cache.size > CACHE_LIMITE) {
                cache.delete(
                    cache.keys().next().value
                );
            }

            while (cacheReserva.size > CACHE_LIMITE) {
                cacheReserva.delete(
                    cacheReserva.keys().next().value
                );
            }

            return valor;
        })
        .catch(error => {
            const reserva = cacheReserva.get(chave);

            const erroTemporario =
                error?.status === 503 ||
                error?.status === 429;

            if (
                erroTemporario &&
                reserva &&
                Date.now() - reserva.criadoEm <
                    CACHE_RESERVA_TEMPO
            ) {
                console.warn(
                    'Google Books: usando resultado anterior em cache.'
                );

                return reserva.valor;
            }

            throw error;
        })
        .finally(() => {
            pendentes.delete(chave);
        });

    pendentes.set(chave, tarefa);

    return tarefa;
}

function esperar(ms) {
    return new Promise(resolve =>
        setTimeout(resolve, ms)
    );
}

function enfileirar(acao) {
    const tarefa = fila
        .catch(() => null)
        .then(async () => {
            const aguardar = Math.max(
                0,
                ultimaChamada +
                    ESPERA_ENTRE_REQUISICOES -
                    Date.now()
            );

            if (aguardar) {
                await esperar(aguardar);
            }

            ultimaChamada = Date.now();

            return acao();
        });

    fila = tarefa.catch(() => null);

    return tarefa;
}

function comChave(parametros) {
    const chave =
        process.env.GOOGLE_BOOKS_API_KEY?.trim();

    if (
        chave &&
        chave !== 'SUA_CHAVE_GOOGLE_BOOKS'
    ) {
        parametros.set('key', chave);
    }

    return parametros;
}

function obterTempoRetryAfter(cabecalho) {
    if (!cabecalho) return null;

    const segundos = Number(cabecalho);

    if (
        Number.isFinite(segundos) &&
        segundos >= 0
    ) {
        return segundos * 1000;
    }

    const data = Date.parse(cabecalho);

    if (Number.isFinite(data)) {
        return Math.max(
            0,
            data - Date.now()
        );
    }

    return null;
}

function erroGoogle(status) {
    const erro = new Error(
        `Google Books respondeu ${status}.`
    );

    erro.status = status;

    return erro;
}

async function requisitarDireto(url, tentativa = 0) {
    const agora = Date.now();

    if (agora < bloqueado429Ate) {
        throw erroGoogle(429);
    }

    if (agora < bloqueado503Ate) {
        throw erroGoogle(503);
    }

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        TIMEOUT_MS
    );

    let resposta;

    try {
        resposta = await fetch(url, {
            signal: controller.signal,
            headers: {
                Accept: 'application/json'
            }
        });
    } catch (error) {
        if (error?.name === 'AbortError') {
            throw new Error(
                'A consulta ao Google Books demorou mais de 15 segundos.'
            );
        }

        throw error;
    } finally {
        clearTimeout(timeout);
    }

    if (resposta.ok) {
        bloqueado503Ate = 0;
        return resposta.json();
    }

    if (resposta.status === 429) {
        const retryAfter = obterTempoRetryAfter(
            resposta.headers?.get?.('retry-after')
        );

        const espera = Math.max(
            ESPERA_PADRAO_429,
            retryAfter ?? ESPERA_PADRAO_429
        );

        if (
            tentativa >= MAX_TENTATIVAS_429 ||
            espera > 15000
        ) {
            bloqueado429Ate = Date.now() + Math.max(
                TEMPO_PAUSA_429,
                espera
            );

            throw erroGoogle(429);
        }

        await esperar(espera);

        return requisitarDireto(
            url,
            tentativa + 1
        );
    }

    if (resposta.status === 503) {
        const retryAfter = obterTempoRetryAfter(
            resposta.headers?.get?.('retry-after')
        );

        if (tentativa < MAX_TENTATIVAS_503) {
            const espera = Math.min(
                Math.max(
                    ESPERA_INICIAL_503 * (2 ** tentativa),
                    retryAfter ?? 0
                ),
                15000
            );

            await esperar(espera);

            return requisitarDireto(
                url,
                tentativa + 1
            );
        }

        bloqueado503Ate =
            Date.now() + TEMPO_PAUSA_503;

        throw erroGoogle(503);
    }

    throw erroGoogle(resposta.status);
}

function requisitar(url) {
    return enfileirar(() =>
        requisitarDireto(url)
    );
}

async function consultarLote(
    consulta,
    inicio,
    tamanho = TAMANHO_LOTE
) {
    return comCache(
        `google-lote-v16:${consulta}:${inicio}:${tamanho}`,
        async () => {
            const parametros = comChave(
                new URLSearchParams({
                    q: consulta,
                    startIndex: String(inicio),
                    maxResults: String(tamanho),
                    printType: 'books',
                    projection: 'full',
                    orderBy: 'relevance'
                })
            );

            return requisitar(
                `${BASE_URL}?${parametros.toString()}`
            );
        }
    );
}

function interpretarConsulta(consulta) {
    const autor = consulta.match(
        /^inauthor:\s*"?([^"\n]+)"?$/i
    );

    if (autor) {
        return {
            tipo: 'autor',
            valor: autor[1].trim(),
            consultaApi: autor[1].trim()
        };
    }

    const titulo = consulta.match(
        /^intitle:\s*"?([^"\n]+)"?$/i
    );

    if (titulo) {
        return {
            tipo: 'titulo',
            valor: titulo[1].trim(),
            consultaApi: titulo[1].trim()
        };
    }

    const assunto = consulta.match(
        /^subject:\s*"?([^"\n]+)"?$/i
    );

    if (assunto) {
        return {
            tipo: 'assunto',
            valor: assunto[1].trim(),
            consultaApi: consulta
        };
    }

    return {
        tipo: 'livre',
        valor: consulta,
        consultaApi: consulta
    };
}

function palavras(valor) {
    const ignoradas = new Set([
        'a',
        'o',
        'as',
        'os',
        'de',
        'da',
        'do',
        'dos',
        'das',
        'e',
        'the',
        'of',
        'and'
    ]);

    return textoNormalizado(valor)
        .split(' ')
        .filter(
            item =>
                item.length > 1 &&
                !ignoradas.has(item)
        );
}

function correspondencia(texto, consulta) {
    const alvo = textoNormalizado(texto);
    const termos = palavras(consulta);

    if (!alvo || !termos.length) {
        return 0;
    }

    const presentes = termos.filter(termo =>
        alvo.split(' ').some(
            item =>
                item === termo ||
                (
                    termo.length >= 5 &&
                    item.startsWith(termo)
                )
        )
    );

    return presentes.length / termos.length;
}

function assuntoCompativel(livro, assunto) {
    const genero = textoNormalizado(
        livro.genero || ''
    );

    const termo = textoNormalizado(assunto);

    if (!genero) return false;

    const equivalencias = {
        romance: [
            'romance',
            'romantic',
            'ficcao amorosa',
            'love stories'
        ],
        fantasy: [
            'fantasy',
            'fantasia'
        ],
        classics: [
            'classic',
            'classico',
            'literatura'
        ],
        mystery: [
            'mystery',
            'misterio',
            'suspense',
            'detective',
            'policial',
            'thriller'
        ],
        'science fiction': [
            'science fiction',
            'ficcao cientifica'
        ],
        biography: [
            'biography',
            'biografia',
            'autobiography'
        ],
        history: [
            'history',
            'historia'
        ],
        computers: [
            'computer',
            'programming',
            'tecnologia',
            'informatica'
        ],
        'young adult': [
            'young adult',
            'juvenile',
            'jovem adulto'
        ]
    };

    return (
        equivalencias[termo] ||
        [termo]
    ).some(palavra =>
        genero.includes(palavra)
    );
}

function livroCompativel(
    livro,
    interpretacao,
    alternativa = false
) {
    if (
        !livro?.capa_url ||
        !livro?.titulo ||
        !livro?.autor
    ) {
        return false;
    }

    if (interpretacao.tipo === 'autor') {
        return correspondencia(
            livro.autor,
            interpretacao.valor
        ) >= 0.95;
    }

    if (interpretacao.tipo === 'titulo') {
        return correspondencia(
            livro.titulo,
            interpretacao.valor
        ) >= 0.65;
    }

    if (interpretacao.tipo === 'assunto') {
        return (
            !alternativa ||
            assuntoCompativel(
                livro,
                interpretacao.valor
            )
        );
    }

    return correspondencia(
        `${livro.titulo} ${livro.autor}`,
        interpretacao.valor
    ) >= (
        palavras(interpretacao.valor).length > 1
            ? 0.6
            : 1
    );
}

function pontuacao(livro, posicao, interpretacao) {
    let pontos = Math.max(
        0,
        40 - posicao
    ) * 18;

    if (
        ehIsbnBrasileiro(
            livro.isbn_13 ||
            livro.isbn_10
        )
    ) {
        pontos += 1200;
    }

    if (
        String(livro.idioma || '')
            .toLowerCase()
            .startsWith('pt')
    ) {
        pontos += 850;
    }

    if (livro.isbn_13) {
        pontos += 170;
    }

    if (livro.editora) {
        pontos += 90;
    }

    pontos += Math.min(
        750,
        Math.log1p(
            livro.avaliacoes_total || 0
        ) * 170
    );

    if (
        interpretacao.tipo === 'livre' ||
        interpretacao.tipo === 'titulo'
    ) {
        pontos += correspondencia(
            livro.titulo,
            interpretacao.valor
        ) * 2300;
    }

    return pontos;
}

function chaveEdicao(livro) {
    const isbn =
        livro.isbn_13 ||
        livro.isbn_10 ||
        livro.isbn;

    const convertido =
        isbnNormalizado(isbn);

    if (convertido) {
        return `isbn:${
            convertido.length === 10
                ? isbn10Para13(convertido)
                : convertido
        }`;
    }

    return `google:${livro.google_books_id}`;
}

function filtrarLivros(
    items,
    interpretacao,
    alternativa = false,
    somenteBrasil = false
) {
    const encontrados = [];

    (
        Array.isArray(items)
            ? items
            : []
    ).forEach((item, posicao) => {
        const livro = mapearLivro(item);

        if (
            !livroCompativel(
                livro,
                interpretacao,
                alternativa
            )
        ) {
            return;
        }

        if (
            somenteBrasil &&
            !ehIsbnBrasileiro(
                livro.isbn_13 ||
                livro.isbn_10
            )
        ) {
            return;
        }

        encontrados.push({
            livro,
            pontos: pontuacao(
                livro,
                posicao,
                interpretacao
            )
        });
    });

    return encontrados;
}

async function pesquisarPaginado(
    termo,
    limite = 8,
    pagina = 1,
    somenteBrasil = false
) {
    const consulta = String(
        termo || ''
    ).trim();

    const quantidade = Math.min(
        Math.max(
            Math.trunc(Number(limite)) || 8,
            1
        ),
        12
    );

    const paginaAtual = Math.max(
        Math.trunc(Number(pagina)) || 1,
        1
    );

    if (!consulta) {
        return {
            resultados: [],
            total: 0,
            pagina: paginaAtual,
            temMais: false
        };
    }

    const chave =
        `catalogo-resiliente-v16:${
            consulta
        }:${
            quantidade
        }:${
            paginaAtual
        }:${
            somenteBrasil
        }`;

    return comCache(chave, async () => {
        const interpretacao =
            interpretarConsulta(consulta);

        const encontrados = new Map();
        const necessario =
            paginaAtual * quantidade;

        let proximoIndice = 0;
        let total = 0;
        let fim = false;

        const maxLotes = Math.min(
            4,
            Math.max(
                2,
                paginaAtual + 1
            )
        );

        for (
            let lote = 0;
            lote < maxLotes;
            lote++
        ) {
            let dados;

            try {
                dados = await consultarLote(
                    interpretacao.consultaApi,
                    proximoIndice
                );

                let filtrados = filtrarLivros(
                    dados.items,
                    interpretacao,
                    false,
                    somenteBrasil
                );

                if (
                    interpretacao.tipo === 'assunto' &&
                    !filtrados.length
                ) {
                    dados = await consultarLote(
                        interpretacao.valor,
                        proximoIndice
                    );

                    filtrados = filtrarLivros(
                        dados.items,
                        interpretacao,
                        true,
                        somenteBrasil
                    );
                }

                total = Number(
                    dados.totalItems
                ) || 0;

                for (const item of filtrados) {
                    const id = chaveEdicao(
                        item.livro
                    );

                    const anterior =
                        encontrados.get(id);

                    if (
                        !anterior ||
                        item.pontos > anterior.pontos
                    ) {
                        encontrados.set(
                            id,
                            item
                        );
                    }
                }
            } catch (error) {
                if (!encontrados.size) {
                    throw error;
                }

                console.warn(
                    'Google Books: consulta complementar não concluída:',
                    error.message
                );

                break;
            }

            const numeroItens =
                Array.isArray(dados.items)
                    ? dados.items.length
                    : 0;

            proximoIndice += TAMANHO_LOTE;

            fim =
                !numeroItens ||
                proximoIndice >= total;

            if (
                encontrados.size >= necessario ||
                fim
            ) {
                break;
            }
        }

        const ordenados = Array.from(
            encontrados.values()
        )
            .sort(
                (a, b) =>
                    b.pontos - a.pontos
            )
            .map(item => item.livro);

        const inicio =
            (paginaAtual - 1) *
            quantidade;

        return {
            resultados: ordenados.slice(
                inicio,
                inicio + quantidade
            ),
            total,
            pagina: paginaAtual,
            temMais:
                ordenados.length >
                    inicio + quantidade ||
                (
                    !fim &&
                    proximoIndice < total
                )
        };
    });
}

async function buscarPorId(id) {
    if (!id) return null;

    try {
        return await comCache(
            `google-id-v16:${id}`,
            async () => {
                const parametros = comChave(
                    new URLSearchParams()
                );

                const query =
                    parametros.toString();

                return mapearLivro(
                    await requisitar(
                        `${BASE_URL}/${
                            encodeURIComponent(id)
                        }${
                            query
                                ? `?${query}`
                                : ''
                        }`
                    )
                );
            }
        );
    } catch (error) {
        console.error(
            'Google Books buscarPorId:',
            error.message
        );

        return null;
    }
}

async function buscarPorIsbn(isbn) {
    const valor =
        isbnNormalizado(isbn);

    if (
        !/^\d{13}$/.test(valor) &&
        !/^\d{9}[\dX]$/.test(valor)
    ) {
        return null;
    }

    try {
        return await comCache(
            `google-isbn-v16:${valor}`,
            async () => {
                let dados = await consultarLote(
                    `isbn:${valor}`,
                    0,
                    10
                );

                if (!dados.items?.length) {
                    dados = await consultarLote(
                        valor,
                        0,
                        10
                    );
                }

                return (dados.items || [])
                    .map(mapearLivro)
                    .filter(Boolean)
                    .find(livro =>
                        [
                            livro.isbn_13,
                            livro.isbn_10,
                            livro.isbn
                        ].some(item =>
                            isbnsEquivalentes(
                                item,
                                valor
                            )
                        )
                    ) || null;
            }
        );
    } catch (error) {
        console.error(
            'Google Books buscarPorIsbn:',
            error.message
        );

        return null;
    }
}

async function buscarPorTituloAutor(
    titulo,
    autor = ''
) {
    const nome = String(
        titulo || ''
    ).trim();

    if (!nome) return null;

    try {
        const dados = await pesquisarPaginado(
            nome,
            12,
            1
        );

        return dados.resultados.find(livro =>
            correspondencia(
                livro.titulo,
                nome
            ) >= 0.75 &&
            (
                !autor ||
                correspondencia(
                    livro.autor,
                    autor
                ) >= 0.75
            )
        ) || null;
    } catch (error) {
        console.error(
            'Google Books buscarPorTituloAutor:',
            error.message
        );

        return null;
    }
}

module.exports = {
    pesquisarPaginado,
    buscarPorId,
    buscarPorIsbn,
    buscarPorTituloAutor,
    ehIsbnBrasileiro
};