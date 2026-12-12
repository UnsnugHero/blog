import express from 'express';
const app = express();
const port = 3000;

app.get('/', (req, res) => {
  res.send('Hello World!');
});

app.get('/debug-headers', (req, res) => {
  res.json({
    host: req.headers.host,
    proto: req.headers['x-forwarded-proto'],
    forwardedFor: req.headers['x-forwarded-for'],
  });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})