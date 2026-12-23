<!--
  Settings in sections, a page each, as in Fundus and Prospekt (Folio's <ewo-sheet> and
  <ewo-settings-sections>): on a phone the sheet opens on the list of sections, each with its values in
  short, and a tap opens its page; from 720 px they are vertical tabs beside the chosen one.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import Check from '@lucide/svelte/icons/check';
  import Heart from '@lucide/svelte/icons/heart';
  import { formatClock, locale, t, tn } from '../lib/i18n/index.svelte';
  import { MAIN_ALLERGENS, allergenName } from '../lib/data/labels';
  import { startTab } from '../lib/tabs';
  import { app, OVERVIEW, shortName, tabOrder, tabsKept } from '../lib/state/app.svelte';
  import { filtersActive, resetFilters, settings } from '../lib/state/settings.svelte';
  import '../../vendor/ewo/elements/reorder.js';
  import '../../vendor/ewo/elements/settings-basics.js';
  import '../../vendor/ewo/elements/settings-sections.js';
  import '../../vendor/ewo/elements/sheet.js';
  import Toggle from './Toggle.svelte';

  /** Someone with a mouse has a keyboard too; a phone has no use for the shortcuts. */
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // From 720 px Folio's sheet is a card with a footer; below that, what's in the footer goes under the list.
  const cardQuery = matchMedia('(min-width: 720px)');
  let card = $state(cardQuery.matches);
  $effect(() => {
    const change = (event: MediaQueryListEvent) => (card = event.matches);
    cardQuery.addEventListener('change', change);
    return () => cardQuery.removeEventListener('change', change);
  });

  // The content stays until the sheet's `close`, which comes after its exit animation.
  let shown = $state(false);
  /** The section it opens on: the filters from the menu's button, else none (the list; General in a card). */
  let start = $state('');
  $effect(() => {
    const open = app.settings;
    if (!open) return;
    untrack(() => {
      start = open === 'filters' ? 'filters' : '';
      shown = true;
    });
  });

  const close = () => (app.settings = false);
  // Only this sheet's own events: the feedback form opens a sheet of its own inside it.
  const own = (event: Event) => event.target === event.currentTarget;

  const order = $derived(tabOrder());
  const kept = $derived(tabsKept());
  const tabName = (id: number) => (id === OVERVIEW ? t('overview.tab') : shortName(app.doc?.outlets.find((o) => o.id === id)?.name ?? ''));
  const showTab = (id: number, on: boolean) => {
    const rest = settings.hiddenTabs.filter((tab) => tab !== id);
    settings.hiddenTabs = on ? rest : [...rest, id];
  };
  const startValue = $derived(settings.startOutlet === 'last' ? 'last' : String(startTab(settings.startOutlet, order, settings.hiddenTabs, OVERVIEW)));

  function toggleAllergen(code: string) {
    settings.avoid = settings.avoid.includes(code) ? settings.avoid.filter((c) => c !== code) : [...settings.avoid, code];
  }

  // Each section's values in short, for the phone's list.
  const summary = $derived({
    general: [locale() === 'de' ? 'Deutsch' : 'English', t(`settings.${settings.theme}`), ...(settings.simple ? [t('settings.sum.simple')] : [])].join(' · '),
    tabs: kept.length === order.length ? t('settings.sum.allTabs', { n: order.length }) : t('settings.sum.tabs', { n: kept.length, of: order.length }),
    filters: [...(settings.noPork ? [t('filter.noPork')] : []), ...(settings.avoid.length ? [tn('settings.sum.allergens', settings.avoid.length)] : [])].join(' · ') || t('settings.sum.none'),
    favorites: settings.favorites.length ? String(settings.favorites.length) : t('settings.sum.none'),
  });

  const outletKeys = $derived(Math.min(9, kept.filter((id) => id !== OVERVIEW).length));
  const keys = $derived([
    { keys: ['←', '→'], label: t('settings.key.day') },
    { keys: ['t'], label: t('common.today') },
    { keys: ['0'], label: t('overview.tab') },
    ...(outletKeys ? [{ keys: [outletKeys > 1 ? `1–${outletKeys}` : '1'], label: t('settings.key.outlets') }] : []),
    { keys: ['/', '⌘K'], label: t('common.search') },
    { keys: ['f'], label: t('settings.filters') },
    { keys: [','], label: t('settings.title') },
    { keys: ['d'], label: t('settings.key.theme') },
  ]);
</script>

