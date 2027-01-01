import { useEffect, useMemo, useState } from "react";
import { supabase, supabaseConfigured } from "./lib/supabase";
import type { Category, Mood, Opinion, OpinionRow, Reaction } from "./lib/types";

const STORAGE_KEY = "openred_opinions_v1";
const REACTIONS_KEY = "openred_reactions_v1";
const MINE_KEY = "openred_mine_v1";

const CATEGORY_META: Record<Category, { label: string; color: string; bg: string }> = {
  vida: { label: "Vida", color: "#b85c3c", bg: "#fdeee8" },
  sociedad: { label: "Sociedad", color: "#3d7a8c", bg: "#e8f3f6" },
  relaciones: { label: "Relaciones", color: "#a64d79", bg: "#f8ecf2" },
  trabajo: { label: "Trabajo", color: "#6b7c45", bg: "#f1f5e8" },
  tecnologia: { label: "Tecnología", color: "#4a6fa5", bg: "#ebf1f8" },
  otro: { label: "Otro", color: "#7a6a5a", bg: "#f3efe9" },
};

const MOOD_META: Record<Mood, { label: string; emoji: string }> = {
  honesta: { label: "Honesta", emoji: "◉" },
  duda: { label: "Duda", emoji: "?" },
  desahogo: { label: "Desahogo", emoji: "~" },
  idea: { label: "Idea", emoji: "✦" },
  gratitud: { label: "Gratitud", emoji: "❋" },
};

const SEED: Opinion[] = [
  { id: "s1", text: "A veces siento que todos fingen tener la vida resuelta en redes sociales, y eso nos hace sentir atrás cuando en realidad nadie sabe bien qué está haciendo.", category: "sociedad", mood: "honesta", createdAt: Date.now() - 1000 * 60 * 25, support: 24, relate: 41, care: 9, mine: false, userReaction: null },
  { id: "s2", text: "Trabajar duro no siempre te acerca a donde quieres. A veces también hay que aprender a descansar sin sentir culpa.", category: "trabajo", mood: "idea", createdAt: Date.now() - 1000 * 60 * 60 * 3, support: 38, relate: 19, care: 12, mine: false, userReaction: null },
  { id: "s3", text: "Me cuesta pedir ayuda porque no quiero molestar a nadie, pero sé que cargar todo solo me está pasando factura.", category: "vida", mood: "desahogo", createdAt: Date.now() - 1000 * 60 * 60 * 8, support: 17, relate: 56, care: 28, mine: false, userReaction: null },
  { id: "s4", text: "La tecnología nos conecta con gente lejana pero a veces nos desconecta de quien tenemos enfrente. Quisiera aprender a usarla sin que me use a mí.", category: "tecnologia", mood: "duda", createdAt: Date.now() - 1000 * 60 * 60 * 26, support: 31, relate: 22, care: 7, mine: false, userReaction: null },
  { id: "s5", text: "Hoy un extraño me sonrió en la calle y me cambió el día. Las cosas pequeñas sí importan.", category: "vida", mood: "gratitud", createdAt: Date.now() - 1000 * 60 * 60 * 48, support: 44, relate: 15, care: 33, mine: false, userReaction: null },
  { id: "s6", text: "Decir 'no' también es una forma de quererse. No tienes que estar disponible para todos todo el tiempo.", category: "relaciones", mood: "honesta", createdAt: Date.now() - 1000 * 60 * 60 * 72, support: 52, relate: 34, care: 11, mine: false, userReaction: null },
];

function uid() { return "o_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

function loadLocal<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); if (!raw) return fallback; return JSON.parse(raw) as T; } catch { return fallback; }
}
function saveLocal(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify(value)); }

function loadMineIds(): string[] { return loadLocal<string[]>(MINE_KEY, []); }
function saveMineIds(ids: string[]) { saveLocal(MINE_KEY, ids); }
function loadReactions(): Record<string, Reaction> { return loadLocal<Record<string, Reaction>>(REACTIONS_KEY, {}); }
function saveReactions(map: Record<string, Reaction>) { saveLocal(REACTIONS_KEY, map); }

function loadOpinions(): Opinion[] {
  const list = loadLocal<Opinion[]>(STORAGE_KEY, SEED);
  if (!Array.isArray(list) || list.length === 0) return SEED;
  return list;
}

