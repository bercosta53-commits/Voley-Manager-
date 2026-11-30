'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Losango } from './losango';
import { ArrowRight, Minus, Plus, Maximize } from 'lucide-react';
import { grupoDoPonto, setoresDoAlvo } from '@/lib/ambiente-setores';
import { cameraDaVertical, rotulosVisiveis, verticalNoCentro, type CameraRadar } from '@/lib/ambiente-navegacao';
import { ambiente, FAIXAS_AMBIENTE, LIMITE_APROXIMACAO, LIMITE_PROXIMO, type FaixaAmbiente, type PontoAmbiente } from '@/lib/ambiente';
import { DIMENSOES, REGRAS, ROTULO_DIMENSAO, type Dimensao } from '@/lib/prioridade-config';
import { SEGMENTOS, segmentoDe, type LinhaPrioridade } from '@/lib/prioridade-filtros';
import { cn } from '@/lib/utils';
import { DicaConta } from '@/components/ui/dica-conta';
import { resumoDaLinha } from './resumo-linha';

const fmt = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const CURTO: Record<Dimensao, string> = { icp: 'ICP', sinais: 'Sinais', clima: 'Clima', oportunidadeDigital: 'Digital' };
/** o que significa a lacuna, para a decisão */
const LEITURA_LACUNA: Record<Dimensao, string> = {
  icp: 'encaixe fraco no perfil ideal',
  sinais: 'bom encaixe, falta gatilho (timing)',
  clima: 'setor em momento desfavorável',
  oportunidadeDigital: 'pouco espaço na aquisição digital',
};
const COR: Record<FaixaAmbiente, string> = {
  centro: 'var(--vr-ok)',
  proximo: '#7fa37a',
  aproximacao: 'var(--vr-warm)',
  distante: 'var(--vr-border-strong)',
};
const FUNDO: Record<FaixaAmbiente, string> = {
  centro: 'color-mix(in srgb, var(--vr-ok) 22%, var(--vr-surface))',
  proximo: 'color-mix(in srgb, var(--vr-ok) 10%, var(--vr-surface))',
  aproximacao: 'var(--vr-surface-2)',
  distante: 'var(--vr-surface)',
};
const RAIO_FAIXA: Record<FaixaAmbiente, number> = { centro: 0.2, proximo: 0.45, aproximacao: 0.7, distante: 0.95 };
const TAMANHO_TIER = (t: string) => (t === 'A' ? 6 : t === 'B' ? 5 : 3.8);

const nota = (l: LinhaPrioridade, d: Dimensao) => {
  const x = l.visao.dimensoes[d];
  return x.nota !== null && x.entraNoCalculo ? x.nota : null;
};

type AncoraDica = { id: string; x: number; y: number };

function DicaDoAlvo({ ponto, ancora }: { ponto: PontoAmbiente; ancora: AncoraDica }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const resumo = resumoDaLinha(ponto.linha);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const posicionar = () => {
      const { width, height } = el.getBoundingClientRect();
      const margem = 12, distancia = 16;
      const w = window.innerWidth, h = window.innerHeight;
      const esquerda = ancora.x + distancia + width > w - margem;
      const left = Math.max(margem, Math.min(w - width - margem, esquerda ? ancora.x - width - distancia : ancora.x + distancia));
      const top = Math.max(margem, Math.min(h - height - margem, ancora.y + distancia));
      setPos({ left, top });
    };
    posicionar();
    window.addEventListener('resize', posicionar);
    return () => window.removeEventListener('resize', posicionar);
  }, [ancora, ponto]);
  return createPortal(
    <div ref={ref} role="tooltip" aria-label={`Resumo de ${ponto.linha.nome}`}
      className="pointer-events-none fixed z-[80] w-[340px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] overflow-hidden rounded-card border border-border bg-card p-4 text-left shadow-3"
      style={{ left: pos?.left ?? 12, top: pos?.top ?? 12, visibility: pos ? 'visible' : 'hidden' }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug text-foreground">{resumo.nome}</p>
          <p className="mt-1 text-xs text-text-3">{[ponto.linha.verticalMercado, resumo.contexto].filter(Boolean).join(' · ')}</p>
        </div>
        <span className="vr-data shrink-0 rounded-chip border border-border px-2 py-1 text-xs font-semibold">{resumo.numeros?.[0]?.valor}</span>
      </div>
      {ponto.linha.clusterEstrategico && <p className="mt-1 text-xs text-text-2">Cluster: <strong>{ponto.linha.clusterEstrategico.nome}</strong> · {ponto.linha.clusterEstrategico.origem === 'mercado' ? 'mercado registrado' : ponto.linha.clusterEstrategico.origem === 'revisao' ? 'site institucional' : 'ramo tecnológico'}{ponto.linha.clusterEstrategico.revisar ? ' · revisar especialização' : ''}</p>}
      <div className="mt-2 flex items-center gap-1.5 text-xs font-medium">
        <span aria-hidden className="size-2.5 rounded-full" style={{ background: COR[ponto.faixa] }} />
        {FAIXAS_AMBIENTE.find(f => f.id === ponto.faixa)?.rotulo}
        {ponto.faixa !== 'centro' && <span className="text-text-3">· faltam {fmt(ponto.falta)} pt</span>}
      </div>
      <div className="mt-2">
        <Losango dims={ponto.linha.visao.dimensoes} tamanho={220} compacto />
      </div>
      {resumo.fato?.texto && <div className="mt-3 border-t border-border pt-2">
        <p className="text-xs font-medium text-text-3">Evidência comercial{resumo.fato.data ? ` · ${resumo.fato.data}` : ''}</p>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-text-2">{resumo.fato.texto}</p>
      </div>}
      {ponto.lacuna && <p className="mt-2 text-xs text-text-2">Principal lacuna: <strong>{CURTO[ponto.lacuna]}</strong></p>}
      <p className="mt-2 text-xs text-text-3">Clique no ponto para abrir a conta.</p>
    </div>, document.body,
  );
}

