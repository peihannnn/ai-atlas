<script>
  import { backs, fundedBy, otherTies } from './lib/atlas.js'
  let { atlas, node } = $props()

  const isCompany = $derived(node.kind === 'company')
  const funding = $derived(isCompany ? fundedBy(atlas, node.id) : backs(atlas, node.id))
  const others = $derived(otherTies(atlas, node.id))
  const host = (url) => new URL(url).hostname.replace(/^www\./, '')
  const otherEnd = (t) => atlas.byId.get(t.from === node.id ? t.to : t.from)
  const typeName = { acquisition: 'Acquisition', people: 'Shared founders', rival: 'Rival' }
</script>

<a class="back" href="#/">Back to overview</a>
<h2>{node.name}</h2>

{#if isCompany}
  <p>{node.known_for}</p>
  <dl>
    <div><dt>Latest round</dt><dd>{node.round}</dd></div>
    <div><dt>Raised</dt><dd class="big">{node.total}</dd></div>
    <div><dt>Valuation</dt><dd>{node.valuation}</dd></div>
    <div><dt>Date</dt><dd>{node.date}</dd></div>
  </dl>
  {#if node.note}<p class="quiet">{node.note}</p>{/if}
  <p class="quiet">
    {#if node.status === 'reported'}<strong>Reported by the press.</strong>{/if}
    <a href={node.source} target="_blank" rel="noreferrer">{host(node.source)}</a>
  </p>
{/if}

{#if funding.length}
  <h3>{isCompany ? `Funded by (${funding.length})` : `Backs (${funding.length})`}</h3>
  <ul class="rows">
    {#each funding as f (f.node.id)}
      <li>
        <a class="name" href="#/{f.node.kind}/{f.node.id}">{f.node.name}</a>
        {#each f.ties as t}
          <p class="quiet">
            {t.round}: {t.role[0].toLowerCase() + t.role.slice(1)}, {t.amount || 'amount undisclosed'}{t.status === 'reported' ? ', reported' : ''}
            <a href={t.source} target="_blank" rel="noreferrer" aria-label="Source: {host(t.source)}">{host(t.source)}</a>
          </p>
        {/each}
      </li>
    {/each}
  </ul>
{/if}

{#if others.length}
  <h3>Other ties</h3>
  <ul class="rows">
    {#each others as t}
      <li>
        <a class="name" href="#/{otherEnd(t).kind}/{otherEnd(t).id}">{otherEnd(t).name}</a>
        <p class="quiet">{typeName[t.type]}: {t.role}
          <a href={t.source} target="_blank" rel="noreferrer">{host(t.source)}</a></p>
      </li>
    {/each}
  </ul>
{/if}
