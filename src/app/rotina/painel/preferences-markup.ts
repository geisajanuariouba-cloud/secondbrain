export const preferencesMarkup = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Preferências da Rotina</title>
<link rel="stylesheet" href="/rotina-ui/preferences.css?v=17"></head>
<body><main class="preferences-home">
 <header><h1>Preferências da Rotina</h1><p>Ajuste seus horários, categorias e sons.</p></header>
 <form id="routinePrefs">
  <section class="settings-panel"><div class="settings-head"><span class="settings-icon" aria-hidden="true">◷</span><div><h2>Horários</h2><p>Usados quando você pede pra organizar as tarefas.</p></div></div>
   <div class="settings-grid"><label>Último horário do dia<input id="endPref" type="time" required></label><label>Duração padrão (min)<input id="durPref" type="number" min="5" max="180" required></label></div>
  </section>
  <section class="settings-panel"><div class="settings-head"><span class="settings-icon" aria-hidden="true">♩</span><div><h2>Sons</h2><p>Concluir, mover e fechar tarefas.</p></div></div>
   <div class="sound-controls"><label><input id="soundPref" type="checkbox" role="switch"> Sons da Rotina</label><button type="button" id="testSound" class="secondary">Testar som</button></div>
   <p id="soundStatus" role="status" class="feedback"></p>
  </section>
  <section class="settings-panel"><div class="settings-head"><span class="settings-icon" aria-hidden="true">◈</span><div><h2>Categorias e cores</h2><p>A cor vale pra todas as tarefas da categoria.</p></div><button type="button" class="secondary" id="categoryAdd" disabled>+ Categoria</button></div>
   <div id="categorySettings" class="settings-grid categories-grid"></div>
  </section>
  <div class="save-row"><p id="prefsStatus" role="status" aria-live="polite">Abrindo suas preferências…</p><button type="submit" id="savePrefs" class="primary" disabled>Salvar preferências</button></div>
 </form>
</main><script type="module" src="/rotina-ui/preferences.mjs?v=17"></script></body></html>`;
