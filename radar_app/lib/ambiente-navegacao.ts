export type CameraRadar = { zoom: number; x: number; y: number };
type Setor = { nome: string; inicio: number; fim: number; meio: number };
export const LADO_RADAR = 900;
export const CENTRO_RADAR = 450;
export const RAIO_RADAR = 320;
const TAU = Math.PI * 2;
const limitar = (x: number, max: number) => Math.max(0, Math.min(max, x));

export function cameraDaVertical(s: Setor, zoom = 2.5): CameraRadar {
  const lado = LADO_RADAR / zoom;
  const r = RAIO_RADAR * 0.45;
  return { zoom, x: limitar(CENTRO_RADAR + Math.cos(s.meio) * r - lado / 2, LADO_RADAR - lado), y: limitar(CENTRO_RADAR + Math.sin(s.meio) * r - lado / 2, LADO_RADAR - lado) };
}
export function verticalNoCentro(setores: Setor[], v: CameraRadar): string | null {
  const x = v.x + LADO_RADAR / v.zoom / 2 - CENTRO_RADAR;
  const y = v.y + LADO_RADAR / v.zoom / 2 - CENTRO_RADAR;
  if (Math.hypot(x, y) < 30 || Math.hypot(x, y) > RAIO_RADAR * 0.95) return null;
  const ang = ((Math.atan2(y, x) + Math.PI / 2) % TAU + TAU) % TAU - Math.PI / 2;
  return setores.find(s => ang >= s.inicio && ang < s.fim)?.nome ?? null;
}

/** Procura pontos internos à fatia e à câmera. Coordenadas em pixels da tela, não ampliadas pelo zoom.
 * Os rótulos disputam espaço; prioriza a vertical ativa e evita sobreposição. */
export function rotulosVisiveis(setores: Setor[], v: CameraRadar, largura: number, ativa?: string | null) {
  if (v.zoom <= 1.05 || largura < 100) return [];
  const lado = LADO_RADAR / v.zoom, escala = largura / lado;
  const caixas: { nome: string; x: number; y: number; w: number }[] = [];
  const ordenados = [...setores].sort((a, b) => Number(b.nome === ativa) - Number(a.nome === ativa));
  for (const s of ordenados) {
    const w = Math.min(largura - 20, Math.max(68, s.nome.length * 7.4 + 20));
    const candidatos: { x: number; y: number; peso: number }[] = [];
    for (const r of [0.87, 0.73, 0.60, 0.45, 0.30, 0.94]) {
      for (const f of [0.5, 0.32, 0.68]) {
        const a = s.inicio + (s.fim - s.inicio) * f;
        const x = (CENTRO_RADAR + Math.cos(a) * RAIO_RADAR * r - v.x) * escala;
        const y = (CENTRO_RADAR + Math.sin(a) * RAIO_RADAR * r - v.y) * escala;
        if (x < w/2 + 8 || x > largura - w/2 - 8 || y < 18 || y > largura - 18) continue;
        // mantém a região do minimapa livre
        if (x+w/2 > largura-142 && y > largura-140) continue;
        candidatos.push({ x, y, peso: r - Math.abs(f-0.5)*0.3 });
      }
    }
    candidatos.sort((a,b)=>b.peso-a.peso);
    const p = candidatos.find(p => caixas.every(c => Math.abs(c.x-p.x) > (c.w+w)/2+8 || Math.abs(c.y-p.y)>32));
    if (p) caixas.push({ nome: s.nome, x:p.x, y:p.y, w });
    if (caixas.length >= (largura < 480 ? 3 : 7)) break;
  }
  return caixas;
}
