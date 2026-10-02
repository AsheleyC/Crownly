const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { listar } = require('../controllers/bibliotecaController');

const router = express.Router();

router.get('/', authMiddleware, listar);

module.exports = router;