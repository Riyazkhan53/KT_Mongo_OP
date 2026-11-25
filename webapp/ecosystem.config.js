const path = require('path');
const base = __dirname;

module.exports = {
  apps: [
    {
      name: 'mongoop-server',
      script: path.join(base, 'server', 'index.js'),
      cwd: path.join(base, 'server'),
      env: {
        PORT: 4000
      },
      watch: false
    },
    {
      name: 'mongoop-client',
      script: path.join(base, 'client', 'node_modules', 'vite', 'bin', 'vite.js'),
      cwd: path.join(base, 'client'),
      args: '--host 0.0.0.0 --port 5000',
      env: {
        NODE_ENV: 'development'
      },
      watch: false
    }
  ]
};
