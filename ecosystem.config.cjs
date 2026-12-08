module.exports = {
  apps: [
    {
      name: 'app',
      script: 'server.js',
      cwd: '/var/www/app',
      watch: false,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};