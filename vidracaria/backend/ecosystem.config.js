module.exports = {
  apps: [
    {
      name: 'vidracaria-backend',
      script: './dist/index.js',
      instances: 2, // Cluster mode com 2 instâncias
      exec_mode: 'cluster',
      max_memory_restart: '500M',
      // Não queremos que o PM2 duplique o formato de log do Winston
      // Então apenas fazemos merge_logs e jogamos o output padrão para o console
      // Winston já vai capturar e formatar em JSON
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      env_production: {
        NODE_ENV: 'production',
      },
    },
  ],
};
