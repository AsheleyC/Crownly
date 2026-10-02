const LivroModel = require('../models/LivroModel');

const DESTAQUES = {
    romance: [
        'A Hipótese do Amor',
        'Amor, Teoricamente',
        'A Razão do Amor',
        'Eu e Esse Meu Coração',
        'Melhor do que nos Filmes'
    ],

    romantasia: [
        'Quarta Asa',
        'Chama de Ferro',
        'Tempestade de Ônix',
        'Corte de Espinhos e Rosas',
        'Corte de Névoa e Fúria'
    ],

    fantasia: [
        'O Príncipe Cruel',
        'A Maldição do Tigre',
        'Trono de Vidro',
        'O Hobbit',
        'Harry Potter e a Pedra Filosofal'
    ]
};

function normalizarIsbn(isbn = '') {
    return isbn.replace(/[^0-9Xx]/g, '').toUpperCase();
}

function normalizarTexto(texto = '') {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

function valorOuNull(valor) {
    if (valor === undefined || valor === null || valor === '') return null;
    return valor;
}

function adicionarChaveGoogle(url) {
    const chave = process.env.GOOGLE_BOOKS_API_KEY;

    if (!chave) return url;

    return `${url}${url.includes('?') ? '&' : '?'}key=${encodeURIComponent(chave)}`;
}

async function buscarJson(url) {
    const resposta = await fetch(url);

    if (!resposta.ok) return null;

    return resposta.json();
}

function isbnGoogle(info = {}) {
    const identificadores = info.industryIdentifiers || [];

    const isbn13 = identificadores.find(item => item.type === 'ISBN_13');
    const isbn10 = identificadores.find(item => item.type === 'ISBN_10');

    return normalizarIsbn(isbn13?.identifier || isbn10?.identifier || '') || null;
}

function melhorCapaGoogle(imageLinks = {}) {
    const capa =
        imageLinks.extraLarge ||
        imageLinks.large ||
        imageLinks.medium ||
        imageLinks.small ||
        imageLinks.thumbnail ||
        imageLinks.smallThumbnail ||
        null;

    return capa ? capa.replace('http://', 'https://') : null;
}

function transformarGoogle(item) {
    const info = item.volumeInfo || {};

    return {
        titulo: valorOuNull(info.title),
        autor: info.authors?.length ? info.authors.join(', ') : null,
        capa_url: melhorCapaGoogle(info.imageLinks),
        total_paginas: valorOuNull(info.pageCount),
        genero: info.categories?.[0] || null,
        descricao: valorOuNull(info.description),
        isbn: isbnGoogle(info),
        editora: valorOuNull(info.publisher),
        ano_publicacao: info.publishedDate
            ? Number(String(info.publishedDate).substring(0, 4)) || null
            : null,
        idioma: valorOuNull(info.language),
        origem: 'google_books',
        google_books_id: item.id || null
    };
}

function escolherIsbnOpenLibrary(lista = []) {
    const isbn13 = lista.find(valor => {
        const isbn = normalizarIsbn(valor);

        return isbn.length === 13 &&
            (isbn.startsWith('978') || isbn.startsWith('979'));
    });

    return normalizarIsbn(isbn13 || lista[0] || '') || null;
}

function transformarOpenLibrary(item) {
    return {
        titulo: valorOuNull(item.title),
        autor: item.author_name?.length ? item.author_name.join(', ') : null,
        capa_url: item.cover_i
            ? `https://covers.openlibrary.org/b/id/${item.cover_i}-L.jpg?default=false`
            : null,
        total_paginas: valorOuNull(item.number_of_pages_median),
        genero: item.subject?.[0] || null,
        descricao: null,
        isbn: escolherIsbnOpenLibrary(item.isbn),
        editora: item.publisher?.[0] || null,
        ano_publicacao: valorOuNull(item.first_publish_year),
        idioma: item.language?.[0] || null,
        origem: 'open_library',
        google_books_id: null
    };
}

function mesclarLivros(principal, secundario) {
    if (!principal) return secundario;
    if (!secundario) return principal;

    return {
        titulo: principal.titulo || secundario.titulo,
        autor: principal.autor || secundario.autor,
        capa_url: principal.capa_url || secundario.capa_url,
        total_paginas: principal.total_paginas || secundario.total_paginas,
        genero: principal.genero || secundario.genero,
        descricao: principal.descricao || secundario.descricao,
        isbn: principal.isbn || secundario.isbn,
        editora: principal.editora || secundario.editora,
        ano_publicacao: principal.ano_publicacao || secundario.ano_publicacao,
        idioma: principal.idioma || secundario.idioma,
        origem: principal.origem || secundario.origem,
        google_books_id: principal.google_books_id || secundario.google_books_id
    };
}

function pontuarGoogle(item, tituloDesejado = '') {
    const info = item.volumeInfo || {};
    const titulo = normalizarTexto(info.title);
    const procurado = normalizarTexto(tituloDesejado);

    let pontos = 0;

    if (titulo === procurado) pontos += 100;
    else if (titulo.includes(procurado) || procurado.includes(titulo)) pontos += 40;

    if (info.language === 'pt') pontos += 25;
    if (info.authors?.length) pontos += 15;
    if (info.imageLinks?.thumbnail) pontos += 15;
    if (info.pageCount) pontos += 5;
    if (isbnGoogle(info)) pontos += 10;

    return pontos;
}

async function googlePorIsbn(isbn) {
    const url = adicionarChaveGoogle(
        `https://www.googleapis.com/books/v1/volumes?q=isbn:${encodeURIComponent(isbn)}&maxResults=5&printType=books`
    );

    const dados = await buscarJson(url);

    if (!dados?.items?.length) return null;

    const ordenados = [...dados.items].sort(
        (a, b) => pontuarGoogle(b) - pontuarGoogle(a)
    );

    return transformarGoogle(ordenados[0]);
}

async function openLibraryPorIsbn(isbn) {
    const dados = await buscarJson(`https://openlibrary.org/isbn/${isbn}.json`);

    if (!dados) return null;

    let autores = [];

    if (dados.authors?.length) {
        const nomes = await Promise.all(
            dados.authors.slice(0, 4).map(async autor => {
                try {
                    const dadosAutor = await buscarJson(`https://openlibrary.org${autor.key}.json`);
                    return dadosAutor?.name || null;
                } catch {
                    return null;
                }
            })
        );

        autores = nomes.filter(Boolean);
    }

    let descricao = null;

    if (typeof dados.description === 'string') descricao = dados.description;
    else if (dados.description?.value) descricao = dados.description.value;

    const capaId = dados.covers?.[0];
    const ano = dados.publish_date?.match(/\d{4}/)?.[0];

    return {
        titulo: dados.title || null,
        autor: autores.length ? autores.join(', ') : null,
        capa_url: capaId
            ? `https://covers.openlibrary.org/b/id/${capaId}-L.jpg?default=false`
            : null,
        total_paginas: dados.number_of_pages || null,
        genero: dados.subjects?.[0] || null,
        descricao,
        isbn,
        editora: dados.publishers?.[0] || null,
        ano_publicacao: ano ? Number(ano) : null,
        idioma: null,
        origem: 'open_library',
        google_books_id: null
    };
}

async function googlePesquisa(termo, portugues = false) {
    const parametros = new URLSearchParams({
        q: termo,
        maxResults: '20',
        printType: 'books',
        orderBy: 'relevance'
    });

    if (portugues) parametros.set('langRestrict', 'pt');

    const url = adicionarChaveGoogle(
        `https://www.googleapis.com/books/v1/volumes?${parametros.toString()}`
    );

    const dados = await buscarJson(url);

    if (!dados?.items?.length) return [];

    return dados.items
        .map(transformarGoogle)
        .filter(livro => livro.titulo && (livro.autor || livro.capa_url));
}

async function openLibraryPesquisa(termo) {
    const campos = [
        'key',
        'title',
        'author_name',
        'isbn',
        'cover_i',
        'first_publish_year',
        'publisher',
        'language',
        'number_of_pages_median',
        'subject'
    ].join(',');

    const url =
        `https://openlibrary.org/search.json?q=${encodeURIComponent(termo)}` +
        `&limit=15&fields=${encodeURIComponent(campos)}`;

    const dados = await buscarJson(url);

    if (!dados?.docs?.length) return [];

    return dados.docs
        .map(transformarOpenLibrary)
        .filter(livro => livro.titulo && (livro.autor || livro.capa_url));
}

async function googleTituloExato(titulo) {
    const query = `intitle:"${titulo}"`;

    const parametrosPt = new URLSearchParams({
        q: query,
        maxResults: '10',
        printType: 'books',
        orderBy: 'relevance',
        langRestrict: 'pt'
    });

    const parametrosGeral = new URLSearchParams({
        q: query,
        maxResults: '10',
        printType: 'books',
        orderBy: 'relevance'
    });

    const [pt, geral] = await Promise.all([
        buscarJson(adicionarChaveGoogle(
            `https://www.googleapis.com/books/v1/volumes?${parametrosPt.toString()}`
        )),
        buscarJson(adicionarChaveGoogle(
            `https://www.googleapis.com/books/v1/volumes?${parametrosGeral.toString()}`
        ))
    ]);

    const itens = [
        ...(pt?.items || []),
        ...(geral?.items || [])
    ];

    if (!itens.length) return null;

    const unicos = [];
    const ids = new Set();

    for (const item of itens) {
        if (!item.id || ids.has(item.id)) continue;

        ids.add(item.id);
        unicos.push(item);
    }

    unicos.sort(
        (a, b) => pontuarGoogle(b, titulo) - pontuarGoogle(a, titulo)
    );

    return transformarGoogle(unicos[0]);
}

async function openLibraryTituloExato(titulo) {
    const campos = [
        'key',
        'title',
        'author_name',
        'isbn',
        'cover_i',
        'first_publish_year',
        'publisher',
        'language',
        'number_of_pages_median',
        'subject'
    ].join(',');

    const url =
        `https://openlibrary.org/search.json?title=${encodeURIComponent(titulo)}` +
        `&limit=8&fields=${encodeURIComponent(campos)}`;

    const dados = await buscarJson(url);

    if (!dados?.docs?.length) return null;

    const exato = dados.docs.find(
        item => normalizarTexto(item.title) === normalizarTexto(titulo)
    );

    return transformarOpenLibrary(exato || dados.docs[0]);
}

function livroCompleto(livro) {
    return Boolean(livro?.titulo && livro?.autor && livro?.capa_url);
}

async function enriquecerTitulo(titulo) {
    const local = await LivroModel.buscarTituloExato(titulo);

    if (livroCompleto(local)) return local;

    const [google, openLibrary] = await Promise.all([
        googleTituloExato(titulo).catch(() => null),
        openLibraryTituloExato(titulo).catch(() => null)
    ]);

    let livro = mesclarLivros(google, openLibrary);

    if (!livro && local) return local;
    if (!livro) return null;

    if (local?.titulo && !livro.titulo) livro.titulo = local.titulo;

    return LivroModel.salvarNoCatalogo(livro);
}

async function buscarIsbn(req, res) {
    try {
        const isbn = normalizarIsbn(req.params.isbn);

        if (isbn.length !== 10 && isbn.length !== 13) {
            return res.status(400).json({
                mensagem: 'Informe um ISBN válido.'
            });
        }

        const local = await LivroModel.buscarPorIsbn(isbn);

        if (livroCompleto(local)) {
            return res.json({
                fonte: 'crownly',
                livro: local
            });
        }

        const [google, openLibrary] = await Promise.all([
            googlePorIsbn(isbn).catch(() => null),
            openLibraryPorIsbn(isbn).catch(() => null)
        ]);

        let livro = mesclarLivros(google, openLibrary);

        if (!livro && local) livro = local;

        if (!livro) {
            return res.status(404).json({
                mensagem: 'Não encontramos esse ISBN. Você pode cadastrar o livro manualmente.'
            });
        }

        livro.isbn = isbn;

        const salvo = await LivroModel.salvarNoCatalogo(livro);

        res.json({
            fonte: google ? 'google_books' : openLibrary ? 'open_library' : 'crownly',
            livro: salvo
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao buscar livro pelo ISBN.'
        });
    }
}

async function buscarCatalogo(req, res) {
    try {
        const termo = String(req.query.q || '').trim();

        if (termo.length < 2) {
            return res.status(400).json({
                mensagem: 'Digite pelo menos 2 caracteres para pesquisar.'
            });
        }

        const [googlePt, googleGeral, openLibrary] = await Promise.all([
            googlePesquisa(termo, true).catch(() => []),
            googlePesquisa(termo, false).catch(() => []),
            openLibraryPesquisa(termo).catch(() => [])
        ]);

        const externos = [
            ...googlePt,
            ...googleGeral,
            ...openLibrary
        ];

        const chaves = new Set();

        for (const livro of externos) {
            const chave =
                livro.isbn ||
                livro.google_books_id ||
                `${normalizarTexto(livro.titulo)}|${normalizarTexto(livro.autor || '')}`;

            if (chaves.has(chave)) continue;

            chaves.add(chave);

            try {
                await LivroModel.salvarNoCatalogo(livro);
            } catch (error) {
                console.error('Erro ao salvar livro externo:', error.message);
            }
        }

        const resultados = await LivroModel.buscarCatalogoLocal(termo);

        res.json({
            resultados
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao pesquisar o catálogo.'
        });
    }
}

async function destaques(req, res) {
    try {
        const carregarCategoria = async titulos => {
            const livros = await Promise.all(
                titulos.map(titulo =>
                    enriquecerTitulo(titulo).catch(() => null)
                )
            );

            return livros.filter(Boolean);
        };

        const [romance, romantasia, fantasia] = await Promise.all([
            carregarCategoria(DESTAQUES.romance),
            carregarCategoria(DESTAQUES.romantasia),
            carregarCategoria(DESTAQUES.fantasia)
        ]);

        res.json({
            romance,
            romantasia,
            fantasia
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao carregar destaques do catálogo.'
        });
    }
}

async function adicionar(req, res) {
    try {
        const {
            livro_id,
            titulo,
            autor,
            capa_url,
            total_paginas,
            genero,
            descricao,
            isbn,
            editora,
            ano_publicacao,
            idioma,
            origem,
            google_books_id,
            status,
            pagina_atual,
            capitulo_atual,
            formato
        } = req.body;

        let livro = null;

        if (livro_id) {
            livro = await LivroModel.buscarPorId(livro_id);

            if (!livro) {
                return res.status(404).json({
                    mensagem: 'Livro não encontrado no catálogo.'
                });
            }
        } else {
            if (!titulo?.trim()) {
                return res.status(400).json({
                    mensagem: 'Informe o título do livro.'
                });
            }

            livro = await LivroModel.salvarNoCatalogo({
                titulo: titulo.trim(),
                autor: autor?.trim() || null,
                capa_url: capa_url || null,
                total_paginas: total_paginas ? Number(total_paginas) : null,
                genero: genero?.trim() || null,
                descricao: descricao?.trim() || null,
                isbn: isbn ? normalizarIsbn(isbn) : null,
                editora: editora?.trim() || null,
                ano_publicacao: ano_publicacao ? Number(ano_publicacao) : null,
                idioma: idioma?.trim() || null,
                origem: origem || 'manual',
                google_books_id: google_books_id || null
            });
        }

        const existe = await LivroModel.buscarNaBiblioteca(req.usuarioId, livro.id);

        if (existe) {
            return res.status(409).json({
                mensagem: 'Este livro já está na sua biblioteca.'
            });
        }

        await LivroModel.adicionarNaBiblioteca(req.usuarioId, livro.id, {
            status,
            pagina_atual: Number(pagina_atual) || 0,
            capitulo_atual: Number(capitulo_atual) || 0,
            formato
        });

        res.status(201).json({
            mensagem: 'Livro adicionado à biblioteca.',
            livro
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao adicionar livro.'
        });
    }
}

module.exports = {
    buscarIsbn,
    buscarCatalogo,
    destaques,
    adicionar
};