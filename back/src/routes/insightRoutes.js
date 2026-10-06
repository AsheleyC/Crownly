const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { resumo, sessoes } = require('../controllers/insightController');

const router = express.Router();

router.get('/resumo', authMiddleware, resumo);
router.get('/sessoes', authMiddleware, sessoes);

module.exports = router;