const express = require('express');
const multer = require('multer');

const authMiddleware = require('../middleware/authMiddleware');

const {
    buscarCatalogo,
    buscarIsbn,
    destaques,
    adicionar,
    sincronizarLivro
} = require('../controllers/livroController');

const {
    buscarDetalhes,
    salvarAparencia,
    restaurarAparencia,
    removerDaBiblioteca
} = require('../controllers/detalhesLivroController');

const {
    reconhecerCapa
} = require('../controllers/ocrLivroController');

const router = express.Router();

const uploadCapa = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    },

    fileFilter: (req, file, callback) => {
        const formatosPermitidos = [
            'image/jpeg',
            'image/png',
            'image/webp'
        ];

        if (!formatosPermitidos.includes(file.mimetype)) {
            return callback(
                new Error(
                    'Envie uma imagem JPG, PNG ou WEBP.'
                )
            );
        }

        callback(null, true);
    }
});

function receberImagemCapa(req, res, next) {
    uploadCapa.single('capa')(req, res, error => {
        if (!error) {
            return next();
        }

        if (error instanceof multer.MulterError) {
            if (error.code === 'LIMIT_FILE_SIZE') {
                return res.status(413).json({
                    mensagem:
                        'A imagem deve ter no máximo 5 MB.'
                });
            }

            return res.status(400).json({
                mensagem: 'Não foi possível receber a imagem.'
            });
        }

        return res.status(400).json({
            mensagem:
                error.message || 'Imagem inválida.'
        });
    });
}

// Rotas existentes
router.get('/destaques', authMiddleware, destaques);
router.get('/catalogo', authMiddleware, buscarCatalogo);
router.get('/isbn/:isbn', authMiddleware, buscarIsbn);

router.post(
    '/reconhecer-capa',
    authMiddleware,
    express.raw({
        type: [
            'image/jpeg',
            'image/png',
            'image/webp'
        ],
        limit: '5mb'
    }),
    reconhecerCapa
);

router.get(
    '/:id/detalhes',
    authMiddleware,
    buscarDetalhes
);

router.put(
    '/:id/aparencia',
    authMiddleware,
    salvarAparencia
);

router.delete(
    '/:id/aparencia/:tipo',
    authMiddleware,
    restaurarAparencia
);

router.post(
    '/:id/sincronizar',
    authMiddleware,
    sincronizarLivro
);

router.delete(
    '/:id/biblioteca',
    authMiddleware,
    removerDaBiblioteca
);

router.post('/', authMiddleware, adicionar);

module.exports = router;