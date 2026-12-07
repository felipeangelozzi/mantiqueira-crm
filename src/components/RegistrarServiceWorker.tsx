"use client";

import { useEffect } from "react";

/**
 * Registra o service worker de `public/sw.js`, que existe só para o Chrome
 * oferecer "Instalar app" (ADM-42). Ele não guarda cache nenhum.
 *
 * Só em produção: em desenvolvimento um worker ativo atrapalha o recarregar
 * do Next e esconde mudança recém-salva.
 */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Falhar aqui não quebra nada: o app continua funcionando pelo
      // navegador, só não aparece a opção de instalar.
    });
  }, []);

  return null;
}
