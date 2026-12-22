import { mount } from 'svelte'
import App from './App.svelte'
import './app.css'

const target = document.getElementById('app')
const load = (f) => fetch(`./data/${f}`).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json() })
try {
  const [data, evidence] = await Promise.all([load('atlas.json'), load('evidence.json')])
  target.replaceChildren()
  mount(App, { target, props: { data, evidence } })
} catch (error) {
  console.error(error)
  target.textContent = 'The company data could not be loaded. Check your connection and reload the page.'
}
