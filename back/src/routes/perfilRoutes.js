const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { estatisticas, calendario } = require('../controllers/perfilController');

const router = express.Router();

router.get('/estatisticas', authMiddleware, estatisticas);
router.get('/calendario', authMiddleware, calendario);

module.exports = router;