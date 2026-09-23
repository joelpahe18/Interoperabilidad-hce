module.exports = {
  apps: [
    {
      name: 'ihce-api',
      script: 'dist/main.js',
      instances: process.env.PM2_INSTANCES || 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      pmx: false,
      automation: false,
      trace: false,
      env: {
        NODE_ENV: 'production',
        PM2_DISCRETE_MODE: 'true',
      },
      env_development: {
        NODE_ENV: 'development',
        PM2_DISCRETE_MODE: 'true',
      },
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: './logs/pm2-error.log',
      out_file: './logs/pm2-out.log',
      merge_logs: true,
    },
  ],
};
