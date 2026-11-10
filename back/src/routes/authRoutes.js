const express = require('express');
const { rateLimit } = require('express-rate-limit');

const {
    cadastro,
    login,
    me
} = require('../controllers/authController');

const {
    solicitarCodigo,
    validarCodigo,
    redefinirSenha
} = require('../controllers/recuperacaoSenhaController');

const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

function mensagemLimite() {
    return {
        status: false,
        mensagem:
            'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'
    };
}

const limiteLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: mensagemLimite()
});

const limiteCadastro = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: mensagemLimite()
});

const limiteRecuperacao = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: mensagemLimite()
});

router.post(
    '/cadastro',
    limiteCadastro,
    cadastro
);

router.post(
    '/login',
    limiteLogin,
    login
);

router.get(
    '/me',
    authMiddleware,
    me
);

router.post(
    '/recuperar-senha',
    limiteRecuperacao,
    solicitarCodigo
);

router.post(
    '/verificar-codigo',
    limiteRecuperacao,
    validarCodigo
);

router.post(
    '/redefinir-senha',
    limiteRecuperacao,
    redefinirSenha
);

module.exports = router;