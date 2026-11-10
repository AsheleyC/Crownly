const express = require('express');
const authMiddleware = require('../middleware/authMiddleware');
const { sincronizar } = require('../controllers/conquistaController');
const RecompensaController = require('../controllers/recompensaController');
const DecoracaoController = require('../controllers/decoracaoController');

const router = express.Router();

router.post(
    '/sincronizar',
    authMiddleware,
    sincronizar
);
router.get(
    '/loja',
    authMiddleware,
    RecompensaController.listar
);
router.post(
    '/loja/comprar',
    authMiddleware,
    RecompensaController.comprar
);
router.post(
    '/loja/equipar',
    authMiddleware,
    RecompensaController.equipar
);
router.get(
    '/decoracoes/:estanteId',
    authMiddleware,
    DecoracaoController.listar
);
router.post(
    '/decoracoes/:estanteId',
    authMiddleware,
    DecoracaoController.adicionar
);

// Movimentação das decorações
router.patch(
    '/decoracoes/:estanteId/unidades/:unidadeId',
    authMiddleware,
    DecoracaoController.moverUnidade
);
router.patch(
    '/decoracoes/:estanteId/unidades/:unidadeId/cor',
    authMiddleware,
    DecoracaoController.alterarCor
);
router.delete(
    '/decoracoes/:estanteId/unidades/:unidadeId',
    authMiddleware,
    DecoracaoController.removerUnidade
);
router.delete(
    '/decoracoes/:estanteId/:itemId',
    authMiddleware,
    DecoracaoController.remover
);

module.exports = router;