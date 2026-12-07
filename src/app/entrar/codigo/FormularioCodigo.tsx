"use client";

import { useActionState } from "react";
import { Banner } from "@/components/ui";
import { CampoCodigo } from "@/components/auth/CampoCodigo";
import { conferirCodigo, type EstadoCodigo } from "./acoes";

const VAZIO: EstadoCodigo = {};

export function FormularioCodigo() {
  const [estado, acao] = useActionState(conferirCodigo, VAZIO);

  return (
    <div className="flex flex-col gap-4">
      {estado.erro ? <Banner tom="erro" titulo={estado.erro} /> : null}
      <form action={acao}>
        <CampoCodigo />
      </form>
    </div>
  );
}
