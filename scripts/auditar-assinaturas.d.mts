export function respostaTransitoriaDoRegistro(saida: string): boolean;
export function conferirAssinaturas(
  executar: () => Promise<{ codigo: number; saida: string }>,
  esperar: (tentativa: number) => Promise<void>,
  tentativas?: number,
): Promise<{ codigo: number; saida: string }>;
