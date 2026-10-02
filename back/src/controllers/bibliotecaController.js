const BibliotecaModel = require('../models/BibliotecaModel');

async function listar(req, res) {
    try {
        const livros = await BibliotecaModel.listarPorUsuario(req.usuarioId);
        res.json(livros);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensagem: 'Erro ao buscar sua biblioteca.'
        });
    }
}

module.exports = { listar };