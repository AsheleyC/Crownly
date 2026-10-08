
const express = require('express');
const { listarGeneros, buscarPreferencias, salvarPreferencias } = require('../controllers/preferenciasController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/generos', listarGeneros);
router.get('/', authMiddleware, buscarPreferencias);
router.put('/', authMiddleware, salvarPreferencias);

module.exports = router;
