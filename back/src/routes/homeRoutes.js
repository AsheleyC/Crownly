const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { resumo } = require('../controllers/homeController');

const router = express.Router();

router.get('/resumo', authMiddleware, resumo);

module.exports = router;