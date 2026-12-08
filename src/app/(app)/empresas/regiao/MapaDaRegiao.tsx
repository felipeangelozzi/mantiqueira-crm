"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as MapaLeaflet } from "leaflet";
import type { Tema } from "@/lib/tema";
import { COR_DO_GRUPO, linkDoInstagram, type PontoDaRegiao } from "@/lib/regiao";

/**
 * Mapa-base do OpenStreetMap: sem chave, só com atribuição (a CARTO passou a pedir chave).
 * No tema escuro o mesmo mapa é invertido por CSS (classe mapa-base-escuro em globals.css).
 */
const URL_DO_MAPA_BASE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

const ATRIBUICAO = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function escapar(texto: string) {
  return texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function conteudoDoPopup(p: PontoDaRegiao) {
  const insta = linkDoInstagram(p.instagram);
  const linhas = [
    `<strong>${escapar(p.nome)}</strong>`,
    [p.cidade, p.uf].filter(Boolean).map((t) => escapar(String(t))).join(" · "),
    p.grupo ? `Grupo ${p.grupo}${p.score !== null ? ` · score ${p.score}` : ""}` : "Sem score",
    p.etapa ? `No funil: ${escapar(p.etapa)}` : "Fora do funil",
    `<a href="/empresas/${encodeURIComponent(p.empresaId)}">Abrir a clínica</a>` +
      (insta ? ` · <a href="${escapar(insta)}" target="_blank" rel="noopener noreferrer">Instagram</a>` : ""),
  ];
  return linhas.filter(Boolean).join("<br/>");
}

export function MapaDaRegiao({
  pontos,
  tema,
  foco,
}: {
  pontos: PontoDaRegiao[];
  tema: Tema;
  foco: { lat: number; lng: number } | null;
}) {
  const elemento = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaLeaflet | null>(null);
  const camada = useRef<LayerGroup | null>(null);
  const enquadrado = useRef(false);
  const leaflet = useRef<typeof import("leaflet") | null>(null);

  // Cria o mapa uma vez. O Leaflet mexe em `window`, por isso o import é aqui dentro.
  useEffect(() => {
    let cancelado = false;
    import("leaflet").then((L) => {
      if (cancelado || !elemento.current || mapa.current) return;
      leaflet.current = L;
      const m = L.map(elemento.current, { zoomControl: true, preferCanvas: true }).setView([-22.4, -46.5], 7);
      L.tileLayer(URL_DO_MAPA_BASE, {
        attribution: ATRIBUICAO,
        maxZoom: 19,
        className: tema === "claro" ? "mapa-base-claro" : "mapa-base-escuro",
      }).addTo(m);
      camada.current = L.layerGroup().addTo(m);
      mapa.current = m;
      desenhar();
    });
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
      camada.current = null;
      enquadrado.current = false;
    };
    // O tema troca o mapa inteiro; os pontos têm o efeito próprio abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tema]);

  function desenhar() {
    const L = leaflet.current;
    const m = mapa.current;
    const c = camada.current;
    if (!L || !m || !c) return;
    c.clearLayers();
    for (const p of pontos) {
      const cor = COR_DO_GRUPO[p.grupo ?? "sem"];
      L.circleMarker([p.latitude, p.longitude], {
        radius: p.grupo === "A" ? 7 : 5,
        color: p.etapa ? "#F7F4EF" : cor,
        weight: p.etapa ? 2 : 1,
        fillColor: cor,
        fillOpacity: 0.85,
      })
        .bindPopup(conteudoDoPopup(p))
        .addTo(c);
    }
    if (!enquadrado.current && pontos.length > 0) {
      m.fitBounds(L.latLngBounds(pontos.map((p) => [p.latitude, p.longitude])), { padding: [24, 24], maxZoom: 12 });
      enquadrado.current = true;
    }
  }

  useEffect(() => {
    desenhar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pontos]);

  useEffect(() => {
    if (foco && mapa.current) mapa.current.setView([foco.lat, foco.lng], 12);
  }, [foco]);

  return <div ref={elemento} className="size-full" aria-label="Mapa das clínicas" role="region" />;
}
