type Row = Record<string, unknown>;
export type Entry = { id: string; title: string; detail: string; area: string; href: string; when?: string; done: boolean; pastDue?: boolean };
export type Snapshot = { schedule: Entry[]; records: Entry[]; open: Entry[] };
type Read = (key: string) => unknown;
const list = (x: unknown): Row[] => Array.isArray(x) ? x.filter((i): i is Row => !!i && typeof i === "object" && !Array.isArray(i)) : [];
const obj = (x: unknown): Row => x && typeof x === "object" && !Array.isArray(x) ? x as Row : {};
const str = (x: unknown) => typeof x === "string" ? x : "";
const validDate = (x: string) => /^\d{4}-\d{2}-\d{2}$/.test(x);
const period = { Manhã: "De manhã", Tarde: "À tarde", Noite: "À noite" } as const;

export function routineSnapshot(date: string, today: string, read: Read): Snapshot {
  const schedule: Entry[] = [];
  const records: Entry[] = [];
  const open: Entry[] = [];
  const put = (to: Entry[], key: string, rows: Row[], options: {
    title: string; area: string; href: string; choose?: (x: Row) => boolean;
    detail?: (x: Row) => string; when?: (x: Row) => string; done?: (x: Row) => boolean;
    pastDue?: (x: Row) => boolean;
  }) => rows.forEach((x, i) => {
    const title = str(x[options.title]);
    if (!title || options.choose && !options.choose(x)) return;
    to.push({ id: `${key}-${i}`, title, detail: options.detail?.(x) ?? "", area: options.area, href: options.href,
      when: options.when?.(x), done: options.done?.(x) ?? false, pastDue: options.pastDue?.(x) });
  });
  put(schedule, "extra", list(read(`rotina-extras-${date}`)), {
    title: "name", area: "Rotina", href: "/rotina", done: x => x.done === true,
    when: x => /^\d{2}:\d{2}$/.test(str(x.time)) ? str(x.time) : period[str(x.timeOfDay) as keyof typeof period] ?? "",
    detail: () => "Adicionado à rotina original",
  });
  const study = list(read(`study-tasks-${date}`));
  for (const english of [false, true]) put(schedule, english ? "english" : "study", study, {
    title: "topic", area: english ? "Inglês" : "Estudos", href: "/estudos",
    choose: x => (str(x.subject).toLocaleLowerCase("pt-BR") === "inglês") === english,
    done: x => x.done === true, detail: x => [str(x.subject),str(x.step)].filter(Boolean).join(" · "),
  });
  put(schedule, "work", list(read("trabalho-tarefas")), {
    title: "name", area: "Trabalho", href: "/trabalho",
    choose: x => str(x.due) === date || date === today && validDate(str(x.due)) && str(x.due) < date && x.status !== "Concluída",
    pastDue: x => str(x.due) < date, done: x => x.status === "Concluída",
    detail: x => str(x.status),
  });
  put(schedule, "deadline", list(read("metas-data")), {
    title: "name", area: "Metas", href: "/metas", choose: x => str(x.deadline) === date,
    done: x => Number(x.target) > 0 && Number(x.current) >= Number(x.target),
    detail: () => "Prazo da meta",
  });
  const trips = list(read("compras-trips"));
  put(schedule, "trip-date", trips, { title: "destination", area: "Viagens", href: "/compras",
    choose: x => x.date === date && (x.status === "Confirmada" || x.status === "Planejando"),
    detail: x => str(x.status) });
  const train = list(read("academia-logs")).filter(x => x.date === date);
  put(records, "training", train, { title: "treino", area: "Treino", href: "/academia",
    detail: () => "Treino registrado", done: () => true });
  const record = (id: string, title: string, area: string, detail: string, href: string, entries = records) =>
    entries.push({ id, title, area, detail, href, done: entries === records });
  const meals = Object.values(obj(read(`alimentacao-log-${date}`))).filter(x => obj(x).done === true).length;
  if (meals) record("meals", (meals === 1 ? "1 refeição registrada" : `${meals} refeições registradas`), "Alimentação", "No módulo Alimentação", "/alimentacao");
  const water = Number(read(`agua-${date}`));
  if (Number.isFinite(water) && water > 0) record("water", water === 1 ? "1 copo registrado" : `${water} copos registrados`, "Alimentação", "Hidratação", "/agua");
  const skin = obj(read(`skincare-${date}`));
  for (const [k, label] of [["morning", "Manhã"], ["evening", "Noite"]]) {
    const n = Object.values(obj(skin[k])).filter(x => x === true).length;
    if (n) record(k, `Skincare · ${label.toLowerCase()}`, "Self care", n === 1 ? "1 passo registrado" : `${n} passos registrados`, "/self-care");
  }
  const tx = list(read("financeiro-transacoes")).filter(x => x.date === date).length;
  if (tx) record("tx", tx === 1 ? "1 lançamento" : `${tx} lançamentos`, "Financeiro", "No módulo Financeiro", "/financeiro");
  if (date === today) {
    put(open, "backlog", list(read("trabalho-tarefas")), {
      title: "name", area: "Trabalho", href: "/trabalho", choose: x => !str(x.due) && x.status !== "Concluída",
      detail: () => "Sem prazo no módulo Trabalho",
    });
    put(open, "books", list(read("livros-data")), { title: "title", area: "Leitura", href: "/livros",
      choose: x => x.status === "Lendo", detail: x => str(x.author) });
    const hobbies = obj(read("hobbies-data"));
    put(open, "hobbies", list(hobbies.projects), { title: "name", area: "Hobbies", href: "/hobbies",
      choose: x => x.status === "Ativo", detail: () => "Projeto ativo" });
    put(open, "watch", list(hobbies.watchlist), { title: "title", area: "Filmes e séries", href: "/hobbies",
      choose: x => x.status === "Assistindo" && ["Filme","Série","Anime","Documentário"].includes(str(x.type)), detail: x => str(x.type) });
    const shopping = list(read("compras-shopping-list")).filter(x => x.bought === false).length;
    if (shopping) record("shopping", shopping === 1 ? "1 item na lista" : `${shopping} itens na lista`, "Compras", "Sem horário no dia", "/compras", open);
    put(open, "trips", trips, { title: "destination", area: "Viagens", href: "/compras",
      choose: x => !validDate(str(x.date)) && (x.status === "Planejando" || x.status === "Confirmada"), detail: x => str(x.status) });
  }
  const rank = (k?: string) => k && /^\d{2}:\d{2}$/.test(k) ? k : k === "De manhã" ? "07:00" : k === "À tarde" ? "13:00" : k === "À noite" ? "19:00" : "99:99";
  schedule.sort((a,b) => Number(a.done) - Number(b.done) || Number(!!b.pastDue) - Number(!!a.pastDue) || rank(a.when).localeCompare(rank(b.when)));
  return { schedule, records, open };
}
