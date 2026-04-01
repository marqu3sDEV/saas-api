const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const dashboardRoutes = require('./routes/dashboard');
const userRoutes = require('./routes/users');
const clientRoutes = require('./routes/clients');
const dasRoutes = require('./routes/das');

const app = express();

app.use((req, res, next) => {
  console.log(
    'METHOD:',
    req.method,
    'URL:',
    req.url,
    'ORIGIN:',
    req.headers.origin || 'sem origin'
  );
  next();
});

app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: false,
  optionsSuccessStatus: 204
}));

app.options('*', cors());

app.use(express.json());

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'API RM Assessoria | Gestão MEI online'
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is healthy'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/users', userRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/das', dasRoutes);

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: 'Recurso não encontrado'
  });
});

app.use((err, req, res, next) => {
  console.error('Erro na aplicação:', err);
  return res.status(500).json({
    success: false,
    message: 'Erro interno do servidor'
  });
});

module.exports = app;