const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { estatisticas, atualizarPerfil, alterarEmail, alterarSenha, atualizarFoto, removerFoto } = require('../controllers/perfilController');
const { calendario, dia } = require('../controllers/calendarioController');

const router = express.Router();

router.get('/estatisticas', authMiddleware, estatisticas);
router.get('/calendario/dia', authMiddleware, dia);
router.get('/calendario', authMiddleware, calendario);

router.put('/', authMiddleware, atualizarPerfil);
router.put('/email', authMiddleware, alterarEmail);
router.put('/senha', authMiddleware, alterarSenha);
router.put('/foto', authMiddleware, atualizarFoto);
router.delete('/foto', authMiddleware, removerFoto);

module.exports = router;