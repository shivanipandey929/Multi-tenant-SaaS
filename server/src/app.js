const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const authRoutes = require('./auth/authRoutes');
const workspaceRoutes = require('./routes/workspace');
const projectRoutes = require('./routes/records');
const teamRoutes = require('./routes/team');
const settingsRoutes = require('./routes/settings');
const notificationsRoutes = require('./routes/notifications');
const internalRoutes = require('./routes/internal');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'ok',
      authMode: env.authMode,
      module: 'TenantOS Module 3 - Tenant Workspace & Data Management',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/workspace', workspaceRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/campaigns', projectRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/records', projectRoutes);
  app.use('/api/team', teamRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/internal', internalRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
