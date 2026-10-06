const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { resumo, iniciar, pausar, continuar, finalizar, atualizarMeta } = require('../controllers/leituraController');

const router = express.Router();

router.get('/resumo', authMiddleware, resumo);
router.post('/iniciar', authMiddleware, iniciar);
router.post('/pausar', authMiddleware, pausar);
router.post('/continuar', authMiddleware, continuar);
router.post('/finalizar', authMiddleware, finalizar);
router.put('/meta', authMiddleware, atualizarMeta);

module.exports = router;