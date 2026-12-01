import {
  ArrowUp,
  Check,
  Database,
  FolderKanban,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Search,
  Sparkles,
} from "lucide-react";
import { LogoMark } from "@/components/sigdata/logo";

const NAV = [
  { icon: FolderKanban, label: "Projetos" },
  { icon: MessageSquare, label: "Workspace", active: true },
  { icon: LayoutDashboard, label: "Painéis" },
  { icon: Database, label: "Fontes" },
];

const SOURCES = ["vendas_2026", "clientes", "metas_regionais"];

const KPIS = [
  { label: "Receita", value: "R$ 4,2 mi", delta: "+12,3%", up: true },
  { label: "Pedidos", value: "18.240", delta: "+6,1%", up: true },
  { label: "Ticket médio", value: "R$ 231", delta: "−1,8%", up: false },
];

const BARS = [
  { region: "Sul", value: 820 },
  { region: "Sudeste", value: 1240 },
  { region: "Nordeste", value: 1380, highlight: true },
  { region: "Norte", value: 410 },
  { region: "C.-Oeste", value: 560 },
];
const BAR_MAX = 1500;

const ROWS = [
  { name: "Fortaleza", region: "Nordeste", value: "R$ 312,4 mil", delta: "+21,0%" },
  { name: "Recife", region: "Nordeste", value: "R$ 284,9 mil", delta: "+17,6%" },
  { name: "Teresina", region: "Nordeste", value: "R$ 198,2 mil", delta: "+15,2%" },
];

/** Linha da tendência semanal no cartão flutuante (viewBox 0 0 120 36). */
const TREND = "M0 30 L12 27 L24 28 L36 22 L48 24 L60 17 L72 19 L84 12 L96 13 L108 7 L120 4";

const pt = (value: number) => value.toLocaleString("pt-BR");

