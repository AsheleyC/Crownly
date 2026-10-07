const AnotacaoModel = require('../models/AnotacaoModel');

function normalizarPagina(valor) {
    if (valor === undefined || valor === null || valor === '') {
        return null;
    }

    const pagina = Number(valor);

    if (!Number.isInteger(pagina) || pagina < 1) {
        return undefined;
    }

    return pagina;
}

function urlPublica(req, valor) {
    if (!valor) return null;

    if (/^https?:\/\//i.test(valor)) {
        return valor;
    }

    if (!valor.startsWith('/')) {
        return valor;
    }

    return `${req.protocol}://${req.get('host')}${valor}`;
}

function formatarLivro(req, livro) {
    return {
        ...livro,
        capa_url: urlPublica(req, livro.capa_url)
    };
}

async function listarCaderno(req, res) {
    try {
        const livros = await AnotacaoModel.listarCaderno(req.usuarioId);

        return res.json(
            livros.map(livro => formatarLivro(req, livro))
        );
    } catch (error) {
        console.error('Erro ao carregar caderno:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar seu caderno.'
        });
    }
}

async function listarPorLivro(req, res) {
    try {
        const livroId = Number(req.params.livroId);

        if (!Number.isInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        const dados = await AnotacaoModel.listarPorLivro(
            req.usuarioId,
            livroId
        );

        if (!dados) {
            return res.status(404).json({
                mensagem: 'Esse livro não está na sua biblioteca.'
            });
        }

        return res.json({
            ...dados,
            livro: formatarLivro(req, dados.livro)
        });
    } catch (error) {
        console.error('Erro ao carregar caderno do livro:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível carregar o caderno deste livro.'
        });
    }
}

async function criar(req, res) {
    try {
        const livroId = Number(req.params.livroId);
        const tipo = String(req.body?.tipo || '').trim();
        const texto = String(req.body?.texto || '').trim();
        const pagina = normalizarPagina(req.body?.pagina);

        if (!Number.isInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        if (!['trecho', 'observacao'].includes(tipo)) {
            return res.status(400).json({
                mensagem: 'Escolha entre trecho e observação.'
            });
        }

        if (!texto) {
            return res.status(400).json({
                mensagem: 'Escreva o conteúdo do registro.'
            });
        }

        if (texto.length > 10000) {
            return res.status(400).json({
                mensagem: 'O texto está muito grande.'
            });
        }

        if (pagina === undefined) {
            return res.status(400).json({
                mensagem: 'Informe uma página válida.'
            });
        }

        const anotacao = await AnotacaoModel.criar(
            req.usuarioId,
            livroId,
            {
                tipo,
                texto,
                pagina
            }
        );

        if (!anotacao) {
            return res.status(404).json({
                mensagem: 'Esse livro não está na sua biblioteca.'
            });
        }

        return res.status(201).json(anotacao);
    } catch (error) {
        console.error('Erro ao criar anotação:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível salvar o registro.'
        });
    }
}

async function atualizar(req, res) {
    try {
        const anotacaoId = Number(req.params.id);
        const tipo = String(req.body?.tipo || '').trim();
        const texto = String(req.body?.texto || '').trim();
        const pagina = normalizarPagina(req.body?.pagina);

        if (!Number.isInteger(anotacaoId) || anotacaoId <= 0) {
            return res.status(400).json({
                mensagem: 'Registro inválido.'
            });
        }

        if (!['trecho', 'observacao'].includes(tipo)) {
            return res.status(400).json({
                mensagem: 'Escolha entre trecho e observação.'
            });
        }

        if (!texto) {
            return res.status(400).json({
                mensagem: 'Escreva o conteúdo do registro.'
            });
        }

        if (texto.length > 10000) {
            return res.status(400).json({
                mensagem: 'O texto está muito grande.'
            });
        }

        if (pagina === undefined) {
            return res.status(400).json({
                mensagem: 'Informe uma página válida.'
            });
        }

        const anotacao = await AnotacaoModel.atualizar(
            req.usuarioId,
            anotacaoId,
            {
                tipo,
                texto,
                pagina
            }
        );

        if (!anotacao) {
            return res.status(404).json({
                mensagem: 'Registro não encontrado.'
            });
        }

        return res.json(anotacao);
    } catch (error) {
        console.error('Erro ao atualizar anotação:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível atualizar o registro.'
        });
    }
}

async function excluir(req, res) {
    try {
        const anotacaoId = Number(req.params.id);

        if (!Number.isInteger(anotacaoId) || anotacaoId <= 0) {
            return res.status(400).json({
                mensagem: 'Registro inválido.'
            });
        }

        const removida = await AnotacaoModel.excluir(
            req.usuarioId,
            anotacaoId
        );

        if (!removida) {
            return res.status(404).json({
                mensagem: 'Registro não encontrado.'
            });
        }

        return res.json({
            mensagem: 'Registro excluído.'
        });
    } catch (error) {
        console.error('Erro ao excluir anotação:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível excluir o registro.'
        });
    }
}

async function atualizarNota(req, res) {
    try {
        const livroId = Number(req.params.livroId);
        const valorRecebido = req.body?.nota;

        if (!Number.isInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        let nota = null;

        if (
            valorRecebido !== null &&
            valorRecebido !== undefined &&
            valorRecebido !== ''
        ) {
            nota = Number(valorRecebido);

            if (
                !Number.isFinite(nota) ||
                nota < 0 ||
                nota > 5 ||
                !Number.isInteger(nota * 2)
            ) {
                return res.status(400).json({
                    mensagem: 'A nota deve estar entre 0 e 5, de 0,5 em 0,5.'
                });
            }

            nota = Math.round(nota * 2) / 2;
        }

        const atualizado = await AnotacaoModel.atualizarNota(
            req.usuarioId,
            livroId,
            nota
        );

        if (!atualizado) {
            return res.status(404).json({
                mensagem: 'Esse livro não está na sua biblioteca.'
            });
        }

        return res.json({
            nota,
            mensagem: nota === null
                ? 'Nota removida.'
                : 'Nota atualizada.'
        });
    } catch (error) {
        console.error('Erro ao atualizar nota:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível atualizar sua nota.'
        });
    }
}

async function atualizarStatus(req, res) {
    try {
        const livroId = Number(req.params.livroId);
        const status = String(req.body?.status || '').trim();

        const statusPermitidos = [
            'quero_ler',
            'lendo',
            'pausado',
            'lido',
            'abandonado'
        ];

        if (!Number.isInteger(livroId) || livroId <= 0) {
            return res.status(400).json({
                mensagem: 'Livro inválido.'
            });
        }

        if (!statusPermitidos.includes(status)) {
            return res.status(400).json({
                mensagem: 'Status de leitura inválido.'
            });
        }

        const atualizado = await AnotacaoModel.atualizarStatus(
            req.usuarioId,
            livroId,
            status
        );

        if (!atualizado) {
            return res.status(404).json({
                mensagem: 'Esse livro não está na sua biblioteca.'
            });
        }

        return res.json({
            status,
            mensagem: 'Status atualizado.'
        });
    } catch (error) {
        console.error('Erro ao atualizar status:', error);

        return res.status(500).json({
            mensagem: 'Não foi possível atualizar o status do livro.'
        });
    }
}

module.exports = { listarCaderno, listarPorLivro, criar, atualizar, excluir, atualizarNota, atualizarStatus };