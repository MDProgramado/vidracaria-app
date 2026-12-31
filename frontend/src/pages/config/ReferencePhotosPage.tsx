import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Images, Trash2, Filter, Loader2 } from 'lucide-react';
import { imageService, ReferencePhoto } from '../../services/imageService';
import { ImagemComLogin } from '../../components/arquivos/ImagemComLogin';

const REFERENCE_CATEGORIES = [
  'GERAL',
  'BOX',
  'JANELA',
  'PORTA',
  'ESPELHO',
  'TAMPO_MESA',
  'SACADA',
  'GUARDA_CORPO',
  'FACHADA',
  'DIVISORIA',
  'COBERTURA',
] as const;

function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'response' in e) {
    const r = (e as { response?: { data?: { error?: string } } }).response;
    if (r?.data?.error) return r.data.error;
  }
  return e instanceof Error ? e.message : 'Erro desconhecido';
}

export const ReferencePhotosPage: React.FC = () => {
  const [photos, setPhotos] = useState<ReferencePhoto[]>([]);
  const [category, setCategory] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState({
    file: null as File | null,
    category: 'GERAL',
    material: '',
    width_range: '',
    height_range: '',
    description: '',
  });

  const fetchPhotos = useCallback(async () => {
    try {
      const data = await imageService.listReferencePhotos(category || undefined);
      setPhotos(data);
      setError(null);
    } catch (e: unknown) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void fetchPhotos();
  }, [fetchPhotos]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.file) {
      setError('Selecione uma foto para cadastrar no catálogo.');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      await imageService.uploadReferencePhoto(form.file, {
        category: form.category,
        material: form.material || undefined,
        width_range: form.width_range || undefined,
        height_range: form.height_range || undefined,
        description: form.description || undefined,
      });
      setForm({ file: null, category: 'GERAL', material: '', width_range: '', height_range: '', description: '' });
      setSuccess('Foto cadastrada no catálogo — será usada como "Projeto similar já entregue" nos orçamentos.');
      await fetchPhotos();
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Remover esta foto do catálogo?')) return;
    setDeletingId(id);
    setError(null);
    try {
      await imageService.deleteReferencePhoto(id);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      setSuccess('Foto removida do catálogo.');
    } catch (err: unknown) {
      setError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
          <Images size={22} className="text-primary-600" />
          Catálogo de Fotos de Referência
        </h1>
        <p className="text-neutral-500 text-sm mt-1">
          Fotos reais de projetos já entregues. Cada item do orçamento busca a foto da categoria compatível
          (a mais recente) para ilustrar o PDF com a legenda “Projeto similar já entregue”.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">{error}</div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 rounded-xl">{success}</div>
      )}

      {/* Upload */}
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
          <ImagePlus size={18} className="text-primary-600" />
          <h2 className="font-bold text-neutral-900">Cadastrar foto</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Foto do projeto</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setForm((f) => ({ ...f, file: e.target.files?.[0] || null }))}
              className="block w-full text-sm text-neutral-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Categoria *</label>
            <select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg px-3 py-2.5 focus:ring-primary-500 focus:border-primary-500"
            >
              {REFERENCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Material (opcional)</label>
            <input
              type="text"
              value={form.material}
              onChange={(e) => setForm((f) => ({ ...f, material: e.target.value }))}
              placeholder="Ex: vidro temperado 8mm"
              className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg px-3 py-2.5 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Largura (opcional)</label>
              <input
                type="text"
                value={form.width_range}
                onChange={(e) => setForm((f) => ({ ...f, width_range: e.target.value }))}
                placeholder="Ex: 1.5–3m"
                className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg px-3 py-2.5 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Altura (opcional)</label>
              <input
                type="text"
                value={form.height_range}
                onChange={(e) => setForm((f) => ({ ...f, height_range: e.target.value }))}
                placeholder="Ex: até 2.2m"
                className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg px-3 py-2.5 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Descrição (opcional)</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Breve descrição do projeto da foto"
              className="w-full bg-white border border-neutral-200 text-neutral-900 text-sm rounded-lg px-3 py-2.5 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-primary-600 text-white hover:bg-primary-700 transition-colors disabled:opacity-50"
          >
            {uploading && <Loader2 size={15} className="animate-spin" />}
            {uploading ? 'Enviando…' : 'Cadastrar foto'}
          </button>
        </div>
      </form>

      {/* Lista */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-neutral-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-3">
          <h2 className="font-bold text-neutral-900 flex items-center gap-2">
            <Images size={18} className="text-primary-600" />
            Fotos cadastradas
            <span className="text-xs font-semibold text-neutral-400">{photos.length}</span>
          </h2>
          <div className="flex items-center gap-2 text-sm text-neutral-500">
            <Filter size={15} />
            <select
              value={category}
              onChange={(e) => { setCategory(e.target.value); setLoading(true); }}
              className="bg-white border border-neutral-200 text-neutral-700 text-sm rounded-lg px-3 py-1.5 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Todas as categorias</option>
              {REFERENCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10 text-neutral-400 text-sm">Carregando…</div>
        ) : photos.length === 0 ? (
          <div className="py-10 text-center text-neutral-400 text-sm">
            Nenhuma foto cadastrada. Comece pelo seu acervo de projetos já entregues: é isso que ilustra a
            maioria dos orçamentos.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {photos.map((photo) => (
              <div key={photo.id} className="border border-neutral-200 rounded-xl overflow-hidden group">
                <ImagemComLogin
                  src={photo.photo_url}
                  alt={photo.description || `Foto de referência ${photo.category}`}
                  className="w-full h-40 object-cover bg-neutral-50"
                />
                <div className="p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex text-[10px] font-semibold px-2 py-1 rounded-full bg-primary-50 text-primary-700 uppercase tracking-wide">
                      {photo.category.replace(/_/g, ' ')}
                    </span>
                    <button
                      onClick={() => handleDelete(photo.id)}
                      disabled={deletingId === photo.id}
                      className="text-neutral-400 hover:text-red-600 p-1.5 rounded-md transition-colors disabled:opacity-50"
                      title="Remover foto"
                      aria-label="Remover foto"
                    >
                      {deletingId === photo.id ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    </button>
                  </div>
                  <div className="text-xs text-neutral-500 space-y-0.5">
                    {photo.material && <p>Material: {photo.material}</p>}
                    {(photo.width_range || photo.height_range) && (
                      <p>
                        {photo.width_range && `Largura: ${photo.width_range}`}
                        {photo.width_range && photo.height_range && ' · '}
                        {photo.height_range && `Altura: ${photo.height_range}`}
                      </p>
                    )}
                    {photo.description && <p className="italic">{photo.description}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};