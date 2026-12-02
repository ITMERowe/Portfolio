import { resolve } from 'node:path';

// Each page is its own HTML entry; only pages that need three.js import it.
export default {
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        coscard: resolve(import.meta.dirname, 'coscard/index.html'),
        typr: resolve(import.meta.dirname, 'typr/index.html'),
        cntr: resolve(import.meta.dirname, 'cntr/index.html'),
        lib: resolve(import.meta.dirname, 'lib/index.html'),
        home: resolve(import.meta.dirname, 'home/index.html'),
        work: resolve(import.meta.dirname, 'work/index.html'),
      },
    },
  },
};
