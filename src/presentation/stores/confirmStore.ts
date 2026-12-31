import { writable } from 'svelte/store';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  resolve: (ok: boolean) => void;
}

export const confirmRequest = writable<ConfirmRequest | null>(null);

let current: ConfirmRequest | null = null;

/** Substitui o confirm() do navegador por um modal com o tema do app. */
export function askConfirm(title: string, message: string, confirmLabel: string): Promise<boolean> {
  current?.resolve(false);
  return new Promise(resolve => {
    current = {
      title,
      message,
      confirmLabel,
      resolve: ok => {
        current = null;
        confirmRequest.set(null);
        resolve(ok);
      }
    };
    confirmRequest.set(current);
  });
}