function Alvo({
  pontos,
  ocultas,
  destaque,
  onDestaque,
  onSelecionar,
}: {
  pontos: PontoAmbiente[];
  ocultas: Set<FaixaAmbiente>;
  destaque: string | null;
  onDestaque: (id: string | null) => void;
  onSelecionar: (id: string) => void;
}) {
  const [modo, setModo] = useState<'cluster' | 'mercado' | 'eixos'>('cluster');
  const L = 900;
  const c = L / 2;
  const R = 320;
  const [zoom, setZoom] = useState(1);
  const [verticalSelecionada, setVerticalSelecionada] = useState<string | null>(null);
  const [verticalHover, setVerticalHover] = useState<string | null>(null);
  const [verticalCamera, setVerticalCamera] = useState<string | null>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const miniJanela = useRef<SVGRectElement>(null);
  const atualizarOverlay = useRef<(v: CameraRadar) => void>(() => {});
  const nomeVertical = (p: PontoAmbiente) => grupoDoPonto(p, modo === 'mercado' ? 'mercado' : 'cluster');
  const [ancoraDica, setAncoraDica] = useState<AncoraDica | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const atual = useRef({ zoom: 1, x: 0, y: 0 });
  const alvo = useRef({ zoom: 1, x: 0, y: 0 });
  const frame = useRef<number | null>(null);
  const arrasto = useRef<{ x: number; y: number; sx: number; sy: number; moveu: boolean } | null>(null);
  const suprimirClique = useRef(false);
  const pizza = useMemo(() => setoresDoAlvo(pontos, modo === 'mercado' ? 'mercado' : 'cluster'), [pontos, modo]);
  const selecionada = pizza.setores.find(s => s.nome === verticalSelecionada)?.nome ?? null;
  const hoverConta = pontos.find(p => p.linha.contaId === destaque);
  const focoVertical = modo !== 'eixos' ? (verticalHover ?? selecionada ?? (hoverConta ? nomeVertical(hoverConta) : null) ?? verticalCamera) : null;
  const realceVertical = modo !== 'eixos' ? (verticalHover ?? selecionada) : null;
  const resumoVertical = useMemo(() => {
    if (!focoVertical) return null;
    const ps = pontos.filter(p => grupoDoPonto(p, modo === 'mercado' ? 'mercado' : 'cluster') === focoVertical);
    if (!ps.length) return null;
    return { nome: focoVertical, total: ps.length, faixas: FAIXAS_AMBIENTE.map(f => ({ ...f, n: ps.filter(p => p.faixa === f.id).length })) };
  }, [pontos, focoVertical, modo]);
  useLayoutEffect(() => {
    atualizarOverlay.current = v => {
      const el = overlay.current;
      if (!el) return;
      const largura = el.clientWidth;
      const labels = modo !== 'eixos' ? rotulosVisiveis(pizza.setores, v, largura, selecionada) : [];
      const mapa = new Map(labels.map(l => [l.nome, l]));
      for (const node of el.querySelectorAll<HTMLElement>('[data-vertical-label]')) {
        const l = mapa.get(node.dataset.verticalLabel ?? '');
        node.style.display = l ? 'block' : 'none';
        if (l) { node.style.left = `${l.x}px`; node.style.top = `${l.y}px`; }
      }
      if (miniJanela.current) {
        miniJanela.current.setAttribute('x', String(v.x));
        miniJanela.current.setAttribute('y', String(v.y));
        miniJanela.current.setAttribute('width', String(L/v.zoom));
        miniJanela.current.setAttribute('height', String(L/v.zoom));
      }
      const contexto = modo !== 'eixos' && v.zoom > 1.05 ? verticalNoCentro(pizza.setores, v) : null;
      setVerticalCamera(prev => prev === contexto ? prev : contexto);
    };
    atualizarOverlay.current(atual.current);
    const observer = new ResizeObserver(() => atualizarOverlay.current(atual.current));
    if (overlay.current) observer.observe(overlay.current);
    return () => observer.disconnect();
  }, [pizza, modo, selecionada, zoom, L]);

  // Atualiza somente a câmera vetorial, sem recalcular os pontos ou o layout da página por frame.
  const desenhar = useCallback((v: { zoom: number; x: number; y: number }) => {
    atual.current = v;
    svg.current?.setAttribute('viewBox', `${v.x} ${v.y} ${L / v.zoom} ${L / v.zoom}`);
    atualizarOverlay.current(v);
  }, [L]);
  const animar = useCallback(() => {
    if (frame.current !== null) return;
    const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function passo() {
      const a = atual.current, b = alvo.current;
      const pronto = reduz || (Math.abs(a.zoom - b.zoom) < 0.002 && Math.hypot(a.x - b.x, a.y - b.y) < 0.2);
      desenhar(pronto ? { ...b } : { zoom: a.zoom + (b.zoom - a.zoom) * 0.22, x: a.x + (b.x - a.x) * 0.22, y: a.y + (b.y - a.y) * 0.22 });
      frame.current = pronto ? null : requestAnimationFrame(passo);
    }
    frame.current = requestAnimationFrame(passo);
  }, [desenhar]);
  const mudarZoom = useCallback((valor: number, px = 0.5, py = 0.5) => {
    const a = alvo.current;
    const z = Math.max(1, Math.min(4, valor));
    const lado = L / z, max = L - lado;
    alvo.current = {
      zoom: z,
      x: Math.max(0, Math.min(max, a.x + px * (L / a.zoom - lado))),
      y: Math.max(0, Math.min(max, a.y + py * (L / a.zoom - lado))),
    };
    setAncoraDica(null);
    onDestaque(null);
    if (z === 1) { setVerticalSelecionada(null); setVerticalHover(null); }
    setZoom(z);
    animar();
  }, [L, animar, onDestaque]);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1);
      const z = alvo.current.zoom;
      // No limite, devolve a rolagem à página; pinça do trackpad permanece no gráfico.
      if (!e.ctrlKey && ((z <= 1 && delta > 0) || (z >= 4 && delta < 0))) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (r.width && r.height) mudarZoom(z * Math.exp(-delta * 0.002), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => {
      el.removeEventListener('wheel', roda);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [mudarZoom]);
  const irParaVertical = (s: (typeof pizza.setores)[number]) => {
    if (selecionada === s.nome) { mudarZoom(1); return; }
    setVerticalSelecionada(s.nome);
    setVerticalHover(null);
    setAncoraDica(null);
    onDestaque(null);
    const v = cameraDaVertical(s);
    alvo.current = v;
    setZoom(v.zoom);
    animar();
    svg.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  };
  const ativo = ancoraDica ? pontos.find(p => p.linha.contaId === ancoraDica.id && !ocultas.has(p.faixa)) : undefined;
  const mostrarDica = (id: string, x: number, y: number) => {
    if (arrasto.current?.moveu || frame.current !== null) return;
    setAncoraDica({ id, x, y });
    onDestaque(id);
  };
  const fecharDica = () => { setAncoraDica(null); onDestaque(null); };
  // os maiores por cima: distante primeiro, centro por último
  const ordem: FaixaAmbiente[] = ['distante', 'aproximacao', 'proximo', 'centro'];
  const visiveis = pontos.filter(p => !ocultas.has(p.faixa)).sort((a, b) => ordem.indexOf(a.faixa) - ordem.indexOf(b.faixa));
  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-control border border-border p-0.5" aria-label="Organização do gráfico">
          {(['cluster', 'mercado', 'eixos'] as const).map(m => (
            <button key={m} type="button" aria-pressed={modo === m} onClick={() => { setModo(m); setVerticalSelecionada(null); setVerticalHover(null); mudarZoom(1); }} className={cn('rounded-chip px-2 py-1 text-xs font-medium', modo === m ? 'bg-secondary text-foreground' : 'text-text-3 hover:text-foreground')}>
              {m === 'cluster' ? 'Por cluster' : m === 'mercado' ? 'Por mercado' : 'Por eixos'}
            </button>
          ))}
        </div>
        {zoom > 1.05 && focoVertical && <p className="min-w-0 text-xs font-medium text-text-2" aria-live="polite">Explorando: <span className="text-foreground">{focoVertical}</span></p>}
        <div className="flex items-center gap-1" aria-label="Zoom do radar">
          <button type="button" aria-label="Diminuir zoom" title="Diminuir zoom" disabled={zoom <= 1} onClick={() => mudarZoom(alvo.current.zoom / 1.25)} className="grid size-8 place-items-center rounded-control border border-border disabled:opacity-30"><Minus className="size-4" /></button>
          <button type="button" aria-label="Restaurar zoom" title="Restaurar zoom" onClick={() => mudarZoom(1)} className="vr-data inline-flex min-h-8 items-center gap-1.5 rounded-control border border-border px-2 py-1.5 text-xs"><Maximize aria-hidden className="size-3.5" />{Math.round(zoom * 100)}%</button>
          <button type="button" aria-label="Aumentar zoom" title="Aumentar zoom" disabled={zoom >= 4} onClick={() => mudarZoom(alvo.current.zoom * 1.25)} className="grid size-8 place-items-center rounded-control border border-border disabled:opacity-30"><Plus className="size-4" /></button>
        </div>
      </div>
      <div className="relative mx-auto w-full max-w-[900px] overflow-hidden rounded-control">
      <svg ref={svg} viewBox={`0 0 ${L} ${L}`}
        className={cn('block aspect-square w-full select-none', zoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : 'touch-pan-y')}
        onPointerDown={e => {
          suprimirClique.current = false;
          fecharDica();
          if (alvo.current.zoom <= 1 || e.button !== 0) return;
          if (frame.current !== null) cancelAnimationFrame(frame.current);
          frame.current = null;
          alvo.current = { ...atual.current };
          arrasto.current = { x: e.clientX, y: e.clientY, sx: atual.current.x, sy: atual.current.y, moveu: false };
        }}
        onPointerMove={e => {
          const a = arrasto.current;
          if (!a || !e.buttons) return;
          const dx = e.clientX - a.x, dy = e.clientY - a.y;
          if (!a.moveu && Math.hypot(dx, dy) < 5) return;
          if (!a.moveu) e.currentTarget.setPointerCapture(e.pointerId);
          a.moveu = true;
          suprimirClique.current = true;
          const r = e.currentTarget.getBoundingClientRect();
          const z = atual.current.zoom, lado = L / z, max = L - lado;
          if (!r.width || !r.height) return;
          const v = { zoom: z, x: Math.max(0, Math.min(max, a.sx - dx * lado / r.width)), y: Math.max(0, Math.min(max, a.sy - dy * lado / r.height)) };
          alvo.current = v;
          desenhar(v);
        }}
        onPointerUp={() => { arrasto.current = null; setZoom(alvo.current.zoom); }}
        onPointerCancel={() => { arrasto.current = null; suprimirClique.current = false; setZoom(alvo.current.zoom); }}
        onPointerLeave={() => { if (!arrasto.current?.moveu) arrasto.current = null; fecharDica(); }}
        onClickCapture={e => { if (suprimirClique.current) { e.stopPropagation(); suprimirClique.current = false; } }} role="img" aria-label={`Ambiente das contas: ${FAIXAS_AMBIENTE.map(f => `${f.rotulo} ${pontos.filter(p => p.faixa === f.id).length}`).join(', ')}`}>
        {[...ordem].map(f => (
          <circle key={f} cx={c} cy={c} r={R * RAIO_FAIXA[f]} fill={FUNDO[f]} stroke="var(--vr-border)" strokeWidth={1} />
        ))}
        {modo !== 'eixos' ? (
          <g aria-label="Verticais em ordem alfabética">
            {pizza.setores.map(s => {
              const r = R * 0.95;
              const rotuloR = r + 15;
              const esquerda = Math.cos(s.meio) < -0.001;
              const giro = s.meio * 180 / Math.PI + (esquerda ? 180 : 0);
              const x = c + Math.cos(s.meio) * rotuloR, y = c + Math.sin(s.meio) * rotuloR;
              const nome = s.nome.length > 18 ? s.nome.split(/\s+/) : [s.nome];
              const meio = Math.ceil(nome.length / 2);
              const linhas = nome.length > 1 ? [nome.slice(0, meio).join(' '), nome.slice(meio).join(' ')] : nome;
              return <g key={s.nome}>
                <title>{`${s.nome} · ${s.n} contas`}</title>
                {pizza.setores.length > 1 && <line x1={c} y1={c} x2={c + Math.cos(s.inicio) * r} y2={c + Math.sin(s.inicio) * r} stroke="var(--vr-border-strong)" strokeWidth={1} strokeOpacity={0.8} />}
                <text transform={`translate(${x} ${y}) rotate(${giro})`} dominantBaseline="middle" textAnchor={esquerda ? 'end' : 'start'} className="fill-text-2 font-medium" fontSize={14}>
                  {linhas.map((linha, i) => <tspan key={i} x={0} dy={i === 0 ? (linhas.length > 1 ? -8 : 0) : 16}>{linha}</tspan>)}
                </text>
              </g>;
            })}
          </g>
        ) : <>
        {/* eixos: a conta fica do lado da dimensão que a afasta do centro */}
        {DIMENSOES.map(d => {
          const [dx, dy] = ({ icp: [0, -1], sinais: [1, 0], clima: [0, 1], oportunidadeDigital: [-1, 0] } as const)[d];
          return <line key={d} x1={c + dx * R * 0.2} y1={c + dy * R * 0.2} x2={c + dx * R} y2={c + dy * R} stroke="var(--vr-border)" strokeDasharray="3 4" />;
        })}
        <text x={c} y={16} textAnchor="middle" className="fill-text-2 text-xs font-medium">ICP forte</text>
        <text x={c} y={L - 6} textAnchor="middle" className="fill-text-2 text-xs font-medium">Clima favorável</text>
        <text x={L - 4} y={c - 8} textAnchor="end" className="fill-text-2 text-xs font-medium">Sinais fortes</text>
        <text x={4} y={c - 8} className="fill-text-2 text-xs font-medium">Digital com espaço</text>
        {/* rótulos das faixas na diagonal de cima à direita (ICP e Sinais fortes juntos são raros: fica livre) */}
        {(['proximo', 'aproximacao', 'distante'] as FaixaAmbiente[]).map(f => {
          const r = R * (RAIO_FAIXA[f] - 0.05);
          return (
            <text key={f} x={c + r * 0.707} y={c - r * 0.707} textAnchor="middle" className="fill-text-3 text-xs" style={{ paintOrder: 'stroke', stroke: 'var(--vr-surface)', strokeWidth: 3 }}>
              {FAIXAS_AMBIENTE.find(x => x.id === f)!.rotulo}
            </text>
          );
        })}
        </>}
        <text x={c} y={c + 4} textAnchor="middle" className="fill-ok text-xs font-semibold" style={{ paintOrder: 'stroke', stroke: 'var(--vr-surface)', strokeWidth: 3 }}>
          sweet spot
        </text>

        {visiveis.map(p => {
          const angulo = modo !== 'eixos' ? (pizza.angulos.get(p.linha.contaId) ?? p.angulo) : p.angulo;
          const x = c + Math.cos(angulo) * p.raio * R;
          const y = c + Math.sin(angulo) * p.raio * R;
          const r = TAMANHO_TIER(p.linha.tier);
          const on = destaque === p.linha.contaId;
          return (
            <circle
              key={p.linha.contaId}
              cx={x}
              cy={y}
              r={on ? r + 3 : r}
              fill={p.aInvestigar ? 'var(--vr-surface)' : COR[p.faixa]}
              stroke={p.aInvestigar ? COR[p.faixa] : on ? 'var(--vr-text)' : 'var(--vr-surface)'}
              strokeWidth={p.aInvestigar ? 2 : on ? 2 : 1}
              opacity={realceVertical && nomeVertical(p) !== realceVertical ? (on ? 1 : 0.18) : destaque && !on ? 0.55 : 1}
              className="cursor-pointer"
              onMouseEnter={e => mostrarDica(p.linha.contaId, e.clientX, e.clientY)}
              onMouseMove={e => { if (ancoraDica?.id !== p.linha.contaId) mostrarDica(p.linha.contaId, e.clientX, e.clientY); }}
              onMouseLeave={fecharDica}
              onClick={() => { fecharDica(); onSelecionar(p.linha.contaId); }}
              tabIndex={0}
              role="button"
              aria-label={p.linha.nome}
              onFocus={e => { const r = e.currentTarget.getBoundingClientRect(); mostrarDica(p.linha.contaId, r.right, r.top + r.height / 2); }}
              onBlur={fecharDica}
              onKeyDown={e => { if (e.key === "Escape") fecharDica(); if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fecharDica(); onSelecionar(p.linha.contaId); } }}
            />
          );
        })}
      </svg>
      <div ref={overlay} className="pointer-events-none absolute inset-0" aria-hidden="true">
        {modo !== 'eixos' && pizza.setores.map(s => <span key={s.nome} data-vertical-label={s.nome}
          className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-chip border border-border bg-card/95 px-2 py-1 text-xs font-semibold text-foreground shadow-1"
          style={{ display: 'none' }}>{s.nome}</span>)}
      </div>
      {zoom > 1.05 && (
        <div className="absolute bottom-2 right-2 w-[104px] rounded-control border border-border bg-card/95 p-1.5 shadow-2 sm:w-[140px]" aria-label="Minimapa de navegação">
          <p className="mb-1 px-1 text-xs font-medium text-text-3">Visão geral</p>
          <svg viewBox={`0 0 ${L} ${L}`} className="block w-full" role="img" aria-label="Região ampliada no radar">
            {[...ordem].map(f => <circle key={f} cx={c} cy={c} r={R*RAIO_FAIXA[f]} fill={FUNDO[f]} stroke="var(--vr-border-strong)" strokeWidth={5}/>)}
            {modo !== 'eixos' && pizza.setores.map(s => <line key={s.nome} x1={c} y1={c} x2={c+Math.cos(s.inicio)*R*.95} y2={c+Math.sin(s.inicio)*R*.95} stroke="var(--vr-border-strong)" strokeWidth={4}/>)}
            {visiveis.map(p => { const a = modo !== 'eixos' ? (pizza.angulos.get(p.linha.contaId) ?? p.angulo) : p.angulo; return <circle key={p.linha.contaId} cx={c+Math.cos(a)*p.raio*R} cy={c+Math.sin(a)*p.raio*R} r={7} fill={COR[p.faixa]}/>; })}
            <rect ref={miniJanela} x={0} y={0} width={L} height={L} fill="var(--vr-ok)" fillOpacity={0.12} stroke="var(--vr-ok)" strokeWidth={10} />
          </svg>
        </div>
      )}
      </div>
      {modo !== 'eixos' && pizza.setores.length > 0 && (
        <section className="mx-auto mt-4 max-w-[900px] rounded-control border border-border bg-card" aria-label="Legenda das verticais">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold">{modo === 'cluster' ? 'Clusters estratégicos' : 'Verticais de mercado'}</h3>
            <p className="vr-data text-xs text-text-3">{pizza.setores.length} grupos · {pontos.length} contas</p>
          </div>
          <ul className="grid grid-cols-1 gap-px bg-[var(--vr-border)] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pizza.setores.map(s => (
              <li key={s.nome} className="min-w-0 bg-card">
                <button type="button" aria-pressed={selecionada === s.nome} aria-label={`Explorar ${s.nome}`} onMouseEnter={() => setVerticalHover(s.nome)} onMouseLeave={() => setVerticalHover(null)} onFocus={() => setVerticalHover(s.nome)} onBlur={() => setVerticalHover(null)} onClick={() => irParaVertical(s)} className={cn("flex w-full min-w-0 items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary focus-visible:bg-secondary", selecionada === s.nome && "bg-ok/10")}>
                <span className="min-w-0 text-xs font-medium leading-snug text-text-2">{s.nome}</span>
                <span className="vr-data min-w-8 shrink-0 rounded-chip bg-secondary px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-foreground">{s.n}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="px-4 py-2 text-xs text-text-3">Fatias iguais. Passe o mouse para destacar um grupo ou clique para explorar.</p>
        </section>
      )}
      {resumoVertical && (
        <section aria-label="Resumo da vertical" className="mx-auto mt-3 max-w-[900px] rounded-control border border-border bg-card p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">{resumoVertical.nome}</h3>
            <p className="vr-data text-xs text-text-3">{resumoVertical.total} contas no recorte</p>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {resumoVertical.faixas.map(f => <div key={f.id} className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs text-text-3"><span className="size-2 shrink-0 rounded-full" style={{background:COR[f.id]}}/>{f.rotulo}</p>
              <p className="vr-data mt-1 text-lg font-semibold">{f.n}</p>
            </div>)}
          </div>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
            {resumoVertical.faixas.map(f => <span key={f.id} style={{width:`${100*f.n/resumoVertical.total}%`,background:COR[f.id]}}/>)}
          </div>
        </section>
      )}
      <p className="mx-auto mt-3 max-w-[900px] text-xs text-text-3">Role sobre o radar ou use + e − para aproximar. Arraste para explorar; clique na porcentagem para voltar à visão geral.</p>
      {ativo && ancoraDica && <DicaDoAlvo ponto={ativo} ancora={ancoraDica} />}
    </div>
  );
}

