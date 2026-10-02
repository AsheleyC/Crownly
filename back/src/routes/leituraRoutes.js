const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { resumo, iniciar, finalizar } = require('../controllers/leituraController');

const router = express.Router();

router.get('/resumo', authMiddleware, resumo);
router.post('/iniciar', authMiddleware, iniciar);
router.post('/finalizar', authMiddleware, finalizar);

module.exports = router;