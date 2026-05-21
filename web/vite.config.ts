import { defineConfig } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';
import { resolve } from 'node:path';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
	plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
	resolve: {
		alias: {
			eel: resolve('./src/eel.ts'),
		},
	},
	build: {
		sourcemap: true,
		minify: mode !== 'development',
		rolldownOptions: {
			external: ['/eel.js'],
		},
	},
	css: {
		devSourcemap: true,
		postcss: {
			map: {
				inline: false,
				annotation: true,
				sourcesContent: true,
			},
		},
	},
}));
