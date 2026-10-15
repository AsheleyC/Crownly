const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');

const {
    listar,
    listarBiblioteca,
    criar,
    renomear,
    excluir,
    reordenar,
    reordenarLivros,
    transferirLivros,
    adicionarLivro,
    alterarLivro,
    removerLivro
} = require('../controllers/estanteController');

const router = express.Router();

router.get('/', authMiddleware, listar);
router.get('/biblioteca', authMiddleware, listarBiblioteca);

router.post('/', authMiddleware, criar);
router.patch('/reordenar', authMiddleware, reordenar);

router.patch('/:id', authMiddleware, renomear);
router.delete('/:id', authMiddleware, excluir);

router.patch(
    '/:id/livros/reordenar',
    authMiddleware,
    reordenarLivros
);

router.post('/:id/livros/transferir', authMiddleware, transferirLivros);
router.post('/:id/livros', authMiddleware, adicionarLivro);
router.patch('/:id/livros/:livroId', authMiddleware, alterarLivro);
router.delete('/:id/livros/:livroId', authMiddleware, removerLivro);

module.exports = router;