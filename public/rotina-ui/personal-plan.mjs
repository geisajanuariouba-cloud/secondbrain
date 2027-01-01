const dateKey = () => {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
let date = dateKey(), data = null, request = 0, saving = false;
const box = document.createElement("section");
box.className = "personal-plan-widget";
box.setAttribute("aria-label", "Metas pessoais do dia");
const linkStyle = document.createElement("link");
linkStyle.rel = "stylesheet";
linkStyle.href = "/rotina-ui/personal-plan.css?v=1";
document.head.append(linkStyle);
const anchor = document.querySelector(".columns");
if (anchor) anchor.before(box);

function render() {
  box.replaceChildren();
  if (!data?.plan || !data.tasks) { box.hidden = true; return; }
  box.hidden = false;
  const heading = document.createElement("div");
  heading.className = "ppw-heading";
  const title = document.createElement("strong");
  title.textContent = "Metas pessoais do dia";
  const link = document.createElement("a");
  link.href = "/metas?date=" + encodeURIComponent(date);
  link.target = "_top";
  link.textContent = "Ver planejamento";
  heading.append(title, link);
  box.append(heading);
  const count = document.createElement("small");
  count.textContent = data.tasks.filter(t => t.done).length + " de " + data.tasks.length + " ações concluídas";
  box.append(count);
  for (const task of data.tasks) {
    const row = document.createElement("label");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = task.done;
    check.disabled = saving;
    const text = document.createElement("span");
    text.textContent = task.title;
    row.append(check, text);
    check.addEventListener("change", async () => {
      if (saving) return;
      saving = true;
      const plan = structuredClone(data.plan);
      if (check.checked) plan.checks[task.id] = new Date().toISOString();
      else delete plan.checks[task.id];
      const revision = data.revision;
      render();
      try {
        const response = await fetch("/api/personal-plan", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan, revision }),
        });
        if (!response.ok) throw new Error("Não foi possível salvar. Confira o plano atualizado.");
      } catch (error) {
        const message = document.createElement("p");
        message.className = "ppw-error";
        message.setAttribute("role", "alert");
        message.textContent = error.message || "Sem conexão.";
        box.append(message);
      } finally {
        saving = false;
        await load();
      }
    });
    box.append(row);
  }
}
async function load() {
  const current = ++request;
  try {
    const response = await fetch("/api/personal-plan?date=" + encodeURIComponent(date), { cache: "no-store" });
    if (!response.ok) throw new Error("Não foi possível abrir as metas.");
    const result = await response.json();
    if (current !== request) return;
    data = result;
    render();
  } catch {
    if (current === request) box.hidden = true;
  }
}
window.addEventListener("personal-plan-date", event => {
  if (event.detail !== date && /^\d{4}-\d{2}-\d{2}$/.test(event.detail)) {
    date = event.detail;
    void load();
  }
});
window.addEventListener("focus", () => { if (!saving) void load(); });
void load();
