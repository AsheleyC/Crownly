const DetalhesLivroModel = require(
    '../models/DetalhesLivroModel'
);

async function buscarDetalhes(req, res) {
    try {
        const livro =
            await DetalhesLivroModel.buscar(
                req.usuarioId,
                Number(req.params.id)
            );

        if (!livro) {
            return res.status(404).json({
                mensagem:
                    'Livro não encontrado na sua biblioteca.'
            });
        }

        res.json(livro);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem:
                'Erro ao carregar detalhes do livro.'
        });
    }
}

async function removerDaBiblioteca(
    req,
    res
) {
    try {
        const removeu =
            await DetalhesLivroModel
                .removerDaBiblioteca(
                    req.usuarioId,
                    Number(req.params.id)
                );

        if (!removeu) {
            return res.status(404).json({
                mensagem:
                    'Livro não encontrado na sua biblioteca.'
            });
        }

        res.json({
            mensagem:
                'Livro removido da biblioteca.'
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem:
                'Erro ao remover livro da biblioteca.'
        });
    }
}

module.exports = {
    buscarDetalhes,
    removerDaBiblioteca
};