function rowToOpinion(row: OpinionRow, mineIds: string[], reactions: Record<string, Reaction>): Opinion {
  return {
    id: row.id,
    text: row.text,
    category: row.category,
    mood: row.mood,
    createdAt: new Date(row.created_at).getTime(),
    support: row.support_count ?? 0,
    relate: row.relate_count ?? 0,
    care: row.care_count ?? 0,
    mine: mineIds.includes(row.id),
    userReaction: reactions[row.id] ?? null,
  };
}

function timeAgo(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "ahora";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ayer";
  if (d < 30) return `hace ${d} días`;
  const mo = Math.floor(d / 30);
  return mo === 1 ? "hace 1 mes" : `hace ${mo} meses`;
}

const MAX_CHARS = 280;

export default function App() {
  const [opinions, setOpinions] = useState<Opinion[]>(() => loadOpinions());
  const [text, setText] = useState("");
  const [category, setCategory] = useState<Category>("vida");
  const [mood, setMood] = useState<Mood>("honesta");
  const [filter, setFilter] = useState<"todas" | Category>("todas");
  const [sort, setSort] = useState<"recientes" | "apoyadas">("recientes");
  const [notice, setNotice] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [usingRemote, setUsingRemote] = useState(supabaseConfigured);

  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 2800); return () => clearTimeout(t); }, [notice]);

  // Persist local mode
  useEffect(() => { if (!usingRemote) saveLocal(STORAGE_KEY, opinions); }, [opinions, usingRemote]);

  // Load from Supabase
  useEffect(() => {
    if (!supabaseConfigured || !supabase) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("opinions")
        .select("id,text,category,mood,support_count,relate_count,care_count,created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (cancelled) return;
      if (error) {
        console.warn("Supabase load error, falling back to local:", error.message);
        setUsingRemote(false);
        setOpinions(loadOpinions());
        setNotice("Modo local: no se pudo conectar a Supabase.");
      } else {
        const mineIds = loadMineIds();
        const reactions = loadReactions();
        const mapped = (data as OpinionRow[]).map((r) => rowToOpinion(r, mineIds, reactions));
        setOpinions(mapped);
        setUsingRemote(true);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // Realtime subscription
  useEffect(() => {
    if (!usingRemote || !supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("openred-opinions")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "opinions" }, (payload) => {
        const row = payload.new as OpinionRow;
        const mineIds = loadMineIds();
        const reactions = loadReactions();
        setOpinions((prev) => {
          if (prev.some((o) => o.id === row.id)) return prev;
          return [rowToOpinion(row, mineIds, reactions), ...prev];
        });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "opinions" }, (payload) => {
        const row = payload.new as OpinionRow;
        setOpinions((prev) => prev.map((o) => o.id === row.id ? { ...o, support: row.support_count, relate: row.relate_count, care: row.care_count, text: row.text, category: row.category, mood: row.mood } : o));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "opinions" }, (payload) => {
        const old = payload.old as { id: string };
        setOpinions((prev) => prev.filter((o) => o.id !== old.id));
      })
      .subscribe();
    return () => { sb.removeChannel(channel); };
  }, [usingRemote]);

  const filtered = useMemo(() => {
    let list = filter === "todas" ? [...opinions] : opinions.filter((o) => o.category === filter);
    if (sort === "recientes") list.sort((a, b) => b.createdAt - a.createdAt);
    else list.sort((a, b) => (b.support + b.relate + b.care) - (a.support + a.relate + a.care) || b.createdAt - a.createdAt);
    return list;
  }, [opinions, filter, sort]);

  const stats = useMemo(() => {
    const total = opinions.length;
    const totalReactions = opinions.reduce((a, o) => a + o.support + o.relate + o.care, 0);
    return { total, totalReactions };
  }, [opinions]);

  async function publish() {
    const trimmed = text.trim();
    if (trimmed.length < 10) { setNotice("Escribe un poco más (mínimo 10 caracteres)."); return; }
    if (trimmed.length > MAX_CHARS) { setNotice("Tu opinión es muy larga. Máximo 280 caracteres."); return; }

    if (usingRemote && supabase) {
      const { data, error } = await supabase
        .from("opinions")
        .insert({ text: trimmed, category, mood })
        .select("id,text,category,mood,support_count,relate_count,care_count,created_at")
        .single();
      if (error) {
        setNotice("No se pudo publicar. Intenta de nuevo.");
        console.warn(error.message);
        return;
      }
      const row = data as OpinionRow;
      const mineIds = loadMineIds();
      mineIds.push(row.id);
      saveMineIds(mineIds);
      const op = rowToOpinion(row, mineIds, loadReactions());
      // add optimistically (realtime may also add; dedupe)
      setOpinions((prev) => prev.some((o) => o.id === op.id) ? prev : [op, ...prev]);
    } else {
      const op: Opinion = { id: uid(), text: trimmed, category, mood, createdAt: Date.now(), support: 0, relate: 0, care: 0, mine: true, userReaction: null };
      setOpinions((prev) => [op, ...prev]);
    }

    setText(""); setMood("honesta"); setCategory("vida"); setComposerOpen(false);
    setNotice("Tu opinión se publicó de forma anónima.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function react(id: string, kind: Reaction) {
    const current = opinions.find((o) => o.id === id);
    if (!current) return;
    const prevReaction = current.userReaction;
    const nextReaction: Reaction | null = prevReaction === kind ? null : kind;

    // optimistic
    setOpinions((prev) => prev.map((o) => {
      if (o.id !== id) return o;
      const next = { ...o };
      if (prevReaction) next[prevReaction] = Math.max(0, next[prevReaction] - 1);
      if (nextReaction) next[nextReaction] = next[nextReaction] + 1;
      next.userReaction = nextReaction;
      return next;
    }));

    const reactions = loadReactions();
    if (nextReaction) reactions[id] = nextReaction; else delete reactions[id];
    saveReactions(reactions);

    const sb = supabase;
    if (usingRemote && sb) {
      const { data, error } = await sb.rpc("react_to_opinion", {
        opinion_id: id,
        new_reaction: nextReaction,
        old_reaction: prevReaction,
      });
      if (error) {
        console.warn("reaction error", error.message);
        // revert
        setOpinions((prev) => prev.map((o) => {
          if (o.id !== id) return o;
          const next = { ...o };
          if (nextReaction) next[nextReaction] = Math.max(0, next[nextReaction] - 1);
          if (prevReaction) next[prevReaction] = next[prevReaction] + 1;
          next.userReaction = prevReaction;
          return next;
        }));
        const rev = loadReactions();
        if (prevReaction) rev[id] = prevReaction; else delete rev[id];
        saveReactions(rev);
        setNotice("No se pudo registrar la reacción.");
        return;
      }
      if (data) {
        const row = data as OpinionRow;
        setOpinions((prev) => prev.map((o) => o.id === id ? { ...o, support: row.support_count, relate: row.relate_count, care: row.care_count } : o));
      }
    }
  }

  async function removeMine(id: string) {
    if (usingRemote && supabase) {
      // No delete policy for anon by design; just hide locally for this user.
      const mineIds = loadMineIds().filter((x) => x !== id);
      saveMineIds(mineIds);
      setOpinions((prev) => prev.filter((o) => o.id !== id));
      setNotice("Se ocultó de tu vista. (Las publicaciones anónimas no se borran del muro público).");
      return;
    }
    setOpinions((prev) => prev.filter((o) => o.id !== id));
    setNotice("Tu opinión fue eliminada.");
  }

  const remaining = MAX_CHARS - text.length;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#f6ddd6] blur-3xl opacity-70" />
        <div className="absolute top-1/3 -left-20 h-64 w-64 rounded-full bg-[#e7efe2] blur-3xl opacity-70" />
        <div className="absolute bottom-0 right-1/4 h-56 w-56 rounded-full bg-[#f3e8d8] blur-3xl opacity-60" />
      </div>

      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral text-white shadow-soft">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6 7h12v8a2 2 0 0 1-2 2H9l-4 3v-3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M9 11h6M9 14h3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-bold tracking-tight text-ink">Open<span className="text-coral">Red</span></span>
                <span className="hidden rounded-full bg-sand px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#7a6a5a] sm:inline-block">beta</span>
              </div>
              <p className="hidden text-xs text-[#7a6a5a] sm:block">Opiniones anónimas, conversaciones reales</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium md:flex ${usingRemote ? "bg-[#eef6f1] text-[#2f7a5e]" : "bg-[#f8f1e8] text-[#8a6a3a]"}`}>
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${usingRemote ? "bg-[#3aa37a]" : "bg-[#d2a15a]"}`} />
              {usingRemote ? "Anónimo · en vivo" : "Anónimo · modo local"}
            </div>
            <button
              onClick={() => { setComposerOpen(true); setTimeout(() => document.getElementById("composer-text")?.focus(), 100); }}
              className="inline-flex items-center gap-2 rounded-full bg-coral px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-coralDark active:scale-[0.98]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
              <span>Opinar</span>
            </button>
          </div>
        </div>
      </header>

      {notice && (
        <div className="fixed left-1/2 top-20 z-50 -translate-x-1/2 animate-pop px-4">
          <div className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-lg">{notice}</div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
          <div className="min-w-0">
            <section className="mb-8 animate-fade-up">
              <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#eadfd2] bg-white/70 px-3 py-1 text-xs font-medium text-[#7a6a5a]">
                <span className="text-coral">●</span> Un espacio seguro para decir lo que piensas
              </p>
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
                Di lo que piensas.
                <span className="block text-coral">Sin filtros. Sin nombre.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5f5a54] sm:text-lg">
                OpenRed es un lugar para compartir opiniones de forma anónima. Sin perfiles, sin juicios, solo voces honestas.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-[#6a655f]">
                <div className="flex items-center gap-2">
                  <span className="font-display text-2xl font-bold text-ink">{stats.total}</span>
                  <span className="leading-tight">opiniones<br/>compartidas</span>
                </div>
                <div className="h-8 w-px bg-line" />
                <div className="flex items-center gap-2">
                  <span className="font-display text-2xl font-bold text-ink">{stats.totalReactions}</span>
                  <span className="leading-tight">reacciones<br/>de apoyo</span>
                </div>
                <div className="h-8 w-px bg-line hidden sm:block" />
                <p className="hidden text-xs text-[#8a827a] sm:block">Hecho en Guatemala 💙</p>
              </div>
            </section>

            <section className="mb-6 lg:hidden">
              {!composerOpen ? (
                <button
                  onClick={() => { setComposerOpen(true); setTimeout(() => document.getElementById("composer-text")?.focus(), 100); }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white/80 p-4 text-left text-[#8a827a] shadow-card transition hover:border-[#d8cdc0]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-[#9a8f84]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 20h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </span>
                  <span>¿Qué tienes en mente? Escríbelo de forma anónima...</span>
                </button>
              ) : (
                <ComposerCard text={text} setText={setText} category={category} setCategory={setCategory} mood={mood} setMood={setMood} remaining={remaining} onPublish={publish} onClose={() => setComposerOpen(false)} />
              )}
            </section>

            <section className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">El muro</h2>
                <p className="text-sm text-[#7a746d]">Lee, apoya y conecta con lo que otros sienten.</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[#7a746d]" htmlFor="sort">Ordenar</label>
                <select id="sort" value={sort} onChange={(e) => setSort(e.target.value as "recientes" | "apoyadas")} className="rounded-full border border-line bg-white px-3 py-1.5 text-sm text-ink">
                  <option value="recientes">Más recientes</option>
                  <option value="apoyadas">Más apoyadas</option>
                </select>
              </div>
            </section>

            <div className="mb-6 flex flex-wrap gap-2">
              <FilterPill active={filter === "todas"} onClick={() => setFilter("todas")} label="Todas" />
              {(Object.keys(CATEGORY_META) as Category[]).map((c) => (
                <FilterPill key={c} active={filter === c} onClick={() => setFilter(c)} label={CATEGORY_META[c].label} dot={CATEGORY_META[c].color} />
              ))}
            </div>

            <div className="space-y-4">
              {loading ? (
                <div className="rounded-2xl border border-line bg-white/70 px-6 py-12 text-center">
                  <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-[#eadfd5] border-t-coral" />
                  <p className="text-sm text-[#7a746d]">Cargando opiniones...</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">
                  <p className="font-display text-lg font-semibold text-ink">No hay opiniones aquí todavía</p>
                  <p className="mt-1 text-sm text-[#7a746d]">Sé la primera persona en compartir algo en esta categoría.</p>
                </div>
              ) : (
                filtered.map((op, i) => (
                  <article key={op.id} className="animate-fade-up rounded-2xl border border-line bg-white/90 p-5 shadow-card transition hover:shadow-soft" style={{ animationDelay: `${Math.min(i, 6) * 0.04}s` }}>
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sand text-[#8a7f73]">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.7"/></svg>
                        </span>
                        <span className="text-sm font-medium text-[#6f6963]">Anónimo</span>
                        <span className="text-[#cfc6bb]">·</span>
                        <span className="text-xs text-[#8a827a]">{timeAgo(op.createdAt)}</span>
                        {op.mine && <span className="rounded-full bg-[#f6eee8] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-coral">tuya</span>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold" style={{ color: CATEGORY_META[op.category].color, backgroundColor: CATEGORY_META[op.category].bg }}>
                          <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: CATEGORY_META[op.category].color }} />
                          {CATEGORY_META[op.category].label}
                        </span>
                      </div>
                    </div>

                    <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[#2a2a2a] sm:text-base">{op.text}</p>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#f0eae2] pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <ReactionBtn active={op.userReaction === "support"} onClick={() => react(op.id, "support")} label="Apoyo" count={op.support} icon={<HandIcon />} activeClass="bg-[#eef6f1] text-[#2f7a5e] border-[#cfe6d9]" />
                        <ReactionBtn active={op.userReaction === "relate"} onClick={() => react(op.id, "relate")} label="Me pasa" count={op.relate} icon={<HeartIcon />} activeClass="bg-[#fbefee] text-[#c45347] border-[#f2d6d2]" />
                        <ReactionBtn active={op.userReaction === "care"} onClick={() => react(op.id, "care")} label="Me importa" count={op.care} icon={<SparkIcon />} activeClass="bg-[#f6f2ea] text-[#8a6a2f] border-[#eadfca]" />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[#9a9289]" title="Tono"><span className="mr-1 text-[#b8aea3]">{MOOD_META[op.mood].emoji}</span>{MOOD_META[op.mood].label}</span>
                        {op.mine && <button onClick={() => removeMine(op.id)} className="text-[11px] text-[#a8a19a] underline decoration-transparent transition hover:text-coral hover:decoration-coral/40">{usingRemote ? "Ocultar" : "Eliminar"}</button>}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>

            <p className="mt-8 text-center text-xs text-[#a39b92]">
              Mostrando {filtered.length} {filtered.length === 1 ? "opinión" : "opiniones"}{filter !== "todas" ? ` en ${CATEGORY_META[filter].label.toLowerCase()}` : ""}.
            </p>
          </div>

          <aside className="space-y-5">
            <div className="hidden lg:block">
              <ComposerCard text={text} setText={setText} category={category} setCategory={setCategory} mood={mood} setMood={setMood} remaining={remaining} onPublish={publish} onClose={composerOpen ? () => setComposerOpen(false) : undefined} />
            </div>

            <div className="rounded-2xl border border-line bg-white/80 p-5 shadow-card">
              <h3 className="font-display text-base font-semibold text-ink">Cómo funciona</h3>
              <ul className="mt-4 space-y-3 text-sm text-[#5f5a54]">
                <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#fdeee8] font-display text-xs font-bold text-coral">1</span><span><span className="font-medium text-ink">Escribe</span> lo que piensas. No pedimos nombre, correo ni cuenta.</span></li>
                <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#fdeee8] font-display text-xs font-bold text-coral">2</span><span><span className="font-medium text-ink">Comparte</span> de forma anónima. Tu opinión se publica en el muro.</span></li>
                <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#fdeee8] font-display text-xs font-bold text-coral">3</span><span><span className="font-medium text-ink">Conecta</span> con otros a través de reacciones, sin discusiones tóxicas.</span></li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#eadfd5] bg-[#fbf6f1] p-5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white text-coral shadow-sm">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="m9 12 2 2 4-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-ink">Espacio seguro</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#6a625a]">Aquí no hay perfiles públicos ni seguidores. Comparte con respeto. Las opiniones son personales y anónimas.</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white/80 p-5 shadow-card">
              <h3 className="font-display text-base font-semibold text-ink">Sobre OpenRed</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#6a625a]">Un proyecto pequeño hecho con cariño para dar voz a lo que muchas veces nos guardamos.</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-[#7a746d]">
                <span className="inline-block h-2 w-2 rounded-full bg-[#4aa3df]" />
                Hecho en Guatemala
                <span className="text-[#cfc6bb]">•</span>
                <span>OpenRed</span>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 text-xs leading-relaxed ${usingRemote ? "border-[#d7e8dd] bg-[#f3f9f6] text-[#4f6a5d]" : "border-[#ecdcc8] bg-[#fbf7f1] text-[#7a6a58]"}`}>
              <p className="font-medium mb-1">{usingRemote ? "Conectado a Supabase" : "Modo local"}</p>
              <p>{usingRemote ? "Las opiniones se comparten en tiempo real entre todas las personas." : "Las opiniones se guardan solo en este navegador. Configura Supabase para hacer el muro público."}</p>
            </div>
          </aside>
        </div>
      </main>

      <footer className="border-t border-line/70 bg-white/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-[#7a746d] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-ink">Open<span className="text-coral">Red</span></span>
            <span className="text-[#cfc6bb]">·</span>
            <span>Opiniones anónimas</span>
          </div>
          <p className="text-xs text-[#9a9289]">Hecho con respeto en Guatemala 💙 · {new Date().getFullYear()}</p>
        </div>
      </footer>
    </div>
  );
}

function ComposerCard(props: { text: string; setText: (v: string) => void; category: Category; setCategory: (v: Category) => void; mood: Mood; setMood: (v: Mood) => void; remaining: number; onPublish: () => void; onClose?: () => void; }) {
  const { text, setText, category, setCategory, mood, setMood, remaining, onPublish, onClose } = props;
  const over = remaining < 0;
  const near = remaining <= 30 && remaining >= 0;
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-soft animate-fade-up">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">Comparte una opinión</h2>
          <p className="mt-0.5 text-xs text-[#7a746d]">Se publicará como <span className="font-medium text-[#5f5a54]">Anónimo</span>. Nadie sabrá quién eres.</p>
        </div>
        {onClose && (
          <button onClick={onClose} className="rounded-full p-1.5 text-[#8a827a] hover:bg-sand hover:text-ink" aria-label="Cerrar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
          </button>
        )}
      </div>

      <div className="rounded-xl border border-[#e9e1d8] bg-[#fcfaf7] focus-within:border-[#d8c9b8] focus-within:ring-2 focus-within:ring-[#f3e6dd]">
        <textarea id="composer-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="¿Qué opinas? Puede ser sobre la vida, el trabajo, la sociedad... lo que quieras." className="min-h-[130px] w-full rounded-xl bg-transparent px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-[#a8a19a] outline-none" maxLength={MAX_CHARS + 60} />
        <div className="flex items-center justify-between border-t border-[#eee6dc] px-4 py-2">
          <span className="text-[11px] text-[#9a9289]">Anónimo por defecto</span>
          <span className={`text-xs font-medium tabular-nums ${over ? "text-[#d14b3f]" : near ? "text-[#c47a2c]" : "text-[#9a9289]"}`}>{remaining}</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#6f6963]">Categoría</span>
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink">
            {(Object.keys(CATEGORY_META) as Category[]).map((c) => (<option key={c} value={c}>{CATEGORY_META[c].label}</option>))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#6f6963]">Tono</span>
          <select value={mood} onChange={(e) => setMood(e.target.value as Mood)} className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink">
            {(Object.keys(MOOD_META) as Mood[]).map((m) => (<option key={m} value={m}>{MOOD_META[m].emoji} {MOOD_META[m].label}</option>))}
          </select>
        </label>
      </div>

      <button onClick={onPublish} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-coral px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-coralDark active:scale-[0.99] disabled:opacity-60" disabled={text.trim().length === 0}>
        Publicar de forma anónima
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-5 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-[#9a9289]">Consejo: sé honesto, pero respetuoso. Lo que compartes puede hacer sentir a alguien menos solo.</p>
    </div>
  );
}

function FilterPill({ active, onClick, label, dot }: { active: boolean; onClick: () => void; label: string; dot?: string }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${active ? "border-ink bg-ink text-white" : "border-line bg-white/70 text-[#5f5a54] hover:border-[#d2c8bb] hover:bg-white"}`}>
      {dot && <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: active ? "#fff" : dot }} />}
      {label}
    </button>
  );
}

function ReactionBtn({ active, onClick, label, count, icon, activeClass }: { active: boolean; onClick: () => void; label: string; count: number; icon: React.ReactNode; activeClass: string; }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${active ? activeClass : "border-transparent bg-[#f8f5f1] text-[#6f6963] hover:bg-[#f1ece6]"}`} aria-pressed={active} title={label}>
      <span className="inline-flex">{icon}</span>
      <span>{label}</span>
      <span className={`tabular-nums ${active ? "" : "text-[#9a9289]"}`}>{count}</span>
    </button>
  );
}

function HandIcon() {
  return (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 11V5a1 1 0 0 1 2 0v6m0 0V4a1 1 0 1 1 2 0v7m0 0V5a1 1 0 1 1 2 0v6m0 0V8a1 1 0 1 1 2 0v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-4.6-3l-1.7-4A1.5 1.5 0 0 1 4.1 9H7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>);
}
function HeartIcon() {
  return (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.2A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>);
}
function SparkIcon() {
  return (<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/><path d="M18.5 15l.8 2 .2.5 2.5.9-2.5 1-.2.5-.8 2-.9-2-.2-.5-2.4-1 2.4-.9.2-.5.9-2z" fill="currentColor" opacity=".7"/></svg>);
}
