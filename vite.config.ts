import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// base: './' — відносні шляхи, щоб сайт працював і на GitHub Pages
// (адреса виду .../The-Languag-e-Issue/), і локально.
export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});
