const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { listarCaderno, listarPorLivro, criar, atualizar, excluir, atualizarNota } = require('../controllers/anotacaoController');

const router = express.Router();

router.get('/', authMiddleware, listarCaderno);
router.get('/livro/:livroId', authMiddleware, listarPorLivro);
router.post('/livro/:livroId', authMiddleware, criar);
router.put('/livro/:livroId/nota', authMiddleware, atualizarNota);
router.put('/:id', authMiddleware, atualizar);
router.delete('/:id', authMiddleware, excluir);

module.exports = router;