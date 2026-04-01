const express = require('express');
const { listClients, createClient } = require('./clients.controller');
const authMiddleware = require('../../middlewares/authMiddleware');

const router = express.Router();

router.get('/', authMiddleware, listClients);
router.post('/', authMiddleware, createClient);

module.exports = router;
