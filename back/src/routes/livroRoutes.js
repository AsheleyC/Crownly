const express = require('express');

const authMiddleware = require(
    '../middleware/authMiddleware'
);

const {
    buscarIsbn,
    buscarCatalogo,
    destaques,
    adicionar
} = require('../controllers/livroController');

const {
    buscarDetalhes,
    removerDaBiblioteca
} = require(
    '../controllers/detalhesLivroController'
);

const router = express.Router();

router.get(
    '/destaques',
    authMiddleware,
    destaques
);

router.get(
    '/catalogo',
    authMiddleware,
    buscarCatalogo
);

router.get(
    '/isbn/:isbn',
    authMiddleware,
    buscarIsbn
);

router.get(
    '/:id/detalhes',
    authMiddleware,
    buscarDetalhes
);

router.delete(
    '/:id/biblioteca',
    authMiddleware,
    removerDaBiblioteca
);

router.post(
    '/',
    authMiddleware,
    adicionar
);

module.exports = router;