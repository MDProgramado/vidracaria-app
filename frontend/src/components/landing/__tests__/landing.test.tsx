import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { LandingPage } from '../../../pages/landing/LandingPage';
import { DemoButton } from '../DemoButton';
import { STORY_CHAPTERS } from '../storyChapters';

// WebGL não existe no jsdom: a cena 3D vira um marcador.
vi.mock('../GlassScene', () => ({ default: () => <div data-testid="cena-3d" /> }));

const getContextOriginal = HTMLCanvasElement.prototype.getContext;

function simularAmbiente({ menosMovimento, webgl }: { menosMovimento: boolean; webgl: boolean }) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? menosMovimento : false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  HTMLCanvasElement.prototype.getContext = vi
    .fn()
    .mockReturnValue(webgl ? ({} as RenderingContext) : null) as typeof getContextOriginal;
}

function renderizarPagina() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

beforeEach(() => simularAmbiente({ menosMovimento: false, webgl: true }));
afterEach(() => {
  cleanup();
  HTMLCanvasElement.prototype.getContext = getContextOriginal;
});

describe('DemoButton', () => {
  it('aponta para o WhatsApp do HefoClass, em outra aba', () => {
    render(<DemoButton />);
    const link = screen.getByRole('link', { name: 'Quero uma demonstração' });
    expect(link).toHaveAttribute(
      'href',
      'https://wa.me/5571989211292?text=Ol%C3%A1!%20Quero%20uma%20demonstra%C3%A7%C3%A3o%20do%20HefoClass.',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
  });
});

describe('LandingPage', () => {
  it('mostra a abertura, os 4 capítulos e o fechamento', () => {
    renderizarPagina();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Do orçamento à instalação, sem papel.');
    for (const capitulo of STORY_CHAPTERS) {
      expect(screen.getAllByText(capitulo.title).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByRole('link', { name: /Quero uma demonstração/ }).length).toBeGreaterThanOrEqual(2);
    for (const entrar of screen.getAllByRole('link', { name: 'Entrar' })) {
      expect(entrar).toHaveAttribute('href', '/login');
    }
    expect(screen.getByRole('link', { name: 'Privacidade' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Termos de uso' })).toHaveAttribute('href', '/terms');
    expect(within(screen.getByRole('navigation')).getByText('HefoClass')).toBeInTheDocument();
  });

  it('com "menos movimento" não carrega o 3D', () => {
    simularAmbiente({ menosMovimento: true, webgl: true });
    renderizarPagina();
    expect(screen.queryByTestId('cena-3d')).toBeNull();
    expect(screen.getByTestId('vidro-estatico')).toBeInTheDocument();
    expect(screen.getByTestId('historia')).toHaveAttribute('data-modo', 'reduzido');
  });

  it('sem WebGL não carrega o 3D', () => {
    simularAmbiente({ menosMovimento: false, webgl: false });
    renderizarPagina();
    expect(screen.queryByTestId('cena-3d')).toBeNull();
    expect(screen.getByTestId('vidro-estatico')).toBeInTheDocument();
    expect(screen.getByTestId('historia')).toHaveAttribute('data-modo', 'reduzido');
  });

  it('com movimento e WebGL carrega o 3D', async () => {
    renderizarPagina();
    expect(await screen.findByTestId('cena-3d')).toBeInTheDocument();
    expect(screen.queryByTestId('vidro-estatico')).toBeNull();
    expect(screen.getByTestId('historia')).toHaveAttribute('data-modo', 'completo');
  });
});
