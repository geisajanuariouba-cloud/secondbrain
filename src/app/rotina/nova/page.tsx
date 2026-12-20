"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, BookOpen, Briefcase, CalendarDays, ChevronLeft, ChevronRight, CircleCheck, CircleDot, Clock3, Dumbbell, Film, GraduationCap, Languages, Plane, ShoppingBag, Sparkles, Target, Utensils, Wallet } from "lucide-react";
import { todayLocalISO } from "@/lib/date-utils";
import { routineSnapshot, type Entry, type Snapshot } from "./model";
import styles from "./rotina.module.css";

const areas = [
  { name:"Trabalho", href:"/trabalho", icon:Briefcase },
  { name:"Estudos", href:"/estudos", icon:GraduationCap },
  { name:"Inglês", href:"/estudos", icon:Languages },
  { name:"Leitura", href:"/livros", icon:BookOpen },
  { name:"Hobbies", href:"/hobbies", icon:Sparkles },
  { name:"Alimentação", href:"/alimentacao", icon:Utensils },
  { name:"Treino", href:"/academia", icon:Dumbbell },
  { name:"Filmes e séries", href:"/hobbies", icon:Film },
  { name:"Compras", href:"/compras", icon:ShoppingBag },
  { name:"Viagens", href:"/compras", icon:Plane },
  { name:"Financeiro", href:"/financeiro", icon:Wallet },
  { name:"Metas", href:"/metas", icon:Target },
  { name:"Self care", href:"/self-care", icon:Sparkles },
];
const empty: Snapshot = {schedule:[],records:[],open:[]};
function shift(iso: string, delta: number) {
  const d = new Date(iso+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()+delta); return d.toISOString().slice(0,10);
}
function read(key: string) {
  try { const v=localStorage.getItem(key);return v===null?null:JSON.parse(v) as unknown; } catch { return null; }
}
function Row({entry}: {entry: Entry}) {
  const Icon = areas.find(x => x.name===entry.area)?.icon ?? Clock3;
  return <li>
    <Link href={entry.href} className={styles.row}>
      <span className={styles.rowIcon}><Icon size={18} aria-hidden /></span>
      <span className={styles.rowText}><strong>{entry.title}</strong><small>{entry.area}{entry.detail && " · "+entry.detail}</small></span>
      <span className={styles.rowWhen}>{entry.pastDue ? "Vencido" : entry.when || (entry.done ? "Registrado" : "Sem horário")}</span>
      {entry.done ? <CircleCheck size={16} aria-label="Concluído" /> : <ArrowUpRight size={16} aria-hidden />}
    </Link>
  </li>;
}

