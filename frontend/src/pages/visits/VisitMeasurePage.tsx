import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useBudgetStore } from '../../stores/budgetStore';
import { CameraCapture } from '../../components/camera/CameraCapture';
import { ErrorModal } from '../../components/shared/ErrorModal';
import { SuccessModal } from '../../components/shared/SuccessModal';
import { api } from '../../services/api';
import { ChevronLeft, Camera, X, Check, Save } from 'lucide-react';

export const VisitMeasurePage: React.FC = () => {
  const { id } = useParams<{ id: string }>(); // budget ID
  const navigate = useNavigate();
  const { currentBudget, fetchBudget } = useBudgetStore();
  
  const [realWidth, setRealWidth] = useState<string>('');
  const [realHeight, setRealHeight] = useState<string>('');
  const [obs, setObs] = useState<string>('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetchBudget(id);
    }
  }, [id, fetchBudget]);

  if (!currentBudget) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-neutral-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }

  const parseMeasures = (desc: string) => {
    const match = desc.match(/(\d+[,.]?\d*)\s*x\s*(\d+[,.]?\d*)\s*cm/i);
    if (match) {
      return {
        width: parseFloat(match[1].replace(',', '.')),
        height: parseFloat(match[2].replace(',', '.')),
      };
    }
    return { width: 0, height: 0 };
  };

  const firstItem = currentBudget.items?.[0];
  const { width: originalWidth, height: originalHeight } = firstItem
    ? parseMeasures(firstItem.description)
    : { width: 0, height: 0 };

  const handleCapture = (file: File) => {
    if (photos.length < 5) {
      setPhotos([...photos, file]);
    } else {
      setErrorMessage("Máximo de 5 fotos atingido. Remova uma foto antes de adicionar outra.");
    }
    setIsCameraOpen(false);
  };

  const removePhoto = (index: number) => {
    const newPhotos = [...photos];
    newPhotos.splice(index, 1);
    setPhotos(newPhotos);
  };

  const handleSave = async () => {
    if (!realWidth || !realHeight) {
      setErrorMessage("Preencha a largura e altura real antes de salvar.");
      return;
    }
    if (photos.length === 0) {
      setErrorMessage("Tire pelo menos uma foto do vão antes de salvar.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      // Em produção real usaríamos o ID do usuário logado
      formData.append('measurer_id', '00000000-0000-0000-0000-000000000000'); 
      formData.append('original_width', originalWidth.toString());
      formData.append('original_height', originalHeight.toString());
      formData.append('real_width', realWidth);
      formData.append('real_height', realHeight);
      formData.append('obs', obs);

      photos.forEach(photo => {
        formData.append('photos', photo);
      });

      await api.post(`/visits/${id}/measure`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setSuccessMessage("Medição salva com sucesso! O orçamento foi atualizado.");
    } catch (error: any) {
      setErrorMessage("Erro ao salvar medição: " + (error.response?.data?.error || error.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 pb-28">
      {/* Header Fixo Mobile */}
      <div className="bg-white text-neutral-900 px-4 py-3 border-b border-neutral-200 sticky top-0 z-10 flex items-center shadow-sm">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 text-neutral-500 hover:text-neutral-900 transition-colors">
          <ChevronLeft size={24} />
        </button>
        <div className="ml-2">
          <h1 className="text-lg font-bold tracking-tight leading-none">Medição de Obra</h1>
          <p className="text-xs text-neutral-500 mt-1">Orçamento #{currentBudget.id.split('-')[0]}</p>
        </div>
      </div>

      {isCameraOpen ? (
        <CameraCapture onCapture={handleCapture} onCancel={() => setIsCameraOpen(false)} />
      ) : (
        <div className="p-4 space-y-6 max-w-md mx-auto">
          
          {/* Card Resumo do Projeto */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5">
            <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-2">Cliente / Local</h2>
            <p className="text-neutral-900 font-bold text-lg leading-tight mb-4">{currentBudget.client?.name}</p>
            
            <h2 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-2">Medidas de Projeto</h2>
            <div className="flex gap-3">
              <div className="bg-neutral-50 border border-neutral-100 p-3 rounded-lg flex-1">
                <span className="block text-xs font-medium text-neutral-500 mb-1">Largura</span>
                <span className="font-bold text-neutral-900">{originalWidth || 'N/A'} <span className="text-sm font-medium text-neutral-500">cm</span></span>
              </div>
              <div className="bg-neutral-50 border border-neutral-100 p-3 rounded-lg flex-1">
                <span className="block text-xs font-medium text-neutral-500 mb-1">Altura</span>
                <span className="font-bold text-neutral-900">{originalHeight || 'N/A'} <span className="text-sm font-medium text-neutral-500">cm</span></span>
              </div>
            </div>
          </div>

          {/* Card Medição Real */}
          <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-5">
            <h2 className="text-xs font-bold text-primary-600 uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <Check size={14} /> Medidas Reais (Conferência)
            </h2>
            
            <div className="flex gap-4 mb-6">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5 ml-1">Largura (cm)</label>
                <input 
                  type="number" 
                  value={realWidth}
                  onChange={(e) => setRealWidth(e.target.value)}
                  className="w-full text-xl py-3 px-4 border border-neutral-200 rounded-xl text-center font-bold text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm bg-white"
                  placeholder="Ex: 201.5"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5 ml-1">Altura (cm)</label>
                <input 
                  type="number" 
                  value={realHeight}
                  onChange={(e) => setRealHeight(e.target.value)}
                  className="w-full text-xl py-3 px-4 border border-neutral-200 rounded-xl text-center font-bold text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm bg-white"
                  placeholder="Ex: 200"
                />
              </div>
            </div>

            <div className="mb-6">
              <div className="flex justify-between items-center mb-2 ml-1">
                <label className="text-xs font-semibold text-neutral-700">Fotos do Vão</label>
                <span className="text-xs font-medium text-neutral-500">{photos.length}/5 fotos</span>
              </div>
              
              <div className="flex flex-wrap gap-2.5">
                {photos.map((p, idx) => (
                  <div key={idx} className="relative w-20 h-20 bg-neutral-100 rounded-lg overflow-hidden border border-neutral-200 shadow-sm">
                    <img src={URL.createObjectURL(p)} alt="preview" className="w-full h-full object-cover" />
                    <button 
                      onClick={() => removePhoto(idx)}
                      className="absolute top-1 right-1 bg-black/60 text-white w-6 h-6 flex items-center justify-center rounded-full backdrop-blur-sm"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                
                {photos.length < 5 && (
                  <button 
                    onClick={() => setIsCameraOpen(true)}
                    className="w-20 h-20 bg-primary-50 border-2 border-dashed border-primary-200 rounded-lg flex flex-col items-center justify-center text-primary-600 active:bg-primary-100 transition-colors"
                  >
                    <Camera size={24} className="mb-1" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Adicionar</span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5 ml-1">Observações da Obra</label>
              <textarea 
                value={obs}
                onChange={(e) => setObs(e.target.value)}
                className="w-full p-3.5 border border-neutral-200 text-sm text-neutral-900 rounded-xl focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm bg-white resize-y min-h-[100px]"
                placeholder="Ex: Parede com desnível, precisar de perfil extra, acesso restrito..."
              />
            </div>
          </div>

          {/* Botão Flutuante Inferior para Mobile */}
          <div className="fixed bottom-0 left-0 right-0 p-4 bg-white/80 backdrop-blur-md border-t border-neutral-200 shadow-lg">
            <button 
              onClick={handleSave}
              disabled={isSubmitting}
              className="w-full max-w-md mx-auto flex items-center justify-center gap-2 bg-success hover:bg-emerald-600 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-bold py-4 rounded-xl shadow-sm transition-all text-base"
            >
              {isSubmitting ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-t-2 border-white"></div>
              ) : (
                <>
                  <Save size={20} />
                  Salvar Medição
                </>
              )}
            </button>
          </div>
        </div>
      )}

      <ErrorModal
        isOpen={Boolean(errorMessage)}
        title="Atenção - Medição"
        message={errorMessage || ''}
        onClose={() => setErrorMessage(null)}
      />

      <SuccessModal
        isOpen={Boolean(successMessage)}
        title="Medição Salva com Sucesso"
        message={successMessage || ''}
        onClose={() => {
          setSuccessMessage(null);
          navigate(`/budgets/${id}`);
        }}
        actionLabel="Ver Orçamento"
        onAction={() => navigate(`/budgets/${id}`)}
      />
    </div>
  );
};
