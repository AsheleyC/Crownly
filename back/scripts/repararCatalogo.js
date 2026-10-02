require('dotenv').config();

const pool = require('../src/database/connection');

function normalizarTexto(texto = '') {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function normalizarIsbn(isbn = '') {
    return String(isbn)
        .replace(/[^0-9Xx]/g, '')
        .toUpperCase();
}

function isbnGoogle(info = {}) {
    const identificadores =
        info.industryIdentifiers || [];

    const isbn13 = identificadores.find(
        item => item.type === 'ISBN_13'
    );

    const isbn10 = identificadores.find(
        item => item.type === 'ISBN_10'
    );

    return normalizarIsbn(
        isbn13?.identifier ||
        isbn10?.identifier ||
        ''
    ) || null;
}

function melhorCapaGoogle(info = {}) {
    const links = info.imageLinks || {};

    const url =
        links.extraLarge ||
        links.large ||
        links.medium ||
        links.small ||
        links.thumbnail ||
        links.smallThumbnail ||
        null;

    if (!url) return null;

    return url.replace('http://', 'https://');
}

function pontuar(item, tituloDesejado) {
    const info = item.volumeInfo || {};

    const titulo = normalizarTexto(info.title);
    const esperado = normalizarTexto(tituloDesejado);

    let pontos = 0;

    if (titulo === esperado) {
        pontos += 100;
    } else if (
        titulo.includes(esperado) ||
        esperado.includes(titulo)
    ) {
        pontos += 40;
    }

    if (info.language === 'pt') pontos += 25;
    if (info.imageLinks?.thumbnail) pontos += 25;
    if (info.authors?.length) pontos += 15;
    if (info.pageCount) pontos += 5;
    if (isbnGoogle(info)) pontos += 10;

    return pontos;
}

async function buscarGoogle(titulo) {
    const query = `intitle:"${titulo}"`;

    const urls = [
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=20&printType=books&langRestrict=pt`,
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=20&printType=books`
    ];

    const encontrados = [];

    for (const url of urls) {
        try {
            const resposta = await fetch(url);

            if (!resposta.ok) continue;

            const dados = await resposta.json();

            encontrados.push(...(dados.items || []));
        } catch {
            continue;
        }
    }

    if (!encontrados.length) return null;

    const unicos = [];
    const ids = new Set();

    for (const item of encontrados) {
        if (!item.id || ids.has(item.id)) continue;

        ids.add(item.id);
        unicos.push(item);
    }

    unicos.sort(
        (a, b) =>
            pontuar(b, titulo) -
            pontuar(a, titulo)
    );

    const escolhido = unicos[0];
    const info = escolhido.volumeInfo || {};

    return {
        titulo: info.title || titulo,
        autor: info.authors?.join(', ') || null,
        capa_url: melhorCapaGoogle(info),
        total_paginas: info.pageCount || null,
        genero: info.categories?.[0] || null,
        descricao: info.description || null,
        isbn: isbnGoogle(info),
        editora: info.publisher || null,
        ano_publicacao:
            Number(
                String(info.publishedDate || '')
                    .substring(0, 4)
            ) || null,
        idioma: info.language || null,
        google_books_id: escolhido.id || null
    };
}

async function buscarOpenLibrary(titulo) {
    try {
        const resposta = await fetch(
            `https://openlibrary.org/search.json?title=${encodeURIComponent(titulo)}&limit=20`
        );

        if (!resposta.ok) return null;

        const dados = await resposta.json();

        if (!dados.docs?.length) return null;

        const esperado = normalizarTexto(titulo);

        const ordenados = [...dados.docs].sort(
            (a, b) => {
                function pontos(item) {
                    let valor = 0;

                    if (
                        normalizarTexto(item.title) === esperado
                    ) {
                        valor += 100;
                    }

                    if (item.cover_i) valor += 30;
                    if (item.author_name?.length) valor += 20;

                    if (
                        item.language?.includes('por')
                    ) {
                        valor += 15;
                    }

                    return valor;
                }

                return pontos(b) - pontos(a);
            }
        );

        const livro = ordenados[0];

        const isbn =
            livro.isbn?.find(
                item =>
                    normalizarIsbn(item).length === 13
            ) ||
            livro.isbn?.[0] ||
            null;

        return {
            titulo: livro.title || titulo,
            autor:
                livro.author_name?.join(', ') ||
                null,
            capa_url: livro.cover_i
                ? `https://covers.openlibrary.org/b/id/${livro.cover_i}-L.jpg?default=false`
                : null,
            total_paginas:
                livro.number_of_pages_median ||
                null,
            genero:
                livro.subject?.[0] ||
                null,
            descricao: null,
            isbn: isbn
                ? normalizarIsbn(isbn)
                : null,
            editora:
                livro.publisher?.[0] ||
                null,
            ano_publicacao:
                livro.first_publish_year ||
                null,
            idioma:
                livro.language?.[0] ||
                null
        };
    } catch {
        return null;
    }
}

function mesclar(google, openLibrary) {
    if (!google) return openLibrary;
    if (!openLibrary) return google;

    return {
        titulo:
            google.titulo ||
            openLibrary.titulo,

        autor:
            google.autor ||
            openLibrary.autor,

        capa_url:
            google.capa_url ||
            openLibrary.capa_url,

        total_paginas:
            google.total_paginas ||
            openLibrary.total_paginas,

        genero:
            google.genero ||
            openLibrary.genero,

        descricao:
            google.descricao ||
            openLibrary.descricao,

        isbn:
            google.isbn ||
            openLibrary.isbn,

        editora:
            google.editora ||
            openLibrary.editora,

        ano_publicacao:
            google.ano_publicacao ||
            openLibrary.ano_publicacao,

        idioma:
            google.idioma ||
            openLibrary.idioma,

        google_books_id:
            google.google_books_id ||
            null
    };
}

async function esperar(ms) {
    return new Promise(
        resolve => setTimeout(resolve, ms)
    );
}

async function executar() {
    try {
        const [livros] = await pool.query(
            `SELECT *
       FROM livros
       WHERE autor IS NULL
       OR TRIM(autor) = ''
       OR capa_url IS NULL
       OR TRIM(capa_url) = ''
       OR origem = 'catalogo_inicial'`
        );

        console.log(
            `${livros.length} livros para reparar.`
        );

        for (
            let i = 0;
            i < livros.length;
            i++
        ) {
            const livro = livros[i];

            console.log(
                `[${i + 1}/${livros.length}] ${livro.titulo}`
            );

            const [google, openLibrary] =
                await Promise.all([
                    buscarGoogle(livro.titulo),
                    buscarOpenLibrary(livro.titulo)
                ]);

            const dados = mesclar(
                google,
                openLibrary
            );

            if (!dados) {
                console.log(
                    '  Nenhum resultado encontrado.'
                );

                continue;
            }

            try {
                await pool.query(
                    `UPDATE livros SET
            titulo = COALESCE(?, titulo),
            autor = COALESCE(?, autor),
            capa_url = COALESCE(?, capa_url),
            total_paginas = COALESCE(?, total_paginas),
            genero = COALESCE(?, genero),
            descricao = COALESCE(?, descricao),
            isbn = COALESCE(?, isbn),
            editora = COALESCE(?, editora),
            ano_publicacao = COALESCE(?, ano_publicacao),
            idioma = COALESCE(?, idioma),
            google_books_id = COALESCE(?, google_books_id),
            origem = 'api'
           WHERE id = ?`,
                    [
                        dados.titulo,
                        dados.autor,
                        dados.capa_url,
                        dados.total_paginas,
                        dados.genero,
                        dados.descricao,
                        dados.isbn,
                        dados.editora,
                        dados.ano_publicacao,
                        dados.idioma,
                        dados.google_books_id,
                        livro.id
                    ]
                );
            } catch (error) {
                if (
                    error.code === 'ER_DUP_ENTRY'
                ) {
                    await pool.query(
                        `UPDATE livros SET
              autor = COALESCE(?, autor),
              capa_url = COALESCE(?, capa_url),
              total_paginas = COALESCE(?, total_paginas),
              genero = COALESCE(?, genero),
              descricao = COALESCE(?, descricao),
              editora = COALESCE(?, editora),
              ano_publicacao = COALESCE(?, ano_publicacao),
              idioma = COALESCE(?, idioma),
              origem = 'api'
             WHERE id = ?`,
                        [
                            dados.autor,
                            dados.capa_url,
                            dados.total_paginas,
                            dados.genero,
                            dados.descricao,
                            dados.editora,
                            dados.ano_publicacao,
                            dados.idioma,
                            livro.id
                        ]
                    );
                } else {
                    throw error;
                }
            }

            await esperar(200);
        }

        const [excluidos] = await pool.query(
            `DELETE l
       FROM livros l

       LEFT JOIN biblioteca b
         ON b.livro_id = l.id

       LEFT JOIN estante_livros el
         ON el.livro_id = l.id

       WHERE l.origem = 'catalogo_inicial'

       AND b.id IS NULL
       AND el.id IS NULL

       AND (
         l.autor IS NULL
         OR TRIM(l.autor) = ''
         OR l.capa_url IS NULL
         OR TRIM(l.capa_url) = ''
       )`
        );

        console.log(
            `${excluidos.affectedRows} placeholders antigos excluídos.`
        );

        console.log(
            'Catálogo reparado.'
        );
    } catch (error) {
        console.error(error);
    } finally {
        await pool.end();
    }
}

executar();