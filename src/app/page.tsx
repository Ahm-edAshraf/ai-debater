"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Sparkles, Scale, Play, ChevronsRight } from "lucide-react";

type Side = "pro" | "con" | "judge";
type Msg = { side: Side; content: string; ts: number };

const DebaterBadge = ({ side, name }: { side: "pro" | "con"; name: string }) => (
  <Badge
    className={
      side === "pro"
        ? "bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white shadow-sm"
        : "bg-gradient-to-r from-cyan-500 to-teal-500 text-white shadow-sm"
    }
  >
    {name}
  </Badge>
);

export default function Home() {
  const [topic, setTopic] = useState("Pineapple on pizza: culinary crime or underrated bliss?");
  const [proName, setProName] = useState("Pro");
  const [conName, setConName] = useState("Con");
  const [style, setStyle] = useState("Playful, spicy, Oxford-lite");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);
  const [nudgePro, setNudgePro] = useState("");
  const [nudgeCon, setNudgeCon] = useState("");
  const [round, setRound] = useState(0);
  const [verdict, setVerdict] = useState<
    | null
    | {
        winner: "pro" | "con" | "tie";
        reasoning: string;
        scores: Record<string, unknown>;
      }
  >(null);

  const canStart = topic.trim().length > 3 && !busy;
  const hasDebate = messages.length > 0;

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollToBottom = () => scrollRef.current?.scrollTo({ top: 999999, behavior: "smooth" });

  const timeline = useMemo(() => messages, [messages]);

  async function startDebate() {
    try {
      setBusy(true);
      setVerdict(null);
      setMessages([]);
      setRound(0);
      const res = await fetch("/api/debate/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, proName, conName, style }),
      });
      const data = await res.json();
      if (!res.ok) {
        const overloaded = data?.overloaded || res.status === 503;
        const msg = overloaded ? "Model is overloaded. Try again in a few seconds." : (data?.error || "Failed to start debate");
        throw new Error(msg);
      }
      const proMsg: Msg = { side: "pro", content: data.pro, ts: Date.now() };
      const conMsg: Msg = { side: "con", content: data.con, ts: Date.now() + 1 };
      setMessages([proMsg, conMsg]);
      setRound(1);
      setTimeout(scrollToBottom, 50);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error starting debate";
      alert(msg);
    } finally {
      setBusy(false);
    }
  }

  async function nextRound() {
    if (busy || messages.length === 0) return;
    try {
      setBusy(true);
      // Next: PRO then CON
      const base = messages;
      const proRes = await fetch("/api/debate/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, side: "pro", messages: base, nudge: nudgePro }),
      });
      const proData = await proRes.json();
      if (!proRes.ok) {
        const overloaded = proData?.overloaded || proRes.status === 503;
        const msg = overloaded ? "Model is overloaded. Try again in a moment." : (proData?.error || "Failed to get PRO turn");
        throw new Error(msg);
      }
      const proMsg: Msg = { side: "pro", content: proData.content, ts: Date.now() };
      setMessages((m) => [...m, proMsg]);
      setTimeout(scrollToBottom, 50);

      const conRes = await fetch("/api/debate/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, side: "con", messages: [...base, proMsg], nudge: nudgeCon }),
      });
      const conData = await conRes.json();
      if (!conRes.ok) {
        const overloaded = conData?.overloaded || conRes.status === 503;
        const msg = overloaded ? "Model is overloaded. Try again in a moment." : (conData?.error || "Failed to get CON turn");
        throw new Error(msg);
      }
      const conMsg: Msg = { side: "con", content: conData.content, ts: Date.now() + 1 };
      setMessages((m) => [...m, conMsg]);
      setRound((r) => r + 1);
      setTimeout(scrollToBottom, 50);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error generating round";
      alert(msg);
    } finally {
      setBusy(false);
    }
  }

  async function judgeRound() {
    if (busy || messages.length < 2) return;
    try {
      setBusy(true);
      const res = await fetch("/api/debate/judge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, messages }),
      });
      const data = await res.json();
      if (!res.ok) {
        const overloaded = data?.overloaded || res.status === 503;
        const msg = overloaded ? "Model is overloaded. Try again shortly." : (data?.error || "Judge failed");
        throw new Error(msg);
      }
      setVerdict({ winner: data.winner, reasoning: data.reasoning, scores: data.scores });
      setMessages((m) => [...m, { side: "judge", content: `Winner: ${data.winner.toUpperCase()}\n\n${data.reasoning}`, ts: Date.now() }]);
      setTimeout(scrollToBottom, 50);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Error judging debate";
      alert(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-hidden relative">
      {/* Sexy gradient backdrop */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-32 size-[480px] rounded-full blur-3xl opacity-30 bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-indigo-500" />
        <div className="absolute -bottom-32 -right-32 size-[520px] rounded-full blur-3xl opacity-30 bg-gradient-to-tr from-teal-400 via-cyan-400 to-sky-500" />
      </div>

      <main className="mx-auto max-w-6xl px-6 py-10 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Pocket Debate <span className="bg-clip-text text-transparent bg-gradient-to-r from-fuchsia-500 to-cyan-500">Bot</span>
            </h1>
            <p className="text-sm text-muted-foreground">Two AI debaters. Your nudges. Optional judge. Maximum spice.</p>
          </div>
          <div className="hidden md:flex gap-3 items-center">
            <Badge className="bg-black/5 dark:bg-white/10 text-foreground">Round {round || 0}</Badge>
            <Progress className="w-40" value={Math.min(100, Math.max(5, round * 25))} />
          </div>
        </div>

        {/* Controls */}
        <Card className="backdrop-blur supports-[backdrop-filter]:bg-white/50 dark:supports-[backdrop-filter]:bg-black/30 border-input/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Set the Arena</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-xs text-muted-foreground">Topic</label>
              <Textarea value={topic} onChange={(e) => setTopic(e.target.value)} rows={3} className="resize-none" placeholder="Your spicy topic..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">Pro Name</label>
                <input value={proName} onChange={(e) => setProName(e.target.value)} className="w-full h-9 px-3 rounded-md border bg-background" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">Con Name</label>
                <input value={conName} onChange={(e) => setConName(e.target.value)} className="w-full h-9 px-3 rounded-md border bg-background" />
              </div>
              <div className="col-span-2">
                <label className="text-xs text-muted-foreground">Style</label>
                <input value={style} onChange={(e) => setStyle(e.target.value)} className="w-full h-9 px-3 rounded-md border bg-background" />
              </div>
            </div>

            <div className="col-span-2 flex flex-wrap gap-3 pt-2">
              <Button disabled={!canStart} onClick={startDebate} className="gap-2 bg-gradient-to-r from-fuchsia-600 to-violet-600 text-white">
                <Play className="size-4" /> Start Debate
              </Button>
              <Button disabled={!hasDebate || busy} variant="secondary" onClick={nextRound} className="gap-2">
                <ChevronsRight className="size-4" /> Next Round
              </Button>
              <Button disabled={!hasDebate || busy} variant="outline" onClick={judgeRound} className="gap-2">
                <Scale className="size-4" /> Ask Judge
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Arena */}
        <div className="grid md:grid-cols-[1fr_1fr] gap-6">
          <Card className="overflow-hidden border-input/60">
            <CardHeader className="flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-full bg-gradient-to-tr from-fuchsia-500 to-violet-600" />
                <DebaterBadge side="pro" name={proName} />
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-fuchsia-500" />
                <span className="text-xs text-muted-foreground">Your nudge</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={nudgePro} onChange={(e) => setNudgePro(e.target.value)} placeholder="e.g., Lean into the flavor contrast and cite a chef" rows={2} />
              <div ref={scrollRef} className="max-h-[44vh] overflow-y-auto pr-2">
                {timeline.filter((m) => m.side === "pro").map((m, idx) => (
                  <div key={m.ts + "p" + idx} className="rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/20 border border-fuchsia-200/60 dark:border-fuchsia-900/40 p-3 text-sm leading-6">
                    {m.content}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden border-input/60">
            <CardHeader className="flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-8 rounded-full bg-gradient-to-tr from-cyan-500 to-teal-500" />
                <DebaterBadge side="con" name={conName} />
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-teal-500" />
                <span className="text-xs text-muted-foreground">Your nudge</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={nudgeCon} onChange={(e) => setNudgeCon(e.target.value)} placeholder="e.g., Hit texture mismatch + authenticity angles" rows={2} />
              <div className="max-h-[44vh] overflow-y-auto pr-2">
                {timeline.filter((m) => m.side === "con").map((m, idx) => (
                  <div key={m.ts + "c" + idx} className="rounded-xl bg-teal-50 dark:bg-teal-950/20 border border-teal-200/60 dark:border-teal-900/40 p-3 text-sm leading-6">
                    {m.content}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Judge & Transcript */}
        <Tabs defaultValue="transcript" className="mt-1">
          <TabsList>
            <TabsTrigger value="transcript">Transcript</TabsTrigger>
            <TabsTrigger value="judge">Judge</TabsTrigger>
          </TabsList>
          <TabsContent value="transcript">
            <Card className="border-input/60">
              <CardHeader>
                <CardTitle className="text-base">Live Transcript</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose dark:prose-invert max-w-none text-sm space-y-4">
                  {timeline.map((m, i) => (
                    <div key={m.ts + ":" + i} className="">
                      <div className="mb-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                        {m.side === "pro" ? proName : m.side === "con" ? conName : "Judge"}
                      </div>
                      <div className="rounded-lg border p-3 bg-background/60">
                        {m.content}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="judge">
            <Card className="border-input/60">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Scale className="size-4" /> Judge</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {verdict ? (
                  <div className="space-y-2">
                    <div className="text-sm">Winner: <b className={verdict.winner === "pro" ? "text-fuchsia-600" : verdict.winner === "con" ? "text-teal-600" : ""}>{verdict.winner.toUpperCase()}</b></div>
                    <div className="text-sm leading-6 whitespace-pre-line">{verdict.reasoning}</div>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">Run at least one round and click “Ask Judge”.</div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
