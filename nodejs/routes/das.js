const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const {
  getCurrentCompetencia,
  createDasIssue,
  listDasIssues,
  getDasIssueById,
  reprocessDasIssue
} = require('../services/dasService');

const router = express.Router();

router.get('/issues', authMiddleware, async (req, res) => {
  try {
    const { clientId, status, competencia } = req.query;

    const data = await listDasIssues({
      clientId,
      status,
      competencia
    });

    return res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Erro ao listar DAS:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao listar DAS'
    });
  }
});

router.get('/issues/:id', authMiddleware, async (req, res) => {
  try {
    const issue = await getDasIssueById(req.params.id);

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: 'Emissão não encontrada'
      });
    }

    return res.json({
      success: true,
      data: issue
    });
  } catch (error) {
    console.error('Erro ao buscar emissão:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao buscar emissão'
    });
  }
});

router.post('/issue', authMiddleware, async (req, res) => {
  try {
    const { client_id, competencia } = req.body;

    if (!client_id) {
      return res.status(400).json({
        success: false,
        message: 'client_id é obrigatório'
      });
    }

    const data = await createDasIssue({
      clientId: client_id,
      competencia: competencia || getCurrentCompetencia(),
      createdByUserId: req.user.id
    });

    return res.status(201).json({
      success: true,
      message: 'DAS emitida com sucesso',
      data
    });
  } catch (error) {
    console.error('Erro ao emitir DAS:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Erro ao emitir DAS'
    });
  }
});

router.post('/issue-batch', authMiddleware, async (req, res) => {
  try {
    const { client_ids = [], competencia } = req.body;

    if (!Array.isArray(client_ids) || !client_ids.length) {
      return res.status(400).json({
        success: false,
        message: 'client_ids deve ser um array com pelo menos um cliente'
      });
    }

    const results = [];

    for (const clientId of client_ids) {
      try {
        const data = await createDasIssue({
          clientId,
          competencia: competencia || getCurrentCompetencia(),
          createdByUserId: req.user.id
        });

        results.push({
          client_id: clientId,
          success: true,
          data
        });
      } catch (error) {
        results.push({
          client_id: clientId,
          success: false,
          message: error.message
        });
      }
    }

    return res.json({
      success: true,
      message: 'Processamento em lote concluído',
      data: results
    });
  } catch (error) {
    console.error('Erro ao emitir DAS em lote:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao emitir DAS em lote'
    });
  }
});

router.post('/issues/:id/reprocess', authMiddleware, async (req, res) => {
  try {
    const data = await reprocessDasIssue({
      id: req.params.id,
      userId: req.user.id
    });

    return res.json({
      success: true,
      message: 'Emissão reprocessada com sucesso',
      data
    });
  } catch (error) {
    console.error('Erro ao reprocessar emissão:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Erro ao reprocessar emissão'
    });
  }
});

module.exports = router;