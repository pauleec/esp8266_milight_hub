import { tailwindPlugin } from 'esbuild-plugin-tailwindcss';
import esbuild from 'esbuild';
import path from 'node:path';

await esbuild.build({
  entryPoints: ['src/index.tsx'],
  bundle: true,
  outfile: 'dist/build/bundle.js',
  minify: true,
  legalComments: 'none',
  drop: ['debugger'],
  pure: ['console.log', 'console.debug'],
  target: 'es2020',
  sourcemap: false,
  alias: {
    'zod': path.resolve('lib/tiny-zod.ts'),
    '@zodios/core': path.resolve('lib/tiny-zodios.ts'),
    'axios': path.resolve('lib/tiny-axios.ts'),
    'tailwind-merge': path.resolve('lib/tiny-twmerge.ts'),
    'react-use-websocket': path.resolve('lib/tiny-ws.ts'),
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: {
    '.tsx': 'tsx',
  },
  plugins: [tailwindPlugin()],
});
