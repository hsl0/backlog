import { defineConfig } from 'vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import babel from '@rolldown/plugin-babel';

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
	plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
	server: {
		proxy: {
			'/api': {
				target: 'http://127.0.0.1:8000',
				rewrite: (path) => path.replace(/^\/api/, ''),
			},
		},
	},
	build: {
		sourcemap: true,
		minify: mode !== 'development',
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
