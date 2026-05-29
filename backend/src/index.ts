import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import { config, isProd } from './config';
import { errorHandler, notFound } from './middleware/error';
import authRouter from './routes/auth';
import projectsRouter from './routes/projects';
import adminRouter from './routes/admin';

const app = express();

app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: config.cors.origin || 'http://localhost:3001',
    credentials: true,
  })
);
app.use(express.json({ limit: '256kb' }));
app.use(cookieParser());

if (!isProd) {
  app.use(morgan('dev'));
}

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests, slow down.' },
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api/auth', authLimiter, authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/admin', adminRouter);

app.use(notFound);
app.use(errorHandler);

const server = app.listen(config.port, () => {
  console.log(`api listening on :${config.port} (${config.nodeEnv})`);
});

function shutdown(signal: string) {
  console.log(`\n${signal} received, closing server...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
