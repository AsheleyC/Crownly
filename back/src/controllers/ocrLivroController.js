const { createWorker } = require('tesseract.js');

function normalizarLinha(valor) {
    return String(valor || '')
        .replace(/\s+/g, ' ')
        .trim();
}

function extrairLinhas(texto) {
    const linhas = String(texto || '')
        .split(/\r?\n/)
        .map(normalizarLinha)
        .filter(linha => linha.length >= 2);

    const vistas = new Set();

    return linhas.filter(linha => {
        const chave = linha.toLocaleLowerCase('pt-BR');

        if (vistas.has(chave)) {
            return false;
        }

        vistas.add(chave);
        return true;
    });
}

function sugerirTitulo(linhas) {
    const ignorar = [
        'best seller',
        'bestseller',
        'new york times',
        'editora',
        'edição especial',
        'edicao especial'
    ];

    const candidatas = linhas.filter(linha => {
        const valor = linha.toLocaleLowerCase('pt-BR');

        if (linha.length < 3 || linha.length > 100) {
            return false;
        }

        if (!/[a-zÀ-ÿ]{3}/i.test(linha)) {
            return false;
        }

        return !ignorar.some(termo =>
            valor.includes(termo)
        );
    });

    // É apenas uma sugestão. A primeira linha útil
    // nem sempre corresponde ao título verdadeiro.
    return candidatas[0] || '';
}

async function reconhecerCapa(req, res) {

    if (
        !Buffer.isBuffer(req.body) ||
        req.body.length === 0
    ) {
        return res.status(400).json({
            mensagem: 'Nenhuma imagem válida foi recebida.'
        });
    }

    let worker;

    try {
        worker = await createWorker('por+eng');

        const resultado = await worker.recognize(
            req.body
        );

        const texto = String(
            resultado?.data?.text || ''
        ).trim();

        const linhas = extrairLinhas(texto);

        if (!linhas.length) {
            return res.json({
                reconhecido: false,
                mensagem:
                    'Não conseguimos identificar textos na imagem. Tente outra fotografia.',
                titulo_sugerido: '',
                autor_sugerido: '',
                texto_reconhecido: '',
                linhas: []
            });
        }

        return res.json({
            reconhecido: true,
            titulo_sugerido: sugerirTitulo(linhas),

            // Não inventamos o autor: o usuário poderá
            // informar ou corrigir esse campo na tela.
            autor_sugerido: '',

            texto_reconhecido: texto,
            linhas
        });
    } catch (error) {
        console.error(
            'Erro ao reconhecer a capa:',
            error
        );

        return res.status(500).json({
            mensagem:
                'Não foi possível reconhecer a capa. Tente novamente.'
        });
    } finally {
        if (worker) {
            try {
                await worker.terminate();
            } catch (error) {
                console.warn(
                    'Erro ao encerrar OCR:',
                    error.message
                );
            }
        }
    }
}

module.exports = {
    reconhecerCapa
};