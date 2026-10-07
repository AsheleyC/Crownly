const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { sincronizar } = require('../controllers/conquistaController');

const router = express.Router();

router.post('/sincronizar', authMiddleware, sincronizar);

module.exports = router;