function Lista({
  titulo,
  ajuda,
  itens,
  vazio,
  detalhe,
  onDestaque,
  onSelecionar,
  limite = 6,
}: {
  titulo: string;
  ajuda: string;
  itens: PontoAmbiente[];
  vazio: string;
  detalhe: (p: PontoAmbiente) => React.ReactNode;
  onDestaque: (id: string | null) => void;
  onSelecionar: (id: string) => void;
  limite?: number;
}) {
  const [todos, setTodos] = useState(false);
  const mostrar = todos ? itens : itens.slice(0, limite);
  return (
    <section>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {titulo} <span className="vr-data font-normal text-text-3">{itens.length}</span>
        </h3>
      </div>
      <p className="mt-0.5 text-xs text-text-3">{ajuda}</p>
      {itens.length === 0 ? (
        <p className="mt-2 text-xs text-text-3">{vazio}</p>
      ) : (
        <ul className="mt-1.5 divide-y divide-border">
          {mostrar.map(p => (
            <li key={p.linha.contaId}>
              <DicaConta resumo={resumoDaLinha(p.linha)} lado="left">
              <button
                type="button"
                onMouseEnter={() => onDestaque(p.linha.contaId)}
                onMouseLeave={() => onDestaque(null)}
                onFocus={() => onDestaque(p.linha.contaId)}
                onBlur={() => onDestaque(null)}
                onClick={() => onSelecionar(p.linha.contaId)}
                className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-control px-2 py-2 text-left hover:bg-[var(--vr-surface-2)]"
              >
                <span aria-hidden className="size-2.5 rounded-full" style={p.aInvestigar ? { border: `2px solid ${COR[p.faixa]}` } : { background: COR[p.faixa] }} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">
                    {p.linha.nome} <span className="vr-data text-xs font-normal text-text-3">Tier {p.linha.tier}</span>
                  </span>
                  <span className="block truncate text-xs text-text-2">{detalhe(p)}</span>
                </span>
                <ArrowRight aria-hidden className="size-3.5 text-text-3" />
              </button>
              </DicaConta>
            </li>
          ))}
        </ul>
      )}
      {itens.length > limite && (
        <button type="button" onClick={() => setTodos(v => !v)} className="mt-1 text-xs font-medium text-text-2 underline decoration-border-strong underline-offset-2 hover:text-foreground">
          {todos ? 'Mostrar menos' : `Ver todas (${itens.length})`}
        </button>
      )}
    </section>
  );
}

/**
 * Ambiente de decisão do Radar: as contas num alvo cujo centro é o sweet spot (lib/ambiente.ts) e, ao lado, a
 * decisão de abordagem que o cruzamento dos quatro eixos sustenta: abordar agora, investigar antes, acompanhar
 * o gatilho, e o que afasta a base do centro. Respeita os filtros da tela; clicar abre o painel da conta.
 */
export function AmbienteDecisao({ linhas, onSelecionar }: { linhas: LinhaPrioridade[]; onSelecionar: (id: string) => void }) {
  const a = useMemo(() => ambiente(linhas), [linhas]);
  const conciliacao = useMemo(() => {
    const porId = new Map(a.pontos.map(p => [p.linha.contaId, p.faixa]));
    return SEGMENTOS.map(s => {
      const ls = linhas.filter(l => segmentoDe(l.visao) === s.id);
      return { ...s, total: ls.length, faixas: FAIXAS_AMBIENTE.map(f => ls.filter(l => porId.get(l.contaId) === f.id).length), fora: ls.filter(l => !porId.has(l.contaId)).length };
    }).filter(s => s.total > 0);
  }, [a, linhas]);
  const [destaque, setDestaque] = useState<string | null>(null);
  const [ocultas, setOcultas] = useState<Set<FaixaAmbiente>>(new Set());
  const porFalta = (x: PontoAmbiente, y: PontoAmbiente) => x.falta - y.falta || (nota(y.linha, 'sinais') ?? 0) - (nota(x.linha, 'sinais') ?? 0) || x.linha.nome.localeCompare(y.linha.nome);

  const abordar = a.pontos.filter(p => p.faixa === 'centro' || (p.faixa === 'proximo' && !p.aInvestigar)).sort(porFalta);
  const investigar = a.pontos.filter(p => p.aInvestigar && p.faixa === 'proximo').sort(porFalta);
  // bom encaixe esperando gatilho: ICP no mínimo, o que afasta é Sinais
  const acompanhar = a.pontos
    .filter(p => p.faixa === 'aproximacao' && !p.aInvestigar && p.lacuna === 'sinais' && (nota(p.linha, 'icp') ?? 0) >= REGRAS.A2.minimos.icp)
    .sort(porFalta);
  const foraDoCentro = a.pontos.length - a.porFaixa.centro;
  const lacunas = DIMENSOES.map(d => ({ d, n: a.porLacuna[d] })).filter(x => x.n > 0).sort((x, y) => y.n - x.n);
  const maxLacuna = Math.max(1, ...lacunas.map(x => x.n));

  const falta = (p: PontoAmbiente) => {
    if (p.faixa === 'centro') return p.linha.evidencia?.texto ?? 'No sweet spot';
    const motivo = p.linha.visao.motivosClassificacao[0];
    return `Faltam ${fmt(p.falta)} pt${p.lacuna ? ` · ${CURTO[p.lacuna]}` : ''}${motivo ? ` · ${motivo.replace(/, falta .*/, '')}` : ''}`;
  };

  return (
    <div className="grid min-w-0 gap-5">
      <section className="vr-card min-w-0 p-4 md:p-6" aria-labelledby="ambiente-t">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="ambiente-t" className="text-lg font-semibold tracking-tight">
              Proximidade do Sweet Spot
            </h2>
            <p className="mt-0.5 max-w-xl text-xs text-text-3">
              Centro = sweet spot. Por cluster, cada fatia de área igual agrupa empresas por especialização de mercado ou ramo tecnológico; por mercado, mantém a taxonomia original; por eixos, mostra a força da conta. A distância ao centro continua mostrando os pontos de nota que faltam. Ponto vazado: uma dimensão ainda sem avaliação. Tamanho = Tier.
            </p>
          </div>
        </div>
        <p className="mt-2 text-xs text-text-2"><strong>{linhas.length} contas no recorte atual.</strong> As faixas medem distância ao Sweet Spot, não classes A1–C. A1 + A2 = Sweet Spot; hotspot é um subconjunto.</p>
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Faixas do ambiente (clique para mostrar ou esconder)">
          {FAIXAS_AMBIENTE.map(f => {
            const off = ocultas.has(f.id);
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={!off}
                title={f.descricao}
                onClick={() => setOcultas(s => (s.has(f.id) ? new Set([...s].filter(x => x !== f.id)) : new Set([...s, f.id])))}
                className={cn('inline-flex items-center gap-1.5 rounded-chip border px-2 py-1 text-xs', off ? 'border-border text-text-3 line-through' : 'border-border-strong bg-card')}
              >
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: COR[f.id] }} />
                {f.rotulo}
                <span className="vr-data font-semibold">{a.porFaixa[f.id]}</span>
              </button>
            );
          })}
          {a.semDados > 0 && <span className="self-center text-xs text-text-3">· {a.semDados} fora do mapa (2 ou mais dimensões sem avaliação)</span>}
        </div>
        <div className="mt-2">
          <Alvo pontos={a.pontos} ocultas={ocultas} destaque={destaque} onDestaque={setDestaque} onSelecionar={onSelecionar} />
        </div>
        <p className="mt-2 text-xs text-text-3">
          Próximo: falta até {fmt(LIMITE_PROXIMO)} ponto de nota · em aproximação: até {fmt(LIMITE_APROXIMACAO)} · leitura visual, não muda nota nem classe.
        </p>
        <details className="mt-3 rounded-control border border-border px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">Conferir classes × proximidade ({linhas.length} contas)</summary>
          <p className="mt-2 text-xs text-text-3">Mesmo recorte do radar, incluindo faixas ocultadas na visualização. Cada conta aparece uma vez.</p>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-xs" aria-label="Conciliação de classes e proximidade">
              <thead><tr className="border-b border-border text-left"><th className="p-2">Classe</th>{FAIXAS_AMBIENTE.map(f => <th key={f.id} className="p-2 text-right">{f.rotulo}</th>)}{a.semDados > 0 && <th className="p-2 text-right">Fora do mapa</th>}<th className="p-2 text-right">Total</th></tr></thead>
              <tbody>{conciliacao.map(s => <tr key={s.id} className="border-b border-border"><th scope="row" className="p-2 text-left font-medium">{s.rotulo}</th>{s.faixas.map((n,i) => <td key={i} className="vr-data p-2 text-right">{n}</td>)}{a.semDados > 0 && <td className="vr-data p-2 text-right">{s.fora}</td>}<td className="vr-data p-2 text-right font-semibold">{s.total}</td></tr>)}</tbody>
              <tfoot><tr><th scope="row" className="p-2 text-left">Total</th>{FAIXAS_AMBIENTE.map(f => <td key={f.id} className="vr-data p-2 text-right font-semibold">{a.porFaixa[f.id]}</td>)}{a.semDados > 0 && <td className="vr-data p-2 text-right font-semibold">{a.semDados}</td>}<td className="vr-data p-2 text-right font-semibold">{linhas.length}</td></tr></tfoot>
            </table>
          </div>
        </details>
      </section>

      <section className="vr-card grid min-w-0 gap-6 p-4 md:grid-cols-2 md:p-6" aria-label="Decisão de abordagem">
        <div className="md:col-span-2">
          <h2 className="text-lg font-semibold tracking-tight">Decisão de abordagem</h2>
          <p className="mt-0.5 text-xs text-text-3">O que o cruzamento de ICP, sinais, clima e aquisição digital indica fazer com cada conta.</p>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
        <Lista
          titulo="Priorizar avaliação comercial"
          ajuda="Sweet spot ou próximo com avaliação completa; proximidade não significa hotspot nem autorização de abordagem"
          itens={abordar}
          vazio="Nenhuma conta no centro ou próxima no recorte atual."
          detalhe={falta}
          onDestaque={setDestaque}
          onSelecionar={onSelecionar}
        />
        <Lista
          titulo="Investigar antes"
          ajuda="Perto do centro, mas com uma dimensão sem avaliação: confirmar antes de abordar"
          itens={investigar}
          vazio="Nenhuma conta perto do centro dependendo de investigação."
          detalhe={p => {
            const inv = p.linha.visao.investigacao;
            const d = p.linha.visao.dimensoesFaltantes[0];
            return inv?.notaMinimaParaSweet != null && d
              ? `Avaliar ${ROTULO_DIMENSAO[d]}: com nota ≥ ${fmt(Math.ceil(inv.notaMinimaParaSweet * 10 - 1e-6) / 10)} entra no sweet spot`
              : d
                ? `Avaliar ${ROTULO_DIMENSAO[d]} · faltam ao menos ${fmt(p.falta)} pt`
                : falta(p);
          }}
          onDestaque={setDestaque}
          onSelecionar={onSelecionar}
          limite={4}
        />
        </div>
        <div className="flex min-w-0 flex-col gap-6 md:border-l md:border-border md:pl-6">
        <Lista
          titulo="Acompanhar o gatilho"
          ajuda="Bom encaixe (ICP no mínimo), mas sem sinal forte: monitorar e abordar quando surgir o gatilho"
          itens={acompanhar}
          vazio="Nenhuma conta de bom encaixe esperando gatilho."
          detalhe={falta}
          onDestaque={setDestaque}
          onSelecionar={onSelecionar}
          limite={4}
        />
        {lacunas.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold">O que afasta a base do centro</h3>
            <p className="mt-0.5 text-xs text-text-3">Dimensão que mais pesa em cada uma das {foraDoCentro} contas fora do sweet spot</p>
            <ul className="mt-2 flex flex-col gap-2">
              {lacunas.map(({ d, n }) => (
                <li key={d} className="text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span>
                      <span className="font-medium">{ROTULO_DIMENSAO[d]}</span> <span className="text-xs text-text-3">· {LEITURA_LACUNA[d]}</span>
                    </span>
                    <span className="vr-data text-xs font-semibold">
                      {n} <span className="font-normal text-text-3">({Math.round((n / Math.max(1, foraDoCentro)) * 100)}%)</span>
                    </span>
                  </div>
                  <span className="mt-1 block h-1.5 rounded-full bg-[var(--vr-surface-3)]" aria-hidden>
                    <span className="block h-full rounded-full bg-foreground/75" style={{ width: `${(n / maxLacuna) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        </div>
      </section>
    </div>
  );
}
