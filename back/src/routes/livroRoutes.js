const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { buscarIsbn, adicionar } = require('../controllers/livroController');

const router = express.Router();

router.get('/isbn/:isbn', authMiddleware, buscarIsbn);
router.post('/', authMiddleware, adicionar);

module.exports = router;