/** Prévia ilustrativa do workspace — só decoração, escondida de leitores de tela. */
const WorkspacePreview = () => (
  <div className="grid h-125 grid-cols-[136px_1fr] overflow-hidden rounded-[18px] bg-background text-foreground">
    <aside className="flex flex-col gap-0.5 border-r border-sidebar-border bg-sidebar p-3">
      <div className="mb-4 flex items-center gap-1.5 px-1">
        <LogoMark className="h-4 w-auto" />
        <span className="text-[11px] font-semibold tracking-wide">SIGDATA</span>
      </div>
      {NAV.map(({ icon: Icon, label, active }) => (
        <div
          key={label}
          className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[10px] ${
            active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-muted-foreground"
          }`}
        >
          <Icon className="size-3" />
          {label}
        </div>
      ))}

      <div className="mt-5 mb-1.5 px-2 text-[8px] font-semibold tracking-wider text-muted-foreground uppercase">
        Datasets
      </div>
      {SOURCES.map((source, index) => (
        <div key={source} className="flex items-center gap-1.5 px-2 py-1 font-mono text-[9px] text-muted-foreground">
          <span className={`size-1.5 rounded-full ${index === 0 ? "bg-chart-2" : "bg-border"}`} />
          {source}
        </div>
      ))}
    </aside>

    <main className="flex min-w-0 flex-col">
      <header className="flex items-center gap-3 border-b border-border px-4 py-2.5">
        <span className="text-[12px] font-semibold">Vendas 2026</span>
        <div className="ml-auto flex w-36 items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[9px] text-muted-foreground">
          <Search className="size-2.5" />
          Buscar
        </div>
        <span className="grid size-5 place-items-center rounded-full bg-primary text-[8px] font-semibold text-primary-foreground">
          LA
        </span>
      </header>

      <div className="flex min-h-0 flex-col gap-3 p-4">
        <div className="ml-auto max-w-[70%] rounded-xl rounded-br-sm bg-muted px-3 py-2 text-[10px]">
          Qual região mais cresceu no trimestre?
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-xs">
          <div className="flex items-center gap-1.5 text-[10px]">
            <span className="grid size-4 place-items-center rounded-full bg-accent">
              <Sparkles className="size-2.5 text-accent-foreground" />
            </span>
            <span>
              O <strong className="font-semibold">Nordeste</strong> liderou, com alta de 18,4% na receita.
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {KPIS.map((kpi) => (
              <div key={kpi.label} className="rounded-lg border border-border px-2.5 py-2">
                <div className="text-[9px] text-muted-foreground">{kpi.label}</div>
                <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums">{kpi.value}</div>
                <div className={`font-mono text-[9px] tabular-nums ${kpi.up ? "text-chart-4" : "text-destructive"}`}>
                  {kpi.delta}
                </div>
              </div>
            ))}
          </div>

          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-[10px] font-medium">Receita por região (R$ mil)</span>
              <span className="text-[8px] text-muted-foreground">1º tri · 2026</span>
            </div>
            <div className="relative h-28">
              {[0, 1, 2].map((line) => (
                <div
                  key={line}
                  className="absolute inset-x-0 border-t border-dashed border-border"
                  style={{ top: `${line * 50}%` }}
                />
              ))}
              <div className="absolute inset-0 flex items-end gap-3 border-b border-border px-1">
                {BARS.map((bar) => (
                  <div key={bar.region} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span
                      className={`font-mono text-[8px] tabular-nums ${bar.highlight ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                    >
                      {pt(bar.value)}
                    </span>
                    <div
                      className={`w-full rounded-t-[3px] ${bar.highlight ? "bg-chart-2" : "bg-chart-3/60"}`}
                      style={{ height: `${(bar.value / BAR_MAX) * 100}%` }}
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-1 flex gap-3 px-1">
              {BARS.map((bar) => (
                <span key={bar.region} className="flex-1 text-center text-[8px] text-muted-foreground">
                  {bar.region}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="grid grid-cols-[1.4fr_1fr_1fr_0.7fr] border-b border-border bg-muted/50 px-3 py-1.5 text-[8px] font-medium text-muted-foreground">
            <span>Município</span>
            <span>Região</span>
            <span className="text-right">Receita</span>
            <span className="text-right">Var.</span>
          </div>
          {ROWS.map((row) => (
            <div
              key={row.name}
              className="grid grid-cols-[1.4fr_1fr_1fr_0.7fr] border-b border-border px-3 py-1.5 text-[9px] last:border-b-0"
            >
              <span className="font-medium">{row.name}</span>
              <span className="text-muted-foreground">{row.region}</span>
              <span className="text-right font-mono tabular-nums">{row.value}</span>
              <span className="text-right font-mono text-chart-4 tabular-nums">{row.delta}</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  </div>
);

/** Cartão flutuante: pergunta sendo feita à IA. */
const PromptCard = () => (
  <div className="flex w-72 items-center gap-2.5 rounded-2xl border border-border bg-card p-2.5 pl-3.5 text-card-foreground shadow-2xl">
    <Sparkles className="size-4 shrink-0 text-ring" />
    <span className="flex-1 truncate text-[12px] text-muted-foreground">E se comparar com 2025?</span>
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
      <ArrowUp className="size-3.5" />
    </span>
  </div>
);

/** Cartão flutuante: painel publicado com tendência. */
const SharedPanelCard = () => (
  <div className="w-60 rounded-2xl border border-border bg-card p-3.5 text-card-foreground shadow-2xl">
    <div className="flex items-center gap-2">
      <span className="grid size-6 place-items-center rounded-full bg-accent">
        <Check className="size-3.5 text-accent-foreground" />
      </span>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold">Painel compartilhado</div>
        <div className="flex items-center gap-1 text-[9px] text-muted-foreground">
          <Link2 className="size-2.5" />
          Link público ativo
        </div>
      </div>
    </div>
    <div className="mt-3 flex items-end justify-between gap-3">
      <div>
        <div className="text-[9px] text-muted-foreground">Receita semanal</div>
        <div className="font-mono text-[15px] font-semibold tabular-nums">R$ 348 mil</div>
      </div>
      <svg viewBox="0 0 120 36" className="h-9 w-24 text-chart-2" fill="none">
        <path d={`${TREND} L120 36 L0 36 Z`} fill="currentColor" opacity={0.12} />
        <path d={TREND} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  </div>
);

export const LoginShowcase = () => (
  <section className="relative hidden overflow-hidden rounded-2xl bg-brand-hero text-brand-hero-foreground lg:block">
    {/* arcos sutis ao fundo */}
    <div aria-hidden className="pointer-events-none absolute -top-40 -left-32 size-130 rounded-full border-56 border-brand-hero-foreground/4" />
    <div aria-hidden className="pointer-events-none absolute -right-40 -bottom-56 size-160 rounded-full border-72 border-brand-hero-foreground/4" />

    <div className="relative z-10 max-w-lg p-10 xl:p-12">
      <span className="text-xs font-semibold tracking-[0.18em] text-brand-hero-foreground/70 uppercase">SIGDATA</span>
      <h2 className="mt-4 text-3xl leading-tight font-medium tracking-tight xl:text-4xl">
        Converse com seus dados e transforme dados em insights.
      </h2>
      <p className="mt-3 max-w-sm text-sm text-brand-hero-foreground/70">
        Consultas, gráficos e indicadores gerados pela IA, prontos para ajustar e compartilhar.
      </p>
    </div>

    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute top-[40%] left-[12%] w-170 origin-top-left transform-[perspective(2000px)_rotateY(-12deg)_rotateX(5deg)_rotateZ(-6deg)]">
        <div className="rounded-[28px] bg-brand-hero-foreground/12 p-2.5 shadow-2xl ring-1 ring-brand-hero-foreground/20">
          <WorkspacePreview />
        </div>
      </div>

      <div className="absolute top-[31%] right-[3%] z-10 -rotate-3">
        <SharedPanelCard />
      </div>
      <div className="absolute bottom-[7%] left-[5%] z-10 -rotate-3">
        <PromptCard />
      </div>
    </div>
  </section>
);
