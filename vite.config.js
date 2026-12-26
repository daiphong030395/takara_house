import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  build: {
    rolldownOptions: {
      input: {
        storefront: `${root}index.html`,
        admin: `${root}admin.html`,
      },
    },
  },
});
