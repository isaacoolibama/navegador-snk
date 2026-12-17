export function lerHistorico(changelog: string): Array<{ versao: string; data: string | null; notas: string }>;
export function normalizarChromium(chromium?: string | null): string | null;
export function notasDoElectron(versao: string, chromium?: string | null): string;
export function itemDeNovidadeDoElectron(versaoElectron: string, chromium?: string | null): {
  icone: string;
  titulo: string;
  texto: string;
};
export function blocoDeNovidadesDoElectron(entrada: {
  versao: string;
  data: string;
  versaoElectron: string;
  chromium?: string | null;
}): string;
export function inserirNovidadeNoFonte(fonte: string, bloco: string): string;
export function registrarVersaoDoElectron(
  chromium?: string | null,
  caminhos?: { changelog?: string; novidades?: string; packageJson?: string },
): boolean;
