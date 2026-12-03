import {defineConfig} from 'vite'
import {buildAll, createModuleConfig} from './vite.config.shared.js';

const options = {mode: 'production', outDir: 'dist', suffix: '.prod'};

export default defineConfig(async ({command}) => {
  if (command === 'build') {
    await buildAll(options);
  }
  return createModuleConfig(options);
});
