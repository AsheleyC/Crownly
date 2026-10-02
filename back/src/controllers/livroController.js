const LivroModel = require('../models/LivroModel');

function normalizarIsbn(isbn) {
    return isbn.replace(/[^0-9Xx]/g, '').toUpperCase();
}

async function buscarIsbn(req, res) {
    try {
        const isbn = normalizarIsbn(req.params.isbn);

        if (isbn.length !== 10 && isbn.length !== 13) {
            return res.status(400).json({
                mensagem: 'Informe um ISBN válido.'
            });
        }

        const livroBanco = await LivroModel.buscarPorIsbn(isbn);

        if (livroBanco) {
            return res.json({
                fonte: 'crownly',
                livro: livroBanco
            });
        }

        const resposta = await fetch(
            `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`
        );

        if (!resposta.ok) {
            return res.status(502).json({
                mensagem: 'Não foi possível consultar o ISBN.'
            });
        }

        const dados = await resposta.json();

        if (!dados.items?.length) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado. Você pode adicioná-lo manualmente.'
            });
        }

        const info = dados.items[0].volumeInfo;

        let capa = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail || null;

        if (capa) {
            capa = capa.replace('http://', 'https://');
        }

        const livro = {
            titulo: info.title || '',
            autor: info.authors?.join(', ') || '',
            capa_url: capa,
            total_paginas: info.pageCount || null,
            genero: info.categories?.[0] || '',
            descricao: info.description || '',
            isbn,
            editora: info.publisher || '',
            ano_publicacao: info.publishedDate
                ? Number(info.publishedDate.substring(0, 4)) || null
                : null,
            idioma: info.language || '',
            origem: 'isbn'
        };

        res.json({
            fonte: 'google_books',
            livro
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao buscar livro pelo ISBN.'
        });
    }
}

async function adicionar(req, res) {
    try {
        const {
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
            status,
            pagina_atual,
            formato
        } = req.body;

        if (!titulo?.trim()) {
            return res.status(400).json({
                mensagem: 'Informe o título do livro.'
            });
        }

        let livro;
        let isbnNormalizado = null;

        if (isbn) {
            isbnNormalizado = normalizarIsbn(isbn);
            livro = await LivroModel.buscarPorIsbn(isbnNormalizado);
        }

        if (!livro) {
            const livroId = await LivroModel.criar({
                titulo: titulo.trim(),
                autor: autor?.trim(),
                capa_url,
                total_paginas: total_paginas ? Number(total_paginas) : null,
                genero: genero?.trim(),
                descricao: descricao?.trim(),
                isbn: isbnNormalizado,
                editora: editora?.trim(),
                ano_publicacao: ano_publicacao ? Number(ano_publicacao) : null,
                idioma: idioma?.trim(),
                origem: origem || 'manual'
            });

            livro = await LivroModel.buscarPorId(livroId);
        }

        const livroJaAdicionado = await LivroModel.buscarNaBiblioteca(
            req.usuarioId,
            livro.id
        );

        if (livroJaAdicionado) {
            return res.status(409).json({
                mensagem: 'Este livro já está na sua biblioteca.'
            });
        }

        await LivroModel.adicionarNaBiblioteca(req.usuarioId, livro.id, {
            status,
            pagina_atual: Number(pagina_atual) || 0,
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
    adicionar
};