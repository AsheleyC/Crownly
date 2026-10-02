const LeituraModel = require('../models/LeituraModel');

async function resumo(req, res) {
    try {
        const [livrosLendo, metaMinutos, tempoHojeSegundos, diasAtivosSemana, sessaoAtiva] = await Promise.all([
            LeituraModel.buscarLivrosLendo(req.usuarioId),
            LeituraModel.buscarMetaDiaria(req.usuarioId),
            LeituraModel.buscarTempoHoje(req.usuarioId),
            LeituraModel.buscarDiasSemana(req.usuarioId),
            LeituraModel.buscarSessaoAtiva(req.usuarioId)
        ]);

        res.json({
            metaMinutos,
            tempoHojeSegundos,
            diasAtivosSemana,
            livrosLendo,
            sessaoAtiva
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao carregar sua leitura.'
        });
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

        const resultado = await LeituraModel.iniciarSessao(req.usuarioId, livroId);

        if (!resultado) {
            return res.status(404).json({
                mensagem: 'Livro não encontrado na sua biblioteca.'
            });
        }

        res.status(resultado.jaExistia ? 200 : 201).json(resultado);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao iniciar sessão de leitura.'
        });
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

        const resultado = await LeituraModel.finalizarSessao(req.usuarioId, sessaoId, req.body.pagina_final);

        if (!resultado) {
            return res.status(404).json({
                mensagem: 'Sessão de leitura não encontrada.'
            });
        }

        res.json({
            mensagem: resultado.concluido ? 'Livro concluído.' : 'Sessão salva.',
            ...resultado
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao finalizar sessão.'
        });
    }
}

module.exports = { resumo, iniciar, finalizar };