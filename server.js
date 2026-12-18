import app from './app.js';

const port = Number(process.env.PORT) || 3000;

// Localhost only: NGINX is the public entry point (decisions.md D9)
app.listen(port, '127.0.0.1', () => {
  console.log(`Listening on http://localhost:${port}`);
});
