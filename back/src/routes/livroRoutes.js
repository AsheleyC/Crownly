const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const {
    buscarCatalogo,
    buscarIsbn,
    destaques,
    adicionar,
    sincronizarLivro
} = require('../controllers/livroController');
const {
    buscarDetalhes,
    salvarAparencia,
    restaurarAparencia,
    removerDaBiblioteca,
    salvarResenha,
    salvarInformacoes,
    restaurarInformacoes,
    salvarDatasLeitura
} = require('../controllers/detalhesLivroController');
const {
    atualizarProgresso
} = require('../controllers/progressoLivroController');

const router = express.Router();

router.get('/destaques', authMiddleware, destaques);
router.get('/catalogo', authMiddleware, buscarCatalogo);
router.get('/isbn/:isbn', authMiddleware, buscarIsbn);

router.get('/:id/detalhes', authMiddleware, buscarDetalhes);

router.put('/:id/informacoes', authMiddleware, salvarInformacoes);
router.delete('/:id/informacoes', authMiddleware, restaurarInformacoes);
router.put('/:id/datas-leitura', authMiddleware, salvarDatasLeitura);

router.put('/:id/aparencia', authMiddleware, salvarAparencia);
router.delete('/:id/aparencia/:tipo', authMiddleware, restaurarAparencia);

router.put('/:id/resenha', authMiddleware, salvarResenha);
router.put('/:id/progresso', authMiddleware, atualizarProgresso);

router.post('/:id/sincronizar', authMiddleware, sincronizarLivro);
router.delete('/:id/biblioteca', authMiddleware, removerDaBiblioteca);
router.post('/', authMiddleware, adicionar);

module.exports = router;