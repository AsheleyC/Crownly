require('dotenv').config();

const pool = require('../src/database/connection');

function normalizarIsbn(isbn = '') {
    return isbn.replace(/[^0-9Xx]/g, '').toUpperCase();
}

function melhorCapaGoogle(imageLinks = {}) {
    const url =
        imageLinks.extraLarge ||
        imageLinks.large ||
        imageLinks.medium ||
        imageLinks.small ||
        imageLinks.thumbnail ||
        imageLinks.smallThumbnail ||
        null;

    return url ? url.replace('http://', 'https://') : null;
}

function isbnGoogle(info = {}) {
    const identificadores = info.industryIdentifiers || [];

    return normalizarIsbn(
        identificadores.find(item => item.type === 'ISBN_13')?.identifier ||
        identificadores.find(item => item.type === 'ISBN_10')?.identifier ||
        ''
    ) || null;
}

async function google(titulo, isbn) {
    let consulta;

    if (isbn) {
        consulta = `isbn:${isbn}`;
    } else {
        consulta = `intitle:${titulo}`;
    }

    const resposta = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(consulta)}&maxResults=10&printType=books`
    );

    if (!resposta.ok) return null;

    const dados = await resposta.json();

    if (!dados.items?.length) return null;

    const itens = dados.items.sort((a, b) => {
        const aInfo = a.volumeInfo || {};
        const bInfo = b.volumeInfo || {};

        const pontosA =
            (aInfo.authors?.length ? 3 : 0) +
            (aInfo.imageLinks?.thumbnail ? 5 : 0) +
            (aInfo.language === 'pt' ? 2 : 0);

        const pontosB =
            (bInfo.authors?.length ? 3 : 0) +
            (bInfo.imageLinks?.thumbnail ? 5 : 0) +
            (bInfo.language === 'pt' ? 2 : 0);

        return pontosB - pontosA;
    });

    const info = itens[0].volumeInfo || {};

    return {
        autor: info.authors?.join(', ') || null,
        capa_url: melhorCapaGoogle(info.imageLinks),
        total_paginas: info.pageCount || null,
        genero: info.categories?.[0] || null,
        isbn: isbnGoogle(info),
        editora: info.publisher || null,
        ano_publicacao: info.publishedDate
            ? Number(String(info.publishedDate).substring(0, 4)) || null
            : null,
        idioma: info.language || null,
        google_books_id: itens[0].id || null
    };
}

async function openLibrary(titulo) {
    const resposta = await fetch(
        `https://openlibrary.org/search.json?title=${encodeURIComponent(titulo)}&limit=10`
    );

    if (!resposta.ok) return null;

    const dados = await resposta.json();

    if (!dados.docs?.length) return null;

    const livro = dados.docs.find(item => item.cover_i && item.author_name?.length) ||
        dados.docs.find(item => item.cover_i) ||
        dados.docs[0];

    return {
        autor: livro.author_name?.join(', ') || null,
        capa_url: livro.cover_i
            ? `https://covers.openlibrary.org/b/id/${livro.cover_i}-L.jpg?default=false`
            : null,
        total_paginas: livro.number_of_pages_median || null,
        isbn: normalizarIsbn(
            livro.isbn?.find(valor => normalizarIsbn(valor).length === 13) ||
            livro.isbn?.[0] ||
            ''
        ) || null,
        editora: livro.publisher?.[0] || null,
        ano_publicacao: livro.first_publish_year || null,
        idioma: livro.language?.[0] || null
    };
}

async function esperar(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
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
       OR capa_url LIKE '%covers.openlibrary.org%'`
        );

        console.log(`${livros.length} livros para verificar.`);

        for (let i = 0; i < livros.length; i++) {
            const livro = livros[i];

            console.log(`[${i + 1}/${livros.length}] ${livro.titulo}`);

            let googleDados = null;
            let openDados = null;

            try {
                googleDados = await google(livro.titulo, livro.isbn);
            } catch (error) {
                console.log('Google falhou:', error.message);
            }

            if (!googleDados?.capa_url || !googleDados?.autor) {
                try {
                    openDados = await openLibrary(livro.titulo);
                } catch (error) {
                    console.log('Open Library falhou:', error.message);
                }
            }

            const autor =
                googleDados?.autor ||
                openDados?.autor ||
                null;

            const capa =
                googleDados?.capa_url ||
                openDados?.capa_url ||
                null;

            const paginas =
                googleDados?.total_paginas ||
                openDados?.total_paginas ||
                null;

            const isbn =
                googleDados?.isbn ||
                openDados?.isbn ||
                null;

            const editora =
                googleDados?.editora ||
                openDados?.editora ||
                null;

            const ano =
                googleDados?.ano_publicacao ||
                openDados?.ano_publicacao ||
                null;

            const idioma =
                googleDados?.idioma ||
                openDados?.idioma ||
                null;

            await pool.query(
                `UPDATE livros SET
          autor = COALESCE(?, autor),
          capa_url = COALESCE(?, capa_url),
          total_paginas = COALESCE(?, total_paginas),
          isbn = COALESCE(?, isbn),
          editora = COALESCE(?, editora),
          ano_publicacao = COALESCE(?, ano_publicacao),
          idioma = COALESCE(?, idioma),
          google_books_id = COALESCE(?, google_books_id)
        WHERE id = ?`,
                [
                    autor,
                    capa,
                    paginas,
                    isbn,
                    editora,
                    ano,
                    idioma,
                    googleDados?.google_books_id || null,
                    livro.id
                ]
            );

            await esperar(250);
        }

        console.log('Catálogo atualizado.');
    } catch (error) {
        console.error(error);
    } finally {
        await pool.end();
    }
}

executar();