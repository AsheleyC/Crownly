const express = require('express');
const { resumo } = require('../controllers/insightController');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/resumo', authMiddleware, resumo);

module.exports = router;