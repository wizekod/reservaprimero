"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";

import type { FormState } from "@/lib/forms";

/** Avisa con un toast cada respuesta nueva de un formulario. */
export function useFormToast(state: FormState) {
  const last = useRef<FormState>(state);
  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.message) toast.success(state.message);
    else if (state.error) toast.error(state.error);
  }, [state]);
}
