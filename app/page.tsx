"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { balanceOf, defaultState, monthExpenses, netWorth, newId } from "@/lib/finance";
import { FinanceState, Transaction } from "@/lib/types";

type ChatMessage = { role: "user" | "assistant" | "tool"; content: string };

const STORAGE_KEY = "finance_companion_agent_v1";

export default function Home() {
  const [state, setState] = useState<FinanceState>(defaultState);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<"home"|"chat"|"accounts">("home");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {role:"assistant", content:"Hi! Tell me about an expense, income, transfer, or ask me a question about your money."}
  ]);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) setState(JSON.parse(raw));
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, loaded]);

  const month = new Date().toISOString().slice(0,7);
  const spent = monthExpenses(state, month).reduce((s,t)=>s+t.amount,0);
  const cash = state.accounts.filter(a=>a.type==="cash").reduce((s,a)=>s+balanceOf(state,a.id),0);
  const bank = state.accounts.filter(a=>a.type==="bank"||a.type==="ewallet").reduce((s,a)=>s+balanceOf(state,a.id),0);

  const money = (n:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:state.currency}).format(n);

  async function sendMessage() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMessages(m => [...m, {role:"user",content:text}]);
    setBusy(true);

    try {
      const response = await fetch("/api/agent", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({message:text,state,history:messages.slice(-8)})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Agent failed");

      if (data.state) setState(data.state);
      if (data.actions?.length) {
        setMessages(m => [...m, ...data.actions.map((a:string)=>({role:"tool" as const,content:a}))]);
      }
      setMessages(m => [...m, {role:"assistant",content:data.reply}]);
    } catch (e) {
      setMessages(m => [...m, {role:"assistant",content:`I couldn't complete that: ${e instanceof Error ? e.message : "Unknown error"}`}]);
    } finally {
      setBusy(false);
    }
  }

  async function toggleRecording() {
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio:true});
      const recorder = new MediaRecorder(stream);
      mediaRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = e => chunksRef.current.push(e.data);
      recorder.onstop = async () => {
        setRecording(false);
        stream.getTracks().forEach(t=>t.stop());
        const blob = new Blob(chunksRef.current,{type:recorder.mimeType});
        const form = new FormData();
        form.append("audio", blob, "voice.webm");
        const r = await fetch("/api/transcribe",{method:"POST",body:form});
        const d = await r.json();
        if (r.ok) setInput(d.text);
      };
      recorder.start();
      setRecording(true);
    } catch {
      alert("Microphone permission was denied or unavailable.");
    }
  }

  function addAccount() {
    const name = prompt("Account name, e.g. DBS Debit");
    if (!name) return;
    const type = (prompt("Type: cash, bank, credit, or ewallet","bank") || "bank") as any;
    const openingBalance = Number(prompt(type==="credit" ? "Current amount owed" : "Current balance","0")) || 0;
    setState(s=>({...s,accounts:[...s.accounts,{id:newId(),name,type,openingBalance}]}));
  }

  if (!loaded) return null;

  return (
    <>
      <main>
        <header>
          <div><h1>Finance Companion</h1><p className="muted">Your agentic money assistant</p></div>
          <span className="badge">Private beta</span>
        </header>

        {tab==="home" && <>
          <section className="card hero">
            <p className="muted">Net money</p>
            <div style={{fontSize:"2rem",fontWeight:900,margin:"5px 0 14px"}}>{money(netWorth(state))}</div>
            <div className="grid">
              <div className="metric"><span className="muted">Cash</span><strong>{money(cash)}</strong></div>
              <div className="metric"><span className="muted">Bank/e-wallet</span><strong>{money(bank)}</strong></div>
              <div className="metric"><span className="muted">Spent this month</span><strong>{money(spent)}</strong></div>
              <div className="metric"><span className="muted">Budget remaining</span><strong>{state.monthlyBudget ? money(state.monthlyBudget-spent) : "Not set"}</strong></div>
            </div>
          </section>

          <section className="card">
            <h2>Talk to your agent</h2>
            <p className="muted" style={{marginTop:4}}>It can record transactions and answer questions.</p>
            <textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="Spent $18 on dinner using cash" style={{marginTop:12}} />
            <div className="row" style={{marginTop:10}}>
              <button className="btn" onClick={sendMessage} disabled={busy}>{busy?"Thinking…":"Send"}</button>
              <button className="btn secondary" onClick={toggleRecording}>{recording?"Stop recording":"🎙 Voice"}</button>
            </div>
          </section>

          <section className="card">
            <h2>Recent activity</h2>
            {state.transactions.length===0 ? <p className="muted" style={{marginTop:12}}>No transactions yet.</p> :
              [...state.transactions].reverse().slice(0,6).map(t=><div className="account" key={t.id}>
                <div><strong>{t.description}</strong><div className="muted">{t.type} · {t.date}</div></div>
                <strong>{t.type==="expense"?"-":t.type==="income"?"+":""}{money(t.amount)}</strong>
              </div>)
            }
          </section>
        </>}

        {tab==="chat" && <section className="card">
          <h2>Conversation</h2>
          <div style={{marginTop:12}}>
            {messages.map((m,i)=><div key={i} className={`message ${m.role}`}>{m.content}</div>)}
          </div>
          <textarea value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask or tell me anything about your finances" />
          <div className="row" style={{marginTop:10}}>
            <button className="btn" onClick={sendMessage} disabled={busy}>{busy?"Thinking…":"Send"}</button>
            <button className="btn secondary" onClick={toggleRecording}>{recording?"Stop":"🎙 Voice"}</button>
          </div>
        </section>}

        {tab==="accounts" && <section className="card">
          <div className="row" style={{justifyContent:"space-between"}}>
            <div><h2>Accounts</h2><p className="muted">Cash, bank, e-wallet, and credit cards.</p></div>
            <button className="btn" onClick={addAccount}>Add</button>
          </div>
          <div style={{marginTop:10}}>
            {state.accounts.map(a=><div className="account" key={a.id}>
              <div><strong>{a.name}</strong><div className="muted">{a.type}</div></div>
              <strong>{money(balanceOf(state,a.id))}</strong>
            </div>)}
          </div>
        </section>}
      </main>

      <nav>
        <button className={tab==="home"?"active":""} onClick={()=>setTab("home")}>Home</button>
        <button className={tab==="chat"?"active":""} onClick={()=>setTab("chat")}>Agent</button>
        <button className={tab==="accounts"?"active":""} onClick={()=>setTab("accounts")}>Accounts</button>
      </nav>
    </>
  );
}
