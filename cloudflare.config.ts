import { bindings, defineConfig } from '@cloudflare/config';

export default defineConfig({
	worker: {
		name: 'barking-note',
		compatibilityDate: '2026-12-01',
		env: {
			DB: bindings.d1({
				name: 'barking-note-db'
			})
		}
	}
});