{#snippet source()}
  <p class="source">{t('settings.aboutText')}{#if app.doc}{` ${t('app.updated', { time: formatClock(app.doc.fetchedAt) })}.`}{/if}</p>
{/snippet}

<ewo-sheet class="settings" wide open={app.settings !== false} label={t('settings.title')} oncancel={(event) => own(event) && close()} onclose={(event) => own(event) && ((shown = false), close())}>
  <span slot="heading" class="heading">{t('settings.title')}</span>

  {#if shown}
    <ewo-settings-sections section={start}>
      <section data-section="general" data-name={t('settings.general')} data-summary={summary.general}>
        <!-- Language and Theme: the same rows, options and order in every app (Folio). -->
        <ewo-settings-basics
          language={settings.language}
          theme={settings.theme}
          onlanguage-change={(event) => (settings.language = event.detail.value)}
          ontheme-change={(event) => (settings.theme = event.detail.value)}
        ></ewo-settings-basics>
        <Toggle bind:checked={settings.simple} label={t('settings.simple')} hint={t('settings.simpleHint')} />
      </section>

      {#if order.length > 1}
        <section data-section="tabs" data-name={t('settings.tabs')} data-summary={summary.tabs}>
          <p class="hint">{t('settings.tabsHint')}</p>
          <ewo-reorder
            class="tabs"
            label={t('settings.tabs')}
            onchange={(event) => {
              // The switches in the rows send a `change` of their own through here.
              if (own(event)) settings.tabOrder = event.detail.order.map(Number);
            }}
          >
            {#each order as id (id)}
              {@const on = kept.includes(id)}
              <div class="tab" class:off={!on} data-key={id} data-label={tabName(id)}>
                <span class="name">{tabName(id)}</span>
                <!-- The bar keeps at least one. -->
                <ewo-switch aria-label={tabName(id)} checked={on} disabled={on && kept.length === 1} onchange={(event) => showTab(id, event.detail.checked)}></ewo-switch>
              </div>
            {/each}
          </ewo-reorder>
          <label class="row">
            <span class="text">
              <span class="name">{t('settings.start')}</span>
              <span class="hint">{t('settings.startHint')}</span>
            </span>
            <select
              class="field"
              value={startValue}
              onchange={(event) => {
                const value = event.currentTarget.value;
                settings.startOutlet = value === 'last' ? 'last' : Number(value);
              }}
            >
              <option value="last">{t('settings.startLast')}</option>
              {#each kept as id (id)}
                <option value={String(id)}>{tabName(id)}</option>
              {/each}
            </select>
          </label>
        </section>
      {/if}

      <section data-section="filters" data-name={t('settings.filters')} data-summary={summary.filters}>
        <Toggle bind:checked={settings.noPork} label={t('filter.noPork')} hint={t('settings.noPorkHint')} />
        <Toggle bind:checked={settings.hide} label={t('filter.hideMode')} hint={t('settings.hideHint')} />
        <div class="stack">
          <span class="text">
            <span class="name">{t('filter.allergens')}</span>
            <span class="hint">{t('filter.avoidHint')}</span>
          </span>
          <div class="grid" role="group" aria-label={t('filter.avoid')}>
            {#each MAIN_ALLERGENS as code (code)}
              {@const on = settings.avoid.includes(code)}
              <button class="opt" class:on aria-pressed={on} onclick={() => toggleAllergen(code)}>
                <span class="code tabular">{code}</span>
                <span class="opt-name">{allergenName(code, app.doc)}</span>
                <span class="tick" aria-hidden="true"><Check size={13} strokeWidth={2.6} /></span>
              </button>
            {/each}
          </div>
        </div>
        <button class="btn btn-soft wide" disabled={!filtersActive() && settings.diet === 'all'} onclick={resetFilters}>{t('settings.resetFilters')}</button>
      </section>

      <section data-section="favorites" data-name={t('settings.favorites')} data-summary={summary.favorites}>
        <Toggle bind:checked={settings.favoriteHint} label={t('settings.favoriteHint')} hint={t('settings.favoriteHintHint')} />
        <button
          class="btn btn-soft wide"
          onclick={() => {
            close();
            app.favorites = true;
          }}
        >
          <Heart size={15} />
          {t('settings.showFavorites')}
          {#if settings.favorites.length}<span class="count tabular">{settings.favorites.length}</span>{/if}
        </button>
      </section>

      {#if finePointer}
        <section data-section="keys" data-name={t('settings.keys')} data-summary="/ · , · Esc">
          <dl class="keys">
            {#each keys as { keys: caps, label } (label)}
              <div>
                <dt>{label}</dt>
                <dd>{#each caps as cap (cap)}<kbd class="kbd">{cap}</kbd>{/each}</dd>
              </div>
            {/each}
          </dl>
        </section>
      {/if}

      <!-- Bugs and ideas, to Dashboard; shows nothing until /_f has defined it. One in the page at a
           time: here on a phone, in the footer in a card. -->
      {#if !card}
        <div slot="below">
          <div class="feedback below"><ewo-feedback></ewo-feedback></div>
          {@render source()}
        </div>
      {/if}
    </ewo-settings-sections>
  {/if}

  {#if shown && card}
    <div slot="footer" class="footer">
      {@render source()}
      <span class="feedback"><ewo-feedback variant="button"></ewo-feedback></span>
    </div>
  {/if}
</ewo-sheet>

<style>
  .heading,
  .settings::part(page-title) {
    font-family: var(--font-display);
    font-size: 26px;
    font-weight: 480;
    letter-spacing: -0.02em;
    line-height: 1.2;
  }

  /* As tall as a page's title with its line, so the sheet keeps its height from list to page. */
  @media (max-width: 719px) {
    .heading {
      display: grid;
      align-items: center;
      min-height: 50px;
    }
  }

  ewo-settings-sections::part(rows),
  ewo-settings-sections::part(page) {
    border-top: 1px solid var(--line);
  }
  ewo-settings-sections::part(row):focus-visible {
    outline: 2px solid var(--fg);
    outline-offset: 5px;
    border-radius: 4px;
  }
  ewo-settings-sections::part(name) {
    font-weight: 500;
  }
  ewo-settings-sections::part(tab) {
    font-size: 14px;
    font-weight: 500;
  }
  ewo-settings-sections::part(pane-heading) {
    border-bottom: 1px solid var(--line);
    font-family: var(--font-mono);
    font-size: 11.5px;
    font-weight: 500;
    color: var(--fg-3);
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 18px 0 22px;
  }

  .tabs {
    margin: -8px 0 0 -4px;
    --ewo-reorder-pad: 7px 0;
  }
  .tab {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .tab .name {
    font-size: 15px;
    transition: color 180ms var(--ease);
  }
  .tab.off .name {
    color: var(--fg-3);
  }

  .keys {
    margin: 0;
  }
  .keys div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 8px 0;
    font-size: 14px;
  }
  .keys div + div {
    border-top: 1px solid var(--line);
  }
  .keys dd {
    display: flex;
    gap: 5px;
    margin: 0;
  }

  .source {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--fg-3);
  }
  .footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }
  .footer .feedback {
    flex: none;
  }
  .below {
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  .below + .source {
    padding: 14px 0 0;
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .name {
    font-size: 14px;
  }
  .hint {
    font-size: 12.5px;
    color: var(--fg-3);
    line-height: 1.45;
  }

  .field {
    flex: none;
    height: 36px;
    min-width: 150px;
    padding: 0 30px 0 12px;
    border-radius: 12px;
    border: 1px solid var(--line);
    background: var(--fill)
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none' stroke='%23888' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M1 1l4 4 4-4'/%3E%3C/svg%3E")
      no-repeat right 12px center;
    font-size: 13.5px;
    appearance: none;
    cursor: pointer;
  }
  .field:hover {
    border-color: var(--line-strong);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 6px;
  }
  .opt {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 42px;
    padding: 0 12px;
    border-radius: 13px;
    border: 1px solid var(--line);
    background: var(--fill);
    text-align: left;
    transition:
      background-color 180ms var(--ease),
      border-color 180ms var(--ease);
  }
  .opt:hover {
    border-color: var(--line-strong);
  }
  .code {
    width: 16px;
    font-size: 11px;
    color: var(--fg-4);
  }
  .opt-name {
    flex: 1;
    font-size: 13.5px;
    color: var(--fg-2);
  }
  .tick {
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    color: transparent;
    transition:
      background-color 180ms var(--ease),
      color 180ms var(--ease);
  }
  .opt.on {
    border-color: var(--line-strong);
    background: var(--fill-3);
  }
  .opt.on .opt-name {
    color: var(--fg);
  }
  .opt.on .tick {
    background: var(--invert);
    border-color: transparent;
    color: var(--invert-ink);
  }

  .feedback:has(ewo-feedback:not(:defined)) {
    display: none;
  }

  .wide {
    width: 100%;
    height: 42px;
  }
  .count {
    font-size: 12px;
    color: var(--fg-3);
  }

  @media (max-width: 480px) {
    .row {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }
    .field {
      width: 100%;
    }
  }
</style>
