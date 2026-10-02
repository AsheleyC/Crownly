const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { estatisticas } = require('../controllers/perfilController');

const router = express.Router();

router.get('/estatisticas', authMiddleware, estatisticas);

module.exports = router;