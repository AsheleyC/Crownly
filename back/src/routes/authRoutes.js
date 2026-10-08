const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { cadastro, login, me } = require('../controllers/authController');
const { solicitarCodigo, validarCodigo, redefinirSenha } = require('../controllers/recuperacaoSenhaController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

const limiteRecuperacao = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        mensagem: 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'
    }
});

router.post('/cadastro', cadastro);
router.post('/login', login);
router.get('/me', authMiddleware, me);

router.post('/recuperar-senha', limiteRecuperacao, solicitarCodigo);
router.post('/verificar-codigo', limiteRecuperacao, validarCodigo);
router.post('/redefinir-senha', limiteRecuperacao, redefinirSenha);

module.exports = router;