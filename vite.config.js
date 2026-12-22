import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// Relative base: works at username.github.io/ai-atlas/ and on localhost.
export default defineConfig({ base: './', plugins: [svelte()] })