export default function NovaRotina() {
  const [today, setToday] = useState("");
  const [date, setDate] = useState("");
  const [filter, setFilter] = useState("Tudo");
  const [state, setState] = useState<Snapshot>(empty);
  useEffect(() => {
    const t=todayLocalISO();
    setToday(t);setDate(t);
  }, []);
  useEffect(() => {
    if (!date || !today) return;
    const update=()=>setState(routineSnapshot(date,today,read));
    update();
    window.addEventListener("focus",update);
    window.addEventListener("storage",update);
    return () => { window.removeEventListener("focus",update);window.removeEventListener("storage",update); };
  },[date,today]);

  const items=(entries: Entry[])=>entries.filter(x=>filter==="Tudo"||x.area===filter);
  const dates=date ? Array.from({length:7},(_,i)=>shift(date,i-3)) : [];
  const display=date?new Intl.DateTimeFormat("pt-BR",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z")):"";
  const todayView=date===today;
  return <div className={styles.shell}>
    <header className={styles.head}>
      <div><p className="sb-eyebrow">Second Brain / Rotina</p><h1 className="sb-display">{todayView ? "Meu dia" : "Minha agenda"}</h1>
      <p className={styles.intro}>O que tem data primeiro. O que é flexível fica à mão, sem virar uma obrigação.</p></div>
      <Link className={styles.subtle} href="/rotina">Abrir rotina original <ArrowUpRight size={15}/></Link>
    </header>
    <section className={styles.datePanel} aria-label="Escolher dia">
      <div className={styles.dateTop}><p><CalendarDays size={17}/><strong>{display}</strong></p><div>
        <button type="button" disabled={!date} aria-label="Dia anterior" onClick={()=>setDate(shift(date,-1))}><ChevronLeft size={17}/></button>
        <button type="button" disabled={!today} onClick={()=>setDate(today)}>Hoje</button>
        <button type="button" disabled={!date} aria-label="Dia seguinte" onClick={()=>setDate(shift(date,1))}><ChevronRight size={17}/></button>
      </div></div>
      <div className={styles.days}>{dates.map(d=>{const at=new Date(d+"T12:00:00Z");return <button key={d} type="button" aria-pressed={date===d} aria-label={new Intl.DateTimeFormat("pt-BR",{dateStyle:"full",timeZone:"UTC"}).format(at)} onClick={()=>setDate(d)}><span>{new Intl.DateTimeFormat("pt-BR",{weekday:"short",timeZone:"UTC"}).format(at)}</span><strong>{at.getUTCDate()}</strong></button>})}</div>
      <label className={styles.dateLabel}>Pular para <input type="date" aria-label="Escolher data" value={date} onChange={e=>e.target.value && setDate(e.target.value)}/></label>
    </section>
    <div className={styles.grid}>
      <section className={styles.stream} aria-label="Plano do dia">
        <div className={styles.sectionTitle}><div><p className="sb-eyebrow">01 / Plano</p><h2>O que tem data</h2></div><ArrowDownRight size={22} aria-hidden/></div>
        <div className={styles.filters} aria-label="Filtrar por área">{["Tudo",...Array.from(new Set([...state.schedule,...state.open,...state.records].map(x=>x.area)))].map(area=><button type="button" key={area} aria-pressed={filter===area} onClick={()=>setFilter(area)}>{area}</button>)}{filter!=="Tudo" && ![...state.schedule,...state.open,...state.records].some(x=>x.area===filter)&&<button type="button" aria-pressed={true} onClick={()=>setFilter("Tudo")}>{filter} · Limpar</button>}</div>
        {items(state.schedule).length ? <ul className={styles.entries}>{items(state.schedule).map(entry=><Row key={entry.id} entry={entry}/>)}</ul> :
          <p className={styles.empty}>{date ? "Nada com data nessa seleção nos módulos do Second Brain." : "Carregando seu dia…"}</p>}
        {todayView && <><div className={styles.subTitle}><CircleDot size={18}/><h3>Sem horário marcado</h3></div>
          {items(state.open).length ? <ul className={styles.entries}>{items(state.open).map(entry=><Row key={entry.id} entry={entry}/>)}</ul> : <p className={styles.empty}>Sem itens em andamento nessa seleção.</p>}</>}
        <div className={styles.subTitle}><CircleCheck size={18}/><h3>Já registrado</h3></div>
        {items(state.records).length ? <ul className={styles.entries}>{items(state.records).map(entry=><Row key={entry.id} entry={entry}/>)}</ul> : <p className={styles.empty}>Nenhum registro encontrado nessa seleção.</p>}
      </section>
      <aside className={styles.sources} aria-label="Fontes e atalhos">
        <p className="sb-eyebrow">02 / Áreas</p><h2>Onde tudo começa</h2>
        <p className={styles.sourceNote}>Abra a área pra registrar ou editar no lugar certo. Não precisa copiar pra Rotina.</p>
        <nav className={styles.areaGrid} aria-label="Áreas da rotina">{areas.map(({name,href,icon:Icon})=><Link href={href} key={name}><Icon size={18} aria-hidden/><span>{name}</span><ArrowUpRight size={13} aria-hidden/></Link>)}</nav>
        <div className={styles.connections}><p className="sb-eyebrow">03 / Conexões</p><h3>O que esta versão lê</h3><p>Já lê registros dos módulos do Second Brain. Google Agenda, Lavige e outros apps ainda não alimentam esta tela.</p></div>
      </aside>
    </div>
  </div>;
}
