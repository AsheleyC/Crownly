const sharp = require('sharp');
const { createWorker } = require('tesseract.js');

const BookProviderService = require('../services/bookProviderService');

const LIMITE_IMAGEM = 5 * 1024 * 1024;
const LIMITE_PIXELS = 25000000;

const PALAVRAS_COMUNS = new Set([
    'o', 'a', 'os', 'as', 'de', 'da', 'do',
    'das', 'dos', 'um', 'uma', 'e',
    'em', 'por', 'para', 'com',
    'the', 'of', 'and', 'by'
]);

const GoogleBooksProvider = require(
    '../services/providers/googleBooksProvider'
);

function normalizar(valor = '') {
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function termos(valor = '') {
    return normalizar(valor)
        .split(' ')
        .filter(palavra =>
            palavra.length >= 3 &&
            !PALAVRAS_COMUNS.has(palavra)
        );
}

function extrairLinhas(textos) {
    const mapa = new Map();

    for (const texto of textos) {
        for (const original of String(texto).split(/\r?\n/)) {
            const linha = original.replace(/\s+/g, ' ').trim();
            const chave = normalizar(linha);

            if (
                !chave ||
                linha.length < 3 ||
                linha.length > 100
            ) continue;

            const letras = (
                linha.match(/[a-zÀ-ÿ]/gi) || []
            ).length;

            const simbolos = (
                linha.match(/[^a-zÀ-ÿ0-9\s]/gi) || []
            ).length;

            if (letras < 3 || simbolos > letras * 0.4) {
                continue;
            }

            const existente = mapa.get(chave);

            if (existente) {
                existente.vezes += 1;
            } else {
                mapa.set(chave, {
                    texto: linha,
                    vezes: 1
                });
            }
        }
    }

    return [...mapa.values()]
        .sort((a, b) => b.vezes - a.vezes);
}

async function reconhecerTextos(buffer) {
    const imagem = sharp(buffer, {
        limitInputPixels: LIMITE_PIXELS
    }).rotate();

    const original = await imagem.clone()
        .resize({
            width: 1600,
            height: 1600,
            fit: 'inside',
            withoutEnlargement: true
        })
        .png()
        .toBuffer();

    const contraste = await imagem.clone()
        .resize({
            width: 1600,
            height: 1600,
            fit: 'inside',
            withoutEnlargement: true
        })
        .grayscale()
        .normalise()
        .sharpen()
        .png()
        .toBuffer();

    const worker = await createWorker('por+eng');

    try {
        const textos = [];

        for (const arquivo of [original, contraste]) {
            await worker.setParameters({
                tessedit_pageseg_mode: '11'
            });

            const resultado = await worker.recognize(
                arquivo
            );

            textos.push(
                String(resultado.data?.text || '')
            );
        }

        return textos;
    } finally {
        await worker.terminate();
    }
}

function identificarPistas(linhas) {
    const ordenadas = [...linhas].sort(
        (a, b) => b.vezes - a.vezes
    );

    const candidatosTitulo = ordenadas.filter(item => {
        const palavras = termos(item.texto);
        return palavras.some(palavra => palavra.length >= 5);
    });

    const candidatosAutor = ordenadas.filter(item => {
        const palavras = termos(item.texto);

        return (
            palavras.length >= 2 &&
            palavras.length <= 4 &&
            palavras.every(palavra => palavra.length >= 3)
        );
    });

    return {
        titulos: candidatosTitulo
            .map(item => item.texto)
            .slice(0, 8),

        autores: candidatosAutor
            .map(item => item.texto)
            .slice(0, 6)
    };
}

function compararTitulo(titulo, linhas) {
    const importantes = [...new Set(termos(titulo))];

    if (!importantes.length) return 0;

    const reconhecidos = new Set(
        termos(linhas.join(' '))
    );

    const acertos = importantes.filter(
        palavra => reconhecidos.has(palavra)
    ).length;

    return acertos / importantes.length;
}

function compararAutor(autor, linhas) {
    const importantes = [...new Set(termos(autor))];

    if (!importantes.length) return 0;

    const reconhecidos = new Set(
        termos(linhas.join(' '))
    );

    const acertos = importantes.filter(
        palavra => reconhecidos.has(palavra)
    ).length;

    return acertos / importantes.length;
}

function candidatoValido(livro) {
    return Boolean(
        livro?.titulo &&
        livro?.autor
    );
}

async function pesquisarLivros(pistas, linhas) {
    const candidatos = new Map();

    // Aqui usamos todos os textos aproveitáveis do OCR,
    // inclusive nomes incompletos, como "HE KENNEDY".
    const textoCompleto = normalizar(linhas.join(' '));

    const palavrasReconhecidas = [
        ...new Set(termos(textoCompleto))
    ];

    // Palavras longas costumam ser mais úteis para
    // localizar títulos e sobrenomes.
    const palavrasLongas = palavrasReconhecidas
        .filter(palavra =>
            palavra.length >= 5 &&
            !/(.)\1{3,}/.test(palavra)
        )
        .slice(0, 8);

    console.log(
        'OCR - palavras aproveitáveis:',
        palavrasLongas
    );

    function avaliar(livro) {
        if (!livro?.titulo || !livro?.autor) {
            return null;
        }

        const tituloScore = compararTitulo(
            livro.titulo,
            linhas
        );

        const autorScore = compararAutor(
            livro.autor,
            linhas
        );

        // Exige alguma evidência de título e autor.
        if (
            tituloScore < 0.75 ||
            autorScore < 0.5
        ) {
            return null;
        }

        return {
            livro,
            tituloScore,
            autorScore,
            pontuacao:
                tituloScore * 0.6 +
                autorScore * 0.4
        };
    }

    function adicionar(livro) {
        const avaliado = avaliar(livro);
        if (!avaliado) return;

        const chave =
            livro.provider_id ||
            livro.google_books_id ||
            `${normalizar(livro.titulo)}:${normalizar(livro.autor)}`;

        const anterior = candidatos.get(chave);

        if (
            !anterior ||
            avaliado.pontuacao > anterior.pontuacao
        ) {
            candidatos.set(chave, avaliado);
        }
    }

    // Tenta cada palavra como título.
    // As outras palavras são possíveis pistas de autor.
    // Exemplo: "ACORDO" + "KENNEDY".
    let tentativas = 0;
    const MAX_TENTATIVAS = 8;

    for (const titulo of palavrasLongas) {
        if (tentativas >= MAX_TENTATIVAS) break;

        const autoresPossiveis = palavrasLongas
            .filter(palavra => palavra !== titulo)
            .slice(0, 3);

        // Primeira busca: somente o título.
        const apenasTitulo =
            await GoogleBooksProvider.pesquisarParaOcr(
                titulo
            );

        tentativas++;

        apenasTitulo.forEach(adicionar);

        // Segunda busca: título e sobrenome reconhecido.
        if (!candidatos.size) {
            for (const autor of autoresPossiveis) {
                if (tentativas >= MAX_TENTATIVAS) break;

                const resultados =
                    await GoogleBooksProvider.pesquisarParaOcr(
                        titulo,
                        autor
                    );

                tentativas++;

                resultados.forEach(adicionar);

                if (candidatos.size) break;
            }
        }

        if (candidatos.size) break;
    }

    const ordenados = [...candidatos.values()]
        .sort((a, b) =>
            b.pontuacao - a.pontuacao
        );

    console.log(
        'OCR - candidatos válidos:',
        ordenados.slice(0, 5).map(item => ({
            titulo: item.livro.titulo,
            autor: item.livro.autor,
            pontuacao: item.pontuacao
        }))
    );

    return ordenados;
}

async function reconhecerCapa(req, res) {
    try {
        const imagem = req.body;

        if (!Buffer.isBuffer(imagem) || !imagem.length) {
            return res.status(400).json({
                mensagem: 'Nenhuma fotografia foi recebida.'
            });
        }

        if (imagem.length > LIMITE_IMAGEM) {
            return res.status(413).json({
                mensagem: 'A imagem ultrapassa 5 MB.'
            });
        }

        const metadata = await sharp(imagem, {
            limitInputPixels: LIMITE_PIXELS
        }).metadata();

        if (
            !['jpeg', 'png', 'webp'].includes(metadata.format)
        ) {
            return res.status(400).json({
                mensagem: 'Formato de imagem inválido.'
            });
        }

        const textos = await reconhecerTextos(imagem);
        const linhasDetalhadas = extrairLinhas(textos);
        const linhas = linhasDetalhadas.map(item => item.texto);

        if (!linhas.length) {
            return res.json({
                reconhecido: false,
                mensagem: 'Nenhum texto identificado.',
                titulo_sugerido: '',
                autor_sugerido: '',
                linhas: [],
                texto_reconhecido: '',
                candidatos: []
            });
        }

        const pistas = identificarPistas(
            linhasDetalhadas
        );

        console.log('========== OCR CROWNLY ==========');
        console.log('Títulos possíveis:', pistas.titulos);
        console.log('Autores possíveis:', pistas.autores);

        const candidatos = await pesquisarLivros(
            pistas,
            linhas
        );

        console.log(
            'Candidatos:',
            candidatos.slice(0, 5).map(item => ({
                titulo: item.livro.titulo,
                autor: item.livro.autor,
                tituloScore: item.tituloScore,
                autorScore: item.autorScore
            }))
        );

        console.log('=================================');

        const melhor = candidatos[0] || null;

        // Um nome reconhecido não basta:
        // exigimos que título e autor correspondam.
        const identificado = Boolean(
            melhor &&
            melhor.tituloScore >= 0.8 &&
            melhor.autorScore >= 0.75
        );

        return res.json({
            reconhecido: true,

            titulo_sugerido: identificado
                ? melhor.livro.titulo
                : '',

            autor_sugerido: identificado
                ? melhor.livro.autor
                : '',

            texto_reconhecido: textos.join('\n'),
            linhas,
            identificacao_automatica: identificado,

            confianca_identificacao: melhor
                ? Math.round(melhor.pontuacao * 100)
                : 0,

            candidatos: candidatos.slice(0, 8).map(item => ({
                titulo: item.livro.titulo,
                autor: item.livro.autor,
                capa_url: item.livro.capa_url,
                provider: item.livro.provider,
                provider_id: item.livro.provider_id,
                confianca: Math.round(item.pontuacao * 100)
            }))
        });
    } catch (error) {
        console.error('Erro no reconhecimento:', error);

        return res.status(500).json({
            mensagem:
                'Não foi possível identificar essa fotografia.'
        });
    }
}

module.exports = {
    reconhecerCapa
};