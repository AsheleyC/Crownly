const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { buscarIsbn, buscarCatalogo, destaques, adicionar } = require('../controllers/livroController');

const router = express.Router();

router.get('/destaques', authMiddleware, destaques);
router.get('/catalogo', authMiddleware, buscarCatalogo);
router.get('/isbn/:isbn', authMiddleware, buscarIsbn);
router.post('/', authMiddleware, adicionar);

module.exports = router;