import { Component, type ReactNode } from 'react';

/**
 * Se a cena 3D falhar (GPU bloqueada, contexto WebGL perdido, arquivo que não
 * baixou), mostra `reserva` no lugar, em vez de derrubar a página inteira.
 */
export class ReservaSemCena extends Component<{ reserva: ReactNode; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  render() {
    return this.state.falhou ? this.props.reserva : this.props.children;
  }
}
