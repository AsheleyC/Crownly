const express = require('express');

const {
    cadastrar,
    login,
    perfil
} = require('../controllers/authController');

const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/cadastro', cadastrar);
router.post('/login', login);
router.get('/me', authMiddleware, perfil);

module.exports = router;