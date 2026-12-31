import React, { useRef, useState } from 'react';
import { Attachment } from '../../services/clientService';
import { Paperclip, Plus, Image as ImageIcon, FileText, Download, Trash2, X, UploadCloud } from 'lucide-react';
import { abrirArquivo } from '../../services/arquivoService';

interface ClientAttachmentsListProps {
  attachments: Attachment[];
  onUpload?: (file: File) => Promise<void> | void;
  onRemove?: (id: string) => Promise<void> | void;
}

export const ClientAttachmentsList: React.FC<ClientAttachmentsListProps> = ({ attachments, onUpload, onRemove }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const isEmpty = attachments.length === 0;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      alert('O arquivo excede o tamanho máximo de 10MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Validate type
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      alert('Formato inválido. Selecione apenas imagens (JPG, PNG) ou documentos PDF.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
    if (file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleConfirmUpload = async () => {
    if (!selectedFile || !onUpload) return;

    try {
      setIsUploading(true);
      await onUpload(selectedFile);
      setSelectedFile(null);
      setPreviewUrl(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      alert('Erro no envio do arquivo: ' + (err.message || 'Falha ao anexar'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancelPreview = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDelete = async (id: string, name?: string) => {
    if (confirm(`Tem certeza que deseja excluir o anexo "${name || 'este arquivo'}"?`)) {
      if (onRemove) {
        await onRemove(id);
      }
    }
  };

  const isImage = (type: string) => type?.includes('image') || type?.includes('jpg') || type?.includes('png') || type?.includes('jpeg');

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <input
        type="file"
        ref={fileInputRef}
        accept=".jpg,.jpeg,.png,.pdf"
        onChange={handleFileSelect}
        className="hidden"
      />

      <div className="flex justify-between items-center border-b border-neutral-100 pb-4">
        <div>
          <h3 className="text-base font-semibold text-neutral-900">Documentos e Mídias</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Anexe fotos da obra, projetos ou documentos em PDF (máx. 10MB).</p>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="flex items-center gap-2 text-sm px-4 py-2 bg-primary-600 text-white hover:bg-primary-700 rounded-lg font-medium shadow-sm transition-colors disabled:opacity-50"
        >
          <Plus size={16} /> Anexar Arquivo
        </button>
      </div>

      {/* Modal de Preview Antes do Upload */}
      {selectedFile && (
        <div className="bg-primary-50/50 border border-primary-200 rounded-xl p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="text-sm font-semibold text-primary-900 flex items-center gap-2">
              <UploadCloud size={18} className="text-primary-600" />
              Confirmar Envio de Anexo
            </h4>
            <button onClick={handleCancelPreview} className="text-neutral-400 hover:text-neutral-600">
              <X size={18} />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-lg border border-primary-100">
            {previewUrl ? (
              <img src={previewUrl} alt="Preview" className="w-24 h-24 object-cover rounded-lg border border-neutral-200 shrink-0" />
            ) : (
              <div className="w-24 h-24 bg-neutral-100 rounded-lg border border-neutral-200 flex items-center justify-center shrink-0">
                <FileText size={36} className="text-neutral-400" />
              </div>
            )}
            
            <div className="flex-1 text-center sm:text-left min-w-0">
              <p className="font-semibold text-neutral-900 text-sm truncate">{selectedFile.name}</p>
              <p className="text-xs text-neutral-500 mt-1">
                Tamanho: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Tipo: {selectedFile.type || 'Documento'}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={handleCancelPreview}
              disabled={isUploading}
              className="px-4 py-2 text-sm font-medium text-neutral-600 hover:text-neutral-800 bg-white border border-neutral-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirmUpload}
              disabled={isUploading}
              className="px-5 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg flex items-center gap-2 shadow-sm disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  <span>Enviando...</span>
                </>
              ) : (
                <span>Enviar Arquivo</span>
              )}
            </button>
          </div>
        </div>
      )}

      {isEmpty ? (
        <div className="text-center py-12 text-neutral-400 bg-neutral-50/50 rounded-xl border border-dashed border-neutral-200">
          <Paperclip size={32} className="mx-auto mb-3 text-neutral-300" />
          <p className="font-medium text-neutral-600">Nenhum anexo encontrado.</p>
          <p className="text-xs mt-1">Faça upload de projetos, PDFs e fotos (JPG, PNG).</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {attachments.map(a => {
            const img = isImage(a.file_type);
            return (
              <div key={a.id} className="flex items-center justify-between p-4 bg-white rounded-xl border border-neutral-200 shadow-sm hover:shadow-md transition-all group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`p-2.5 rounded-lg shrink-0 ${img ? 'bg-indigo-50 text-indigo-600' : 'bg-red-50 text-red-600'}`}>
                    {img ? <ImageIcon size={20} /> : <FileText size={20} />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-900 truncate">{a.tag || 'Anexo'}</p>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      {new Date(a.created_at).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => { abrirArquivo(a.file_url).catch(() => alert('Não foi possível abrir o anexo. Tente de novo.')); }}
                    className="p-2 text-neutral-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                    title="Baixar / Visualizar"
                  >
                    <Download size={18} />
                  </button>
                  {onRemove && (
                    <button
                      onClick={() => handleDelete(a.id, a.tag)}
                      className="p-2 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Excluir anexo"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
