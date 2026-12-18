import path from 'path';
import express from 'express';
import publicRoutes from './routes/public.js';

const app = express();

// Absolute views path, whatever folder the app starts from (decisions.md D2)
app.set('view engine', 'ejs');
app.set('views', path.join(import.meta.dirname, 'views'));

// Trust exactly one proxy hop: NGINX (decisions.md D9)
app.set('trust proxy', 1);

app.use(publicRoutes);

// Anything unmatched is a basic 404 (decisions.md D18)
app.use((req, res) => {
  res.status(404).render('404');
});

export default app;
