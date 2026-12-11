import { safeStorage } from 'electron';

/** Cifra e decifra senhas. A implementação real usa o cofre do sistema operacional. */
export interface Cofre {
  disponivel(): boolean;
  cifrar(texto: string): string;
  decifrar(cifrado: string): string;
}

/**
 * Cofre do sistema pelo safeStorage: DPAPI no Windows, libsecret ou KWallet no Linux.
 * No Linux sem cofre, o Electron cai no `basic_text`, que só ofusca: tratado como indisponível,
 * para nunca gravar senha recuperável.
 */
export function criarCofreDoSistema(): Cofre {
  const disponivel = (): boolean => {
    if (!safeStorage.isEncryptionAvailable()) return false;
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') return false;
    return true;
  };
  return {
    disponivel,
    cifrar(texto) {
      if (!disponivel()) throw new Error('Cofre do sistema indisponível.');
      return safeStorage.encryptString(texto).toString('base64');
    },
    decifrar(cifrado) {
      return safeStorage.decryptString(Buffer.from(cifrado, 'base64'));
    },
  };
}

/** Só para os testes de tela: "cifra" reversível, sem tocar no cofre do sistema. */
export function criarCofreDeTeste(): Cofre {
  return {
    disponivel: () => true,
    cifrar: (texto) => Buffer.from(`teste:${texto}`).toString('base64'),
    decifrar: (cifrado) => Buffer.from(cifrado, 'base64').toString().replace(/^teste:/, ''),
  };
}
