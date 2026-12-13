const http = require('http');
const { Server } = require('socket.io');

const config = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const registerChatSocket = require('./sockets/chatSocket');

async function start() {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET is not set. Copy server/.env.example to server/.env first.');
  }
  if (config.isProd && config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production.');
  }

  await connectDB();

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: config.clientOrigins, credentials: true },
  });

  app.set('io', io); // controllers reach Socket.IO through req.app.get('io')
  registerChatSocket(io);

  server.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
    console.log(`Accepting browser requests from: ${config.clientOrigins.join(', ')}`);
  });

  const shutdown = () => {
    console.log('Shutting down...');
    io.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
