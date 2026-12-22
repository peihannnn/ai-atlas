import { mount } from 'svelte'
import App from './App.svelte'
import './app.css'

// The page draws at once. The companies, then their evidence, arrive behind it.
const load = (f) => fetch(`./data/${f}`).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json() })
mount(App, { target: document.getElementById('app'), props: { loading: { data: load('atlas.json'), evidence: load('evidence.json') } } })
