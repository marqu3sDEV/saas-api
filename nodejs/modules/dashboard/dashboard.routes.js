const express = require('express');
const { getSummary } = require('./dashboard.controller');
const authMiddleware = require('../../middlewares/authMiddleware');

const router = express.Router();

router.get('/summary', authMiddleware, getSummary);

module.exports = router;
