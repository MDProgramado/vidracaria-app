/** Troca de página com recarga. Fica num módulo só para os testes trocarem. */
export function irPara(caminho: string): void {
  window.location.href = caminho;
}
