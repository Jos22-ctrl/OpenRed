import { useEffect, useMemo, useState } from "react";
import { supabase, supabaseConfigured } from "./lib/supabase";
import type { Category, Mood, Opinion, OpinionRow, Reaction, Poll, PollRow } from "./lib/types";
import type { User } from "@supabase/supabase-js";

const STORAGE_KEY = "openred_opinions_v2";
// Limpia datos locales viejos (versiones anteriores con posts de ejemplo)
try { localStorage.removeItem("openred_opinions_v1"); } catch {}
const REACTIONS_KEY = "openred_reactions_v1";
const MINE_KEY = "openred_mine_v1";
const POLLS_KEY = "openred_polls_v1";
const POLL_VOTES_KEY = "openred_poll_votes_v1";
const LOCAL_USER_KEY = "openred_local_user_v1";
const LOCAL_USERS_KEY = "openred_local_users_v1";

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

function uid() { return "o_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function loadLocal<T>(key: string, fallback: T): T { try { const raw = localStorage.getItem(key); if (!raw) return fallback; return JSON.parse(raw) as T; } catch { return fallback; } }
function saveLocal(key: string, value: unknown) { localStorage.setItem(key, JSON.stringify(value)); }
function loadMineIds(): string[] { return loadLocal<string[]>(MINE_KEY, []); }
function saveMineIds(ids: string[]) { saveLocal(MINE_KEY, ids); }
function loadReactions(): Record<string, Reaction> { return loadLocal<Record<string, Reaction>>(REACTIONS_KEY, {}); }
function saveReactions(map: Record<string, Reaction>) { saveLocal(REACTIONS_KEY, map); }
function loadOpinions(): Opinion[] { const list = loadLocal<Opinion[]>(STORAGE_KEY, []); return Array.isArray(list) ? list : []; }

function rowToOpinion(row: OpinionRow, mineIds: string[], reactions: Record<string, Reaction>, currentUserId?: string | null): Opinion {
  const mine = currentUserId ? row.user_id === currentUserId : mineIds.includes(row.id);
  return { id: row.id, text: row.text, category: row.category, mood: row.mood, createdAt: new Date(row.created_at).getTime(), support: row.support_count ?? 0, relate: row.relate_count ?? 0, care: row.care_count ?? 0, mine, userReaction: reactions[row.id] ?? null, userId: row.user_id ?? null };
}

function loadPolls(): Poll[] { const list = loadLocal<Poll[]>(POLLS_KEY, []); return Array.isArray(list) ? list : []; }
function loadPollVotes(): Record<string, number> { return loadLocal<Record<string, number>>(POLL_VOTES_KEY, {}); }
function savePollVotes(map: Record<string, number>) { saveLocal(POLL_VOTES_KEY, map); }
function rowToPoll(row: PollRow, votes: Record<string, number>, currentUserId?: string | null): Poll {
  const opts = Array.isArray(row.options) ? row.options.map((o: any) => ({ label: String((o as any)?.label ?? ""), votes: Number((o as any)?.votes ?? 0) })) : [];
  return { id: row.id, question: row.question, options: opts, createdAt: new Date(row.created_at).getTime(), mine: currentUserId ? row.user_id === currentUserId : false, userVote: typeof votes[row.id] === "number" ? votes[row.id] : null, userId: row.user_id ?? null };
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
function normalizeUsername(raw: string) { return raw.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""); }
function isValidUsername(u: string) { return /^[a-z0-9_]{3,20}$/.test(u); }
function usernameToEmail(u: string) { return `${u}@openred.local`; }
function displayNameFromUser(user: User | null): string | null {
  if (!user) return null;
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const name = meta.username;
  if (typeof name === "string" && name) return name;
  const email = user.email || "";
  if (email.endsWith("@openred.local")) return email.replace("@openred.local", "");
  return null;
}

type LocalUser = { username: string };

export default function App() {
  const [mobileTab, setMobileTab] = useState<"home" | "polls" | "profile">("home");
  const [opinions, setOpinions] = useState<Opinion[]>(() => (supabaseConfigured ? [] : loadOpinions()));
  const [text, setText] = useState("");
  const [category, setCategory] = useState<Category>("vida");
  const [mood, setMood] = useState<Mood>("honesta");
  const [filter, setFilter] = useState<"todas" | Category>("todas");
  const [sort, setSort] = useState<"recientes" | "apoyadas">("recientes");
  const [notice, setNotice] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [usingRemote, setUsingRemote] = useState(supabaseConfigured);

  // Encuestas
  const [polls, setPolls] = useState<Poll[]>(() => loadPolls());
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [pollsLoading, setPollsLoading] = useState(supabaseConfigured);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [localUser, setLocalUser] = useState<LocalUser | null>(() => loadLocal<LocalUser | null>(LOCAL_USER_KEY, null));
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [authUsername, setAuthUsername] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const remoteUsername = displayNameFromUser(authUser);
  const currentUsername = usingRemote ? remoteUsername : (localUser?.username ?? null);
  const isLoggedIn = usingRemote ? Boolean(authUser) : Boolean(localUser);
  const currentUserId = authUser?.id ?? null;

  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(null), 3000); return () => clearTimeout(t); }, [notice]);
  useEffect(() => { if (!usingRemote) saveLocal(STORAGE_KEY, opinions); }, [opinions, usingRemote]);
  useEffect(() => { if (!usingRemote) saveLocal(POLLS_KEY, polls); }, [polls, usingRemote]);

  useEffect(() => {
    if (!supabaseConfigured || !supabase) return;
    const sb = supabase;
    sb.auth.getSession().then(({ data }) => { setAuthUser(data.session?.user ?? null); });
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => { setAuthUser(session?.user ?? null); });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabaseConfigured || !supabase) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("opinions")
        .select("id,user_id,text,category,mood,support_count,relate_count,care_count,created_at")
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
        const mapped = (data as OpinionRow[]).map((r) => rowToOpinion(r, mineIds, reactions, currentUserId));
        setOpinions(mapped);
        setUsingRemote(true);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [currentUserId]);

  useEffect(() => {
    if (!usingRemote || !supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("openred-opinions")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "opinions" }, (payload) => {
        const row = payload.new as OpinionRow;
        const mineIds = loadMineIds();
        const reactions = loadReactions();
        setOpinions((prev) => { if (prev.some((o) => o.id === row.id)) return prev; return [rowToOpinion(row, mineIds, reactions, currentUserId), ...prev]; });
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
  }, [usingRemote, currentUserId]);
  // Load polls
  useEffect(() => {
    if (!supabaseConfigured || !supabase) { setPollsLoading(false); return; }
    let cancelled = false;
    (async () => {
      setPollsLoading(true);
      const { data, error } = await supabase
        .from("polls")
        .select("id,user_id,question,options,created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (cancelled) return;
      if (error) {
        console.warn("Polls load error:", error.message);
        setPolls(loadPolls());
      } else {
        const votes = loadPollVotes();
        setPolls((data as PollRow[]).map((r) => rowToPoll(r, votes, currentUserId)));
      }
      setPollsLoading(false);
    })();
    return () => { cancelled = true; };
  }, [currentUserId]);

  // Realtime polls
  useEffect(() => {
    if (!usingRemote || !supabase) return;
    const sb = supabase;
    const channel = sb
      .channel("openred-polls")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "polls" }, (payload) => {
        const row = payload.new as PollRow;
        const votes = loadPollVotes();
        setPolls((prev) => prev.some((p) => p.id === row.id) ? prev : [rowToPoll(row, votes, currentUserId), ...prev]);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "polls" }, (payload) => {
        const row = payload.new as PollRow;
        setPolls((prev) => prev.map((p) => p.id === row.id ? { ...p, question: row.question, options: (row.options || []).map((o:any)=>({label:String(o?.label ?? ''), votes:Number(o?.votes ?? 0)})) } : p));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "polls" }, (payload) => {
        const old = payload.old as { id: string };
        setPolls((prev) => prev.filter((p) => p.id !== old.id));
      })
      .subscribe();
    return () => { sb.removeChannel(channel); };
  }, [usingRemote, currentUserId]);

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

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const username = normalizeUsername(authUsername);
    const password = authPassword;
    if (!isValidUsername(username)) { setAuthError("El usuario debe tener 3-20 caracteres (letras, números o _)."); return; }
    if (password.length < 4) { setAuthError("La clave debe tener al menos 4 caracteres."); return; }
    setAuthBusy(true);
    try {
      if (usingRemote && supabase) {
        const email = usernameToEmail(username);
        if (authMode === "signup") {
          const { error } = await supabase.auth.signUp({ email, password, options: { data: { username } } });
          if (error) {
            const msg = error.message.toLowerCase();
            if (msg.includes("already") || msg.includes("registered")) setAuthError("Ese usuario ya existe. Intenta iniciar sesión.");
            else setAuthError("No se pudo crear la cuenta. " + error.message);
            return;
          }
          setNotice("Cuenta creada. Ya entraste.");
          setAuthOpen(false);
          setAuthPassword("");
        } else {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) { setAuthError("Usuario o clave incorrectos."); return; }
          setNotice(`Bienvenido, @${username}.`);
          setAuthOpen(false);
          setAuthPassword("");
        }
      } else {
        const users = loadLocal<Record<string, string>>(LOCAL_USERS_KEY, {});
        if (authMode === "signup") {
          if (users[username]) { setAuthError("Ese usuario ya existe. Intenta iniciar sesión."); return; }
          users[username] = password;
          saveLocal(LOCAL_USERS_KEY, users);
          const lu = { username };
          setLocalUser(lu); saveLocal(LOCAL_USER_KEY, lu);
          setNotice("Cuenta creada (modo local).");
          setAuthOpen(false); setAuthPassword("");
        } else {
          if (!users[username] || users[username] !== password) { setAuthError("Usuario o clave incorrectos."); return; }
          const lu = { username };
          setLocalUser(lu); saveLocal(LOCAL_USER_KEY, lu);
          setNotice(`Bienvenido, @${username}.`);
          setAuthOpen(false); setAuthPassword("");
        }
      }
    } finally { setAuthBusy(false); }
  }

  async function logout() {
    if (usingRemote && supabase) { await supabase.auth.signOut(); }
    else { setLocalUser(null); localStorage.removeItem(LOCAL_USER_KEY); }
    setNotice("Sesión cerrada.");
  }

  async function publish() {
    if (!isLoggedIn) { setAuthOpen(true); setNotice("Crea una cuenta o inicia sesión para publicar."); return; }
    const trimmed = text.trim();
    if (trimmed.length < 10) { setNotice("Escribe un poco más (mínimo 10 caracteres)."); return; }
    if (trimmed.length > MAX_CHARS) { setNotice("Tu opinión es muy larga. Máximo 280 caracteres."); return; }

    if (usingRemote && supabase) {
      if (!authUser) { setAuthOpen(true); setNotice("Inicia sesión para publicar."); return; }
      const { data, error } = await supabase
        .from("opinions")
        .insert({ text: trimmed, category, mood, user_id: authUser.id })
        .select("id,user_id,text,category,mood,support_count,relate_count,care_count,created_at")
        .single();
      if (error) { console.warn(error.message); setNotice("No se pudo publicar. Revisa que ejecutaste el SQL en Supabase."); return; }
      const row = data as OpinionRow;
      const mineIds = loadMineIds(); mineIds.push(row.id); saveMineIds(mineIds);
      const op = rowToOpinion(row, mineIds, loadReactions(), authUser.id);
      setOpinions((prev) => prev.some((o) => o.id === op.id) ? prev : [op, ...prev]);
    } else {
      const op: Opinion = { id: uid(), text: trimmed, category, mood, createdAt: Date.now(), support: 0, relate: 0, care: 0, mine: true, userReaction: null, userId: localUser?.username ?? null };
      const mineIds = loadMineIds(); mineIds.push(op.id); saveMineIds(mineIds);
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

    if (usingRemote && supabase) {
      const { data, error } = await supabase.rpc("react_to_opinion", { opinion_id: id, new_reaction: nextReaction, old_reaction: prevReaction });
      if (error) {
        console.warn("reaction error", error.message);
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
      if (data) { const row = data as OpinionRow; setOpinions((prev) => prev.map((o) => o.id === id ? { ...o, support: row.support_count, relate: row.relate_count, care: row.care_count } : o)); }
    }
  }

  async function removeMine(id: string) {
    if (usingRemote && supabase) {
      const { error } = await supabase.from("opinions").delete().eq("id", id);
      if (error) { const mineIds = loadMineIds().filter((x) => x !== id); saveMineIds(mineIds); setOpinions((prev) => prev.filter((o) => o.id !== id)); setNotice("Se ocultó de tu vista."); return; }
      setOpinions((prev) => prev.filter((o) => o.id !== id));
      setNotice("Tu opinión fue eliminada.");
      return;
    }
    setOpinions((prev) => prev.filter((o) => o.id !== id));
    setNotice("Tu opinión fue eliminada.");
  }


  async function createPoll() {
    if (!isLoggedIn) { setAuthOpen(true); setNotice("Inicia sesión para crear una encuesta."); return; }
    const question = pollQuestion.trim();
    const opts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (question.length < 5) { setNotice("Escribe una pregunta más clara (mínimo 5 caracteres)."); return; }
    if (opts.length < 2) { setNotice("Agrega al menos 2 opciones."); return; }
    if (opts.length > 6) { setNotice("Máximo 6 opciones."); return; }
    const options = opts.map((label) => ({ label, votes: 0 }));

    if (usingRemote && supabase) {
      if (!authUser) { setAuthOpen(true); return; }
      const { data, error } = await supabase
        .from("polls")
        .insert({ question, options, user_id: authUser.id })
        .select("id,user_id,question,options,created_at")
        .single();
      if (error) { console.warn(error.message); setNotice("No se pudo crear la encuesta. Ejecuta el SQL actualizado en Supabase (tabla polls)."); return; }
      const row = data as PollRow;
      const votes = loadPollVotes();
      setPolls((prev) => prev.some((p) => p.id === row.id) ? prev : [rowToPoll(row, votes, authUser.id), ...prev]);
    } else {
      const p: Poll = { id: uid(), question, options, createdAt: Date.now(), mine: true, userVote: null, userId: localUser?.username ?? null };
      setPolls((prev) => [p, ...prev]);
    }
    setPollQuestion("");
    setPollOptions(["", ""]);
    setNotice("Encuesta publicada.");
  }

  async function votePoll(pollId: string, optionIndex: number) {
    const poll = polls.find((p) => p.id === pollId);
    if (!poll) return;
    if (poll.userVote !== null && poll.userVote !== undefined) { setNotice("Ya votaste en esta encuesta."); return; }
    setPolls((prev) => prev.map((p) => {
      if (p.id !== pollId) return p;
      const options = p.options.map((o, i) => i === optionIndex ? { ...o, votes: o.votes + 1 } : o);
      return { ...p, options, userVote: optionIndex };
    }));
    const votes = loadPollVotes(); votes[pollId] = optionIndex; savePollVotes(votes);

    if (usingRemote && supabase) {
      const { data, error } = await supabase.rpc("vote_poll", { poll_id: pollId, option_index: optionIndex });
      if (error) {
        console.warn(error.message);
        setPolls((prev) => prev.map((p) => {
          if (p.id !== pollId) return p;
          const options = p.options.map((o, i) => i === optionIndex ? { ...o, votes: Math.max(0, o.votes - 1) } : o);
          return { ...p, options, userVote: null };
        }));
        const v = loadPollVotes(); delete v[pollId]; savePollVotes(v);
        setNotice("No se pudo registrar tu voto.");
        return;
      }
      if (data) {
        const row = data as PollRow;
        setPolls((prev) => prev.map((p) => p.id === pollId ? { ...p, options: (row.options || []).map((o:any)=>({label:String(o?.label ?? ''), votes:Number(o?.votes ?? 0)})) } : p));
      }
    }
  }
  const remaining = MAX_CHARS - text.length;

  const mobileTitle = mobileTab === "home" ? "Inicio" : mobileTab === "polls" ? "Encuestas" : "Perfil";
  const mobileStatus = usingRemote ? "En vivo" : (supabaseConfigured ? "Error de conexión" : "Modo local");

  return (
    <div className="min-h-screen bg-[#fff7f2] text-ink mobile-shell">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#ffd8c8] blur-3xl opacity-70" />
        <div className="absolute top-1/3 -left-20 h-64 w-64 rounded-full bg-[#ffe7d4] blur-3xl opacity-70" />
        <div className="absolute bottom-0 right-1/4 h-56 w-56 rounded-full bg-[#ffd7bf] blur-3xl opacity-60" />
      </div>

      {/* Mobile top bar (X-like) */}
      <header className="sticky top-0 z-30 border-b border-[#f0ddd0] bg-[#fff7f2]/90 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setMobileTab("profile"); }}
              className="h-9 w-9 rounded-full bg-[#ffe8da] border border-[#f1d8ca] text-[#c65a2a] flex items-center justify-center font-display font-bold"
              aria-label="Perfil"
            >
              {(currentUsername?.[0] || "O").toUpperCase()}
            </button>
            <div>
              <p className="font-display text-lg font-bold leading-none tracking-tight text-ink">{mobileTitle}</p>
              <p className="text-[11px] text-[#9a6a58] mt-0.5">{mobileStatus}</p>
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-coral text-white shadow-soft">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M6 7h12v8a2 2 0 0 1-2 2H9l-4 3v-3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>
        <div className="mx-auto max-w-3xl px-4 pb-2">
          <div className="grid grid-cols-2 gap-2 rounded-full bg-[#fdeee6] p-1 border border-[#f2ddd0]">
            <button onClick={() => setMobileTab("home")} className={`rounded-full py-2 text-sm font-semibold transition ${mobileTab === "home" ? "bg-white text-[#7a2e12] shadow-sm" : "text-[#9a5a42]"}`}>Para ti</button>
            <button onClick={() => setMobileTab("polls")} className={`rounded-full py-2 text-sm font-semibold transition ${mobileTab === "polls" ? "bg-white text-[#7a2e12] shadow-sm" : "text-[#9a5a42]"}`}>Encuestas</button>
          </div>
        </div>
      </header>

      {/* Desktop header */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md hidden md:block">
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
              {usingRemote ? "En vivo" : (supabaseConfigured ? "Error de conexión" : "Modo local (sin claves)")}
            </div>
            {isLoggedIn ? (
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-xs text-[#6f6963]">@{currentUsername}</span>
                <button onClick={logout} className="rounded-full border border-line bg-white px-3 py-2 text-xs font-medium text-[#5f5a54] hover:bg-sand">Salir</button>
              </div>
            ) : (
              <button onClick={() => { setAuthOpen(true); setAuthError(null); }} className="hidden sm:inline-flex rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-[#5f5a54] hover:bg-sand">Entrar</button>
            )}
            <button
              onClick={() => {
                if (!isLoggedIn) { setAuthOpen(true); setAuthMode("signup"); setNotice("Crea una cuenta o inicia sesión para publicar."); return; }
                setComposerOpen(true);
                setTimeout(() => document.getElementById("composer-text")?.focus(), 100);
              }}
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
            <section className={`mb-8 animate-fade-up px-4 pt-4 md:px-0 md:pt-0 ${mobileTab === "home" ? "" : "hidden md:block"}`}>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#eadfd2] bg-white/70 px-3 py-1 text-xs font-medium text-[#7a6a5a]">
                <span className="text-coral">●</span> Un espacio para decir lo que piensas
              </p>
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl">
                Di lo que piensas.
                <span className="block text-coral">Sin filtros. Sin miedo.</span>
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#5f5a54] sm:text-lg">
                OpenRed es un muro de opiniones anónimas. Crea una cuenta simple (solo usuario y clave) para publicar. Tu nombre no se muestra en los posts.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-[#6a655f]">
                <div className="flex items-center gap-2">
                  <span className="font-display text-2xl font-bold text-ink">{stats.total}</span>
                  <span className="leading-tight">opiniones<br/>publicadas</span>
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

            {!isLoggedIn && (
              <div className={`mb-4 md:mb-6 mx-4 md:mx-0 rounded-2xl border border-[#f0d8c8] bg-[#fff3ea] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${mobileTab === "home" ? "" : "hidden md:flex"}`}>
                <div>
                  <p className="font-medium text-ink">Crea tu cuenta para opinar</p>
                  <p className="text-sm text-[#6a625a]">Solo usuario y clave. Sin correo. Tus publicaciones aparecen como anónimas.</p>
                </div>
                <button onClick={() => { setAuthOpen(true); setAuthMode("signup"); setAuthError(null); }} className="inline-flex items-center justify-center rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2a2d33]">
                  Crear cuenta
                </button>
              </div>
            )}

            <section className={`mb-2 lg:hidden px-4 ${mobileTab === "home" ? "" : "hidden"}`}>
              {!composerOpen ? (
                <button
                  onClick={() => { if (!isLoggedIn) { setAuthOpen(true); setAuthMode("signup"); return; } setComposerOpen(true); setTimeout(() => document.getElementById("composer-text")?.focus(), 100); }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-line bg-white/80 p-4 text-left text-[#8a827a] shadow-card transition hover:border-[#d8cdc0]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sand text-[#9a8f84]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 20h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </span>
                  <span>{isLoggedIn ? "¿Qué tienes en mente? Escríbelo de forma anónima..." : "Inicia sesión para compartir una opinión..."}</span>
                </button>
              ) : (
                <ComposerCard text={text} setText={setText} category={category} setCategory={setCategory} mood={mood} setMood={setMood} remaining={remaining} onPublish={publish} onClose={() => setComposerOpen(false)} />
              )}
            </section>

            <section className={`mb-3 md:mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between px-4 md:px-0 ${mobileTab === "home" ? "" : "hidden md:flex"}`}>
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

            <div className={`mb-4 md:mb-6 flex gap-2 overflow-x-auto px-4 md:px-0 md:flex-wrap no-scrollbar ${mobileTab === "home" ? "" : "hidden md:flex"}`}>
              <FilterPill active={filter === "todas"} onClick={() => setFilter("todas")} label="Todas" />
              {(Object.keys(CATEGORY_META) as Category[]).map((c) => (
                <FilterPill key={c} active={filter === c} onClick={() => setFilter(c)} label={CATEGORY_META[c].label} dot={CATEGORY_META[c].color} />
              ))}
            </div>

            <div className={`${mobileTab === "home" ? "block" : "hidden md:block"} md:space-y-4 divide-y divide-[#f1e3d8] md:divide-y-0 border-y border-[#f1e3d8] md:border-0 bg-white/70 md:bg-transparent`}>
              {loading ? (
                <div className="rounded-2xl border border-line bg-white/70 px-6 py-12 text-center">
                  <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-[#eadfd5] border-t-coral" />
                  <p className="text-sm text-[#7a746d]">Cargando opiniones...</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-line bg-white/60 px-6 py-12 text-center">
                  <p className="font-display text-lg font-semibold text-ink">Aún no hay opiniones</p>
                  <p className="mt-1 text-sm text-[#7a746d]">Sé la primera persona en compartir algo.</p>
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
                        {op.mine && <button onClick={() => removeMine(op.id)} className="text-[11px] text-[#a8a19a] underline decoration-transparent transition hover:text-coral hover:decoration-coral/40">Eliminar</button>}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
            <p className={`mt-6 md:mt-8 text-center text-xs text-[#a39b92] px-4 ${mobileTab === "home" ? "" : "hidden md:block"}`}>
              Mostrando {filtered.length} {filtered.length === 1 ? "opinión" : "opiniones"}{filter !== "todas" ? ` en ${CATEGORY_META[filter].label.toLowerCase()}` : ""}.
            </p>


            {/* ENCUESTAS */}
            <section className={`mt-6 md:mt-10 md:rounded-3xl border-y md:border border-[#f2c9a9] bg-gradient-to-br from-[#fff3e8] via-[#fff8f2] to-[#ffe9d6] p-4 sm:p-6 md:shadow-soft ${mobileTab === "polls" ? "block" : "hidden md:block"}`}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="inline-flex items-center gap-2 rounded-full bg-white/70 border border-[#f3d6bf] px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#c65a2a]">
                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#ff7a45]" />
                    Nuevo
                  </p>
                  <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#7a2e12]">Encuestas</h2>
                  <p className="mt-1 text-sm text-[#8a4a2f]">Lanza una pregunta rápida y deja que la gente vote de forma anónima.</p>
                </div>
                <div className="text-xs text-[#a15a3a] bg-white/60 border border-[#f3d6bf] rounded-full px-3 py-1.5 w-fit">
                  {polls.length} {polls.length === 1 ? "encuesta" : "encuestas"}
                </div>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="rounded-2xl bg-white/80 border border-[#f3d6bf] p-4 sm:p-5">
                  <h3 className="font-display text-base font-semibold text-[#7a2e12]">Crear encuesta</h3>
                  <p className="mt-1 text-xs text-[#8a5a42]">Tu usuario no se muestra. Solo se publica la pregunta.</p>

                  <label className="block mt-4">
                    <span className="mb-1.5 block text-xs font-medium text-[#7a4a34]">Pregunta</span>
                    <input
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="¿Qué tema te gustaría ver más en OpenRed?"
                      className="w-full rounded-xl border border-[#f0d6c6] bg-[#fffaf7] px-3 py-2.5 text-sm text-ink placeholder:text-[#b89a8a] outline-none focus:border-[#efb48f] focus:ring-2 focus:ring-[#fde6d8]"
                      maxLength={160}
                    />
                  </label>

                  <div className="mt-3 space-y-2">
                    <span className="block text-xs font-medium text-[#7a4a34]">Opciones</span>
                    {pollOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          value={opt}
                          onChange={(e) => {
                            const next = [...pollOptions];
                            next[idx] = e.target.value;
                            setPollOptions(next);
                          }}
                          placeholder={`Opción ${idx + 1}`}
                          className="w-full rounded-xl border border-[#f0d6c6] bg-[#fffaf7] px-3 py-2 text-sm text-ink placeholder:text-[#b89a8a] outline-none focus:border-[#efb48f] focus:ring-2 focus:ring-[#fde6d8]"
                          maxLength={60}
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                            className="rounded-lg border border-[#f0d6c6] bg-white px-2.5 py-2 text-xs text-[#a15a3a] hover:bg-[#fff3ea]"
                            aria-label="Quitar opción"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptions.length < 6 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions([...pollOptions, ""])}
                        className="text-xs font-medium text-[#c65a2a] hover:text-[#a8461d]"
                      >
                        + Agregar opción
                      </button>
                    )}
                  </div>

                  <button
                    onClick={createPoll}
                    className="mt-4 w-full rounded-xl bg-[#e86a3a] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d85c2e] active:scale-[0.99]"
                  >
                    Publicar encuesta
                  </button>
                  {!isLoggedIn && <p className="mt-2 text-[11px] text-[#9a5a42]">Necesitas iniciar sesión para crear una encuesta.</p>}
                </div>

                <div className="space-y-3">
                  {pollsLoading ? (
                    <div className="rounded-2xl border border-[#f3d6bf] bg-white/70 px-6 py-10 text-center text-sm text-[#8a5a42]">Cargando encuestas...</div>
                  ) : polls.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#efc7aa] bg-white/50 px-6 py-10 text-center">
                      <p className="font-display text-base font-semibold text-[#7a2e12]">Todavía no hay encuestas</p>
                      <p className="mt-1 text-sm text-[#8a5a42]">Crea la primera y empieza la conversación.</p>
                    </div>
                  ) : (
                    polls.map((poll) => {
                      const totalVotes = poll.options.reduce((a, o) => a + o.votes, 0);
                      return (
                        <article key={poll.id} className="rounded-2xl border border-[#f3d6bf] bg-white/85 p-4 shadow-card">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-[#6e2b12]">{poll.question}</p>
                              <p className="mt-1 text-[11px] text-[#a06a55]">Anónimo · {timeAgo(poll.createdAt)} · {totalVotes} voto{totalVotes === 1 ? "" : "s"}</p>
                            </div>
                            {poll.mine && <span className="rounded-full bg-[#fff0e8] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#d45f2f]">tuya</span>}
                          </div>
                          <div className="mt-3 space-y-2">
                            {poll.options.map((opt, idx) => {
                              const pct = totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                              const voted = poll.userVote !== null && poll.userVote !== undefined;
                              const mineVote = poll.userVote === idx;
                              return (
                                <button
                                  key={idx}
                                  onClick={() => votePoll(poll.id, idx)}
                                  disabled={voted}
                                  className={`relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left text-sm transition ${mineVote ? "border-[#e8a77f] bg-[#fff3ea]" : "border-[#f1dccd] bg-[#fffaf7] hover:border-[#ebb88f]"} ${voted ? "cursor-default" : "cursor-pointer"}`}
                                >
                                  <span className="absolute inset-y-0 left-0 bg-[#ffd8c2]" style={{ width: `${pct}%` }} />
                                  <span className="relative flex items-center justify-between gap-3">
                                    <span className="text-[#6a3a28]">{opt.label}</span>
                                    <span className="text-xs tabular-nums text-[#9a5f46]">{voted ? `${pct}%` : "Votar"}</span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          </div>

          <aside className={`space-y-5 lg:sticky lg:top-24 lg:self-start px-4 md:px-0 pt-4 md:pt-0 ${mobileTab === "profile" ? "block" : "hidden lg:block"}`}>
            <div className="hidden lg:block">
              {isLoggedIn ? (
                <ComposerCard text={text} setText={setText} category={category} setCategory={setCategory} mood={mood} setMood={setMood} remaining={remaining} onPublish={publish} onClose={composerOpen ? () => setComposerOpen(false) : undefined} />
              ) : (
                <AuthCard mode={authMode} setMode={setAuthMode} username={authUsername} setUsername={setAuthUsername} password={authPassword} setPassword={setAuthPassword} onSubmit={handleAuthSubmit} busy={authBusy} error={authError} />
              )}
            </div>

            {/* Mobile profile view */}
            <div className="lg:hidden rounded-2xl border border-[#f2d9c9] bg-white/85 p-5 shadow-card">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-full bg-[#ffe8da] border border-[#f1d8ca] text-[#c65a2a] flex items-center justify-center font-display font-bold text-lg">
                  {(currentUsername?.[0] || "O").toUpperCase()}
                </div>
                <div>
                  <p className="font-display text-lg font-semibold text-ink">{isLoggedIn ? `@${currentUsername}` : "Invitado"}</p>
                  <p className="text-xs text-[#8a6a5a]">{isLoggedIn ? "Tus publicaciones aparecen como anónimas" : "Entra para publicar y crear encuestas"}</p>
                </div>
              </div>
              {isLoggedIn ? (
                <button onClick={logout} className="mt-4 w-full rounded-xl border border-[#f0d6c6] bg-[#fff8f4] px-4 py-2.5 text-sm font-semibold text-[#a14b2c]">Cerrar sesión</button>
              ) : (
                <button onClick={() => { setAuthOpen(true); setAuthMode("signup"); }} className="mt-4 w-full rounded-xl bg-[#e86a3a] px-4 py-2.5 text-sm font-semibold text-white">Crear cuenta / Entrar</button>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-white/80 p-5 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-ink">Tu cuenta</h3>
                {isLoggedIn ? <span className="rounded-full bg-[#eef6f1] px-2.5 py-1 text-[11px] font-medium text-[#2f7a5e]">activa</span> : <span className="rounded-full bg-sand px-2.5 py-1 text-[11px] font-medium text-[#7a6a5a]">sin sesión</span>}
              </div>
              {isLoggedIn ? (
                <div className="mt-3">
                  <p className="text-sm text-[#5f5a54]">Sesión iniciada como <span className="font-semibold text-ink">@{currentUsername}</span></p>
                  <p className="mt-1 text-xs text-[#8a827a]">Tus opiniones se publican como “Anónimo”.</p>
                  <button onClick={logout} className="mt-4 rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-[#5f5a54] hover:bg-sand">Cerrar sesión</button>
                </div>
              ) : (
                <div className="mt-3">
                  <p className="text-sm text-[#5f5a54]">Entra para publicar. Solo necesitas un usuario y una clave (sin correo).</p>
                  <button onClick={() => { setAuthOpen(true); setAuthMode("signup"); }} className="mt-4 w-full rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2a2d33]">Crear cuenta / Entrar</button>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-white/80 p-5 shadow-card">
              <h3 className="font-display text-base font-semibold text-ink">Cómo funciona</h3>
              <ul className="mt-4 space-y-3 text-sm text-[#5f5a54]">
                <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#fdeee8] font-display text-xs font-bold text-coral">1</span><span><span className="font-medium text-ink">Crea tu cuenta</span> con usuario y clave. Sin correo.</span></li>
                <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#fdeee8] font-display text-xs font-bold text-coral">2</span><span><span className="font-medium text-ink">Publica</span> tu opinión. Se mostrará como anónima.</span></li>
                <li className="flex gap-3"><span className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-[#fdeee8] font-display text-xs font-bold text-coral">3</span><span><span className="font-medium text-ink">Reacciona</span> con respeto y conecta con otras voces.</span></li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#eadfd5] bg-[#fbf6f1] p-5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white text-coral shadow-sm">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 7.5-7 9-4-1.5-7-4-7-9V6l7-3z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="m9 12 2 2 4-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
                <div>
                  <h3 className="font-display text-base font-semibold text-ink">Anónimo en el muro</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#6a625a]">Tu usuario sirve para entrar y publicar, pero tu nombre no aparece en las opiniones.</p>
                </div>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 text-xs leading-relaxed ${usingRemote ? "border-[#d7e8dd] bg-[#f3f9f6] text-[#4f6a5d]" : "border-[#ecdcc8] bg-[#fbf7f1] text-[#7a6a58]"}`}>
              <p className="font-medium mb-1">{usingRemote ? "Conectado a Supabase" : (supabaseConfigured ? "Supabase configurado, pero sin conexión" : "Modo local (sin claves)")}</p>
              <p>{usingRemote
                ? "Las opiniones y cuentas se guardan en Supabase (compartido)."
                : (supabaseConfigured
                  ? "Las claves sí están en la app, pero falló la conexión/consulta. Revisa que ejecutaste supabase/schema.sql y que en Auth > Email esté desactivado 'Confirm email'."
                  : "Sin Supabase configurado: cuentas y opiniones se guardan solo en este navegador. En Vercel agrega VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY y redeploya.")}</p>
            </div>
          </aside>
        </div>
      </main>
      <footer className="hidden md:block border-t border-line/70 bg-white/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-[#7a746d] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-ink">Open<span className="text-coral">Red</span></span>
            <span className="text-[#cfc6bb]">·</span>
            <span>Opiniones anónimas</span>
          </div>
          <p className="text-xs text-[#9a9289]">Hecho con respeto en Guatemala 💙 · {new Date().getFullYear()}</p>
        </div>
      </footer>

      {/* Mobile bottom nav (X-like) */}
      <nav className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-40 border-t border-[#efdccc] bg-[#fff7f2]/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-3xl grid-cols-4 items-end px-2 pt-2">
          <button onClick={() => setMobileTab("home")} className={`flex flex-col items-center gap-1 py-2 text-[11px] ${mobileTab === "home" ? "text-[#d85f2f]" : "text-[#8f7668]"}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-10.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
            <span>Inicio</span>
          </button>
          <button onClick={() => setMobileTab("polls")} className={`flex flex-col items-center gap-1 py-2 text-[11px] ${mobileTab === "polls" ? "text-[#d85f2f]" : "text-[#8f7668]"}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 19h16M7 16V9m5 7V5m5 11v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
            <span>Encuestas</span>
          </button>
          <button onClick={() => { if (!isLoggedIn) { setAuthOpen(true); setAuthMode("signup"); setMobileTab("profile"); return; } setComposerOpen(true); setMobileTab("home"); setTimeout(() => document.getElementById("composer-text")?.focus(), 100); }} className="flex flex-col items-center gap-1 py-2 text-[11px] text-[#8f7668]">
            <span className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-[#e86a3a] text-white shadow-lg border-4 border-[#fff7f2]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            </span>
            <span className="mt-1">Opinar</span>
          </button>
          <button onClick={() => setMobileTab("profile")} className={`flex flex-col items-center gap-1 py-2 text-[11px] ${mobileTab === "profile" ? "text-[#d85f2f]" : "text-[#8f7668]"}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.8"/></svg>
            <span>{isLoggedIn ? "Perfil" : "Entrar"}</span>
          </button>
        </div>
      </nav>

      {authOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#1b1b1b]/30 backdrop-blur-[2px]" onClick={() => setAuthOpen(false)} />
          <div className="relative w-full max-w-md animate-pop">
            <div className="absolute -top-3 -right-3">
              <button onClick={() => setAuthOpen(false)} className="rounded-full bg-white border border-line p-2 text-[#6f6963] shadow hover:bg-sand" aria-label="Cerrar">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
              </button>
            </div>
            <AuthCard mode={authMode} setMode={setAuthMode} username={authUsername} setUsername={setAuthUsername} password={authPassword} setPassword={setAuthPassword} onSubmit={handleAuthSubmit} busy={authBusy} error={authError} />
          </div>
        </div>
      )}
    </div>
  );
}


function AuthCard(props: {
  mode: "login" | "signup";
  setMode: (v: "login" | "signup") => void;
  username: string;
  setUsername: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  busy: boolean;
  error: string | null;
}) {
  const { mode, setMode, username, setUsername, password, setPassword, onSubmit, busy, error } = props;
  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-soft animate-fade-up">
      <div className="mb-4">
        <p className="inline-flex items-center gap-2 rounded-full bg-[#f6eee8] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-coral">Acceso</p>
        <h2 className="mt-3 font-display text-xl font-semibold text-ink">{mode === "signup" ? "Crea tu cuenta" : "Inicia sesión"}</h2>
        <p className="mt-1 text-sm text-[#6a625a]">Solo usuario y clave. Sin correo. Tu nombre no se mostrará en los posts.</p>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-sand/70 p-1">
        <button type="button" onClick={() => setMode("signup")} className={`rounded-lg px-3 py-2 text-sm font-medium transition ${mode === "signup" ? "bg-white text-ink shadow-sm" : "text-[#6f6963] hover:text-ink"}`}>Crear cuenta</button>
        <button type="button" onClick={() => setMode("login")} className={`rounded-lg px-3 py-2 text-sm font-medium transition ${mode === "login" ? "bg-white text-ink shadow-sm" : "text-[#6f6963] hover:text-ink"}`}>Entrar</button>
      </div>

      <form onSubmit={onSubmit} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#6f6963]">Usuario</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ej. luna_23" autoComplete="username" className="w-full rounded-xl border border-line bg-[#fcfaf7] px-3 py-2.5 text-sm text-ink placeholder:text-[#a8a19a] outline-none focus:border-[#d8c9b8] focus:ring-2 focus:ring-[#f3e6dd]" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[#6f6963]">Clave</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 4 caracteres" autoComplete={mode === "signup" ? "new-password" : "current-password"} className="w-full rounded-xl border border-line bg-[#fcfaf7] px-3 py-2.5 text-sm text-ink placeholder:text-[#a8a19a] outline-none focus:border-[#d8c9b8] focus:ring-2 focus:ring-[#f3e6dd]" />
        </label>
        {error && <p className="rounded-lg bg-[#fbefee] px-3 py-2 text-xs text-[#b24a40]">{error}</p>}
        <button type="submit" disabled={busy} className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-coral px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-coralDark active:scale-[0.99] disabled:opacity-60">
          {busy ? "Espera..." : mode === "signup" ? "Crear cuenta" : "Entrar"}
        </button>
      </form>
      <p className="mt-3 text-center text-[11px] leading-relaxed text-[#9a9289]">
        {mode === "signup" ? "Al crear tu cuenta podrás publicar opiniones. Tu identidad no se mostrará." : "¿No tienes cuenta? Elige \"Crear cuenta\"."}
      </p>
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
          <p className="mt-0.5 text-xs text-[#7a746d]">Se publicará como <span className="font-medium text-[#5f5a54]">Anónimo</span>. Tu usuario no se mostrará.</p>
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
          <span className="text-[11px] text-[#9a9289]">Se publicará como Anónimo</span>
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





