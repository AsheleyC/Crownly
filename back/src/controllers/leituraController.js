const LeituraModel = require('../models/LeituraModel');

function urlPublica(req, url) {
    if (!url) return null;
    if (/^https?:\/\//i.test(url)) return url;
    const caminho = url.startsWith('/') ? url : `/${url}`;
    return `${req.protocol}://${req.get('host')}${caminho}`;
}

function normalizarLivro(req, livro) {
    if (!livro) return livro;
    return {
        ...livro,
        capa_url: urlPublica(req, livro.capa_url)
    };
}

function normalizarSessao(req, sessao) {
    if (!sessao) return null;
    return {
        ...sessao,
        capa_url: urlPublica(req, sessao.capa_url),
        tempo_pausado_segundos: Number(sessao.tempo_pausado_segundos) || 0,
        tempo_decorrido_segundos: Number(sessao.tempo_decorrido_segundos) || 0
    };
}

function responderErro(res, error, mensagemPadrao) {
    console.error(error);
    const status = Number(error?.statusCode) || 500;
    return res.status(status).json({
        mensagem: status < 500 && error?.message
            ? error.message
            : mensagemPadrao
    });
}

async function resumo(req, res) {
    try {
        const [
            livrosLendo,
            metaMinutos,
            metaSemanalMinutos,
            tempoHojeSegundos,
            tempoSemanaSegundos,
            diasAtivosSemana,
            sessaoAtiva
        ] = await Promise.all([
            LeituraModel.buscarLivrosLendo(req.usuarioId),
            LeituraModel.buscarMetaDiaria(req.usuarioId),
            LeituraModel.buscarMetaSemanal(req.usuarioId),
            LeituraModel.buscarTempoHoje(req.usuarioId),
            LeituraModel.buscarTempoSemana(req.usuarioId),
            LeituraModel.buscarDiasSemana(req.usuarioId),
            LeituraModel.buscarSessaoAtiva(req.usuarioId)
        ]);

        return res.json({
            metaMinutos,
            metaSemanalMinutos,
            tempoHojeSegundos,
            tempoSemanaSegundos,
            diasAtivosSemana,
            livrosLendo: livrosLendo.map(livro => normalizarLivro(req, livro)),
            sessaoAtiva: normalizarSessao(req, sessaoAtiva)
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao carregar sua leitura.'
        );
    }
}

async function iniciar(req, res) {
    try {
        const livroId = Number(req.body.livro_id);
        if (!livroId) {
            return res.status(400).json({
                mensagem: 'Selecione um livro.'
            });
        }
        const resultado = await LeituraModel.iniciarSessao(
            req.usuarioId,
            livroId
        );
        if (!resultado) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }
        return res.status(resultado.jaExistia ? 200 : 201).json({
            ...resultado,
            sessao: normalizarSessao(req, resultado.sessao)
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao iniciar sessão de leitura.'
        );
    }
}

async function pausar(req, res) {
    try {
        const sessaoId = Number(req.body.sessao_id);
        if (!sessaoId) {
            return res.status(400).json({
                mensagem: 'Sessão inválida.'
            });
        }
        const sessao = await LeituraModel.pausarSessao(
            req.usuarioId,
            sessaoId
        );
        if (!sessao) {
            return res.status(404).json({
                mensagem: 'Sessão de leitura não encontrada.'
            });
        }
        return res.json({
            mensagem: 'Leitura pausada.',
            sessao: normalizarSessao(req, sessao)
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao pausar a leitura.'
        );
    }
}

async function continuar(req, res) {
    try {
        const sessaoId = Number(req.body.sessao_id);
        if (!sessaoId) {
            return res.status(400).json({
                mensagem: 'Sessão inválida.'
            });
        }
        const sessao = await LeituraModel.continuarSessao(
            req.usuarioId,
            sessaoId
        );
        if (!sessao) {
            return res.status(404).json({
                mensagem: 'Sessão de leitura não encontrada.'
            });
        }
        return res.json({
            mensagem: 'Leitura retomada.',
            sessao: normalizarSessao(req, sessao)
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao continuar a leitura.'
        );
    }
}

async function finalizar(req, res) {
    try {
        const sessaoId = Number(req.body.sessao_id);
        if (!sessaoId) {
            return res.status(400).json({
                mensagem: 'Sessão inválida.'
            });
        }
        const resultado = await LeituraModel.finalizarSessao(
            req.usuarioId,
            sessaoId,
            req.body.pagina_final
        );
        if (!resultado) {
            return res.status(404).json({
                mensagem: 'Sessão de leitura não encontrada.'
            });
        }
        return res.json({
            mensagem: resultado.concluido
                ? 'Livro concluído.'
                : 'Sessão salva.',
            ...resultado
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao finalizar sessão.'
        );
    }
}

async function atualizarMeta(req, res) {
    try {
        const metaMinutos = Number(req.body.meta_minutos);
        if (
            !Number.isInteger(metaMinutos) ||
            metaMinutos < 1 ||
            metaMinutos > 600
        ) {
            return res.status(400).json({
                mensagem: 'A meta diária deve ser um número inteiro entre 1 e 600 minutos.'
            });
        }
        const valor = await LeituraModel.salvarMetaDiaria(
            req.usuarioId,
            metaMinutos
        );
        return res.json({
            mensagem: 'Meta diária atualizada.',
            metaMinutos: valor
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao atualizar sua meta diária.'
        );
    }
}

async function atualizarMetaSemanal(req, res) {
    try {
        const metaSemanalMinutos = Number(req.body?.meta_minutos);
        if (
            !Number.isInteger(metaSemanalMinutos) ||
            metaSemanalMinutos < 1 ||
            metaSemanalMinutos > 10080
        ) {
            return res.status(400).json({
                mensagem: 'A meta semanal deve ser um número inteiro entre 1 e 10.080 minutos.'
            });
        }

        const valor = await LeituraModel.salvarMetaSemanal(
            req.usuarioId,
            metaSemanalMinutos
        );

        return res.json({
            mensagem: 'Meta semanal atualizada.',
            metaSemanalMinutos: valor
        });
    } catch (error) {
        return responderErro(
            res,
            error,
            'Erro ao atualizar sua meta semanal.'
        );
    }
}

module.exports = {
    resumo,
    iniciar,
    pausar,
    continuar,
    finalizar,
    atualizarMeta,
    atualizarMetaSemanal
};