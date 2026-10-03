const express = require('express');
const { cadastro, login, me } = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/cadastro', cadastro);
router.post('/login', login);
router.get('/me', authMiddleware, me);

module.exports = router;