const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
// The personal template is stored server-side, never in public JS or Git.
// Return only the configured owner's template to that authenticated user.
export function wakeTemplateFor(userId: string, raw: string | undefined) {
  try {
    const config: unknown = JSON.parse(raw ?? "null");
    if (!record(config) || config.ownerId !== userId || !record(config.template)) return null;
    const {morning,evening}=config.template;
    if (!Array.isArray(morning)||morning.length!==6||!Array.isArray(evening)||evening.length!==4) return null;
    const all=[...morning,...evening];
    const valid=(s: unknown):s is {key:string;title:string;area:string;duration:number}=>record(s)&&
      typeof s.key==="string"&&/^[a-z0-9_-]{1,40}$/.test(s.key)&&
      typeof s.title==="string"&&s.title.trim().length>0&&s.title.length<=180&&
      typeof s.area==="string"&&s.area.trim().length>0&&s.area.length<=40&&
      Number.isInteger(s.duration)&&Number(s.duration)>=1&&Number(s.duration)<=180;
    if(!all.every(valid)||new Set(all.map(s=>s.key)).size!==10) return null;
    const items=all.map(({key,title,area,duration})=>({key,title,area,duration}));
    return {morning:items.slice(0,6),evening:items.slice(6)};
  } catch {return null;}
}
