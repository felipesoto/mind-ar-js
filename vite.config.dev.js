import {defineConfig} from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import {buildAll, createModuleConfig} from './vite.config.shared.js';

const options = {mode: 'development', outDir: 'dist-dev', sourcemap: 'inline', minify: false};

export default defineConfig(async ({command}) => {
  if (command === 'build') {
    await buildAll(options);
  }
  return {
    ...createModuleConfig({
      ...options,
      // camera access requires a secure context: the dev server runs on https with a self-signed certificate
      plugins: command === 'serve' ? [basicSsl()] : [],
    }),
    assetsInclude: '**/*.html',
  };
});
