// Same-origin preview of the production build (as the Docker image: /api and /socket.io proxied to the API).
export default {
  root: 'D:/HMI_Project_Usama/ProAct',
  preview: {
    port: 8071,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:4004', changeOrigin: false },
      '/socket.io': { target: 'http://localhost:4004', ws: true },
    },
  },
};
