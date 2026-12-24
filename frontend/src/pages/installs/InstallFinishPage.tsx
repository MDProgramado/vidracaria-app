import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { CameraCapture } from '../../components/camera/CameraCapture';
import { SignaturePad, SignaturePadRef } from '../../components/signature/SignaturePad';
import { ErrorModal } from '../../components/shared/ErrorModal';
import { SuccessModal } from '../../components/shared/SuccessModal';
import { Camera, X, Check, AlertTriangle, ChevronLeft, Image as ImageIcon } from 'lucide-react';

export const InstallFinishPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  
  const [order, setOrder] = useState<any>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [showCamera, setShowCamera] = useState(false);
  
  const [refused, setRefused] = useState(false);
  const [refusalReason, setRefusalReason] = useState('');
  const [obs, setObs] = useState('');
  const [signedByName, setSignedByName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const sigPadRef = useRef<SignaturePadRef>(null);

  useEffect(() => {
    // Fetch order details
    api.get(`/orders/${id}`)
      .then(res => {
        setOrder(res.data);
        setSignedByName(res.data.budget?.client?.name || '');
      })
      .catch(err => {
        setErrorMessage('Erro ao carregar OS: ' + (err.response?.data?.error || err.message));
      });
  }, [id, navigate]);

  const handleCapture = (file: File) => {
    if (photos.length < 5) {
      setPhotos([...photos, file]);
    }
    setShowCamera(false);
  };

  const removePhoto = (index: number) => {
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    // Validações Front-end (ANTI-010 e ANTI-011)
    if (photos.length === 0) {
      setErrorMessage('Tire pelo menos 1 foto do serviço concluído antes de finalizar.');
      return;
    }

    if (refused) {
      if (photos.length < 2) {
        setErrorMessage('Como o cliente recusou a assinatura, tire pelo menos 2 fotos do serviço para resguardar a empresa.');
        return;
      }
    } else {
      if (sigPadRef.current?.isEmpty()) {
        setErrorMessage('A assinatura do cliente é obrigatória. Peça ao cliente para assinar no campo abaixo.');
        return;
      }
      if (!signedByName.trim()) {
        setErrorMessage('Informe o nome de quem assinou o comprovante de entrega.');
        return;
      }
    }

    if (!confirm('Deseja finalizar esta instalação? O status da OS será alterado.')) return;

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      photos.forEach(p => formData.append('photos', p));
      
      formData.append('refused', String(refused));
      if (refused) formData.append('refusal_reason', refusalReason);
      if (obs) formData.append('obs', obs);

      if (!refused && sigPadRef.current) {
        const base64 = sigPadRef.current.toDataURL();
        formData.append('signature', base64);
        formData.append('signed_by_name', signedByName);
      }

      await api.post(`/installs/${id}/complete`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setSuccessMessage('Instalação finalizada com sucesso! O serviço foi registrado e o status da OS foi atualizado.');

    } catch (err: any) {
      setErrorMessage('Erro ao finalizar instalação: ' + (err.response?.data?.error || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!order) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-neutral-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-t-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col max-w-md mx-auto relative">
      {showCamera && <CameraCapture onCapture={handleCapture} onCancel={() => setShowCamera(false)} />}

      {/* Header Fixo Mobile */}
      <div className="bg-white text-neutral-900 px-4 py-3 border-b border-neutral-200 sticky top-0 z-10 flex items-center shadow-sm">
        <button onClick={() => navigate(-1)} className="p-2 -ml-2 text-neutral-500 hover:text-neutral-900 transition-colors">
          <ChevronLeft size={24} />
        </button>
        <div className="ml-2">
          <h1 className="text-lg font-bold tracking-tight leading-none uppercase">Finalizar Instalação</h1>
          <p className="text-xs text-neutral-500 mt-1">OS #{order.number} • {order.budget?.client?.name}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-28">
        
        {/* Sessão 1: Fotos */}
        <section className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
          <div className="flex justify-between items-center mb-2">
            <h2 className="text-sm font-bold text-neutral-900 tracking-tight flex items-center gap-2">
              <ImageIcon size={18} className="text-primary-500" />
              1. Fotos do Serviço
            </h2>
            <span className="bg-primary-50 text-primary-700 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
              {photos.length}/5
            </span>
          </div>
          
          <p className="text-xs text-neutral-500 mb-4 leading-relaxed">
            Tire no mínimo 1 foto do serviço pronto. {refused && <strong className="text-danger font-semibold">Mínimo 2 fotos devido à recusa.</strong>}
          </p>

          <div className="flex flex-wrap gap-2.5 mb-4">
            {photos.map((p, i) => (
              <div key={i} className="relative w-[72px] h-[72px] flex-shrink-0 bg-neutral-100 rounded-lg overflow-hidden border border-neutral-200 shadow-sm">
                <img 
                  src={URL.createObjectURL(p)} 
                  alt={`Preview ${i}`} 
                  className="w-full h-full object-cover"
                />
                <button 
                  onClick={() => removePhoto(i)}
                  className="absolute top-1 right-1 bg-black/60 text-white w-5 h-5 flex items-center justify-center rounded-full backdrop-blur-sm"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>

          {photos.length < 5 && (
            <button 
              onClick={() => setShowCamera(true)}
              className="w-full bg-primary-50 hover:bg-primary-100 text-primary-600 border border-primary-200 border-dashed font-semibold text-sm py-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              <Camera size={20} /> Adicionar Foto
            </button>
          )}
        </section>

        {/* Sessão 2: Assinatura */}
        <section className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
          <h2 className="text-sm font-bold text-neutral-900 tracking-tight mb-4">2. Assinatura do Cliente</h2>
          
          <label className="flex items-start gap-3 p-3.5 bg-danger/5 border border-danger/20 rounded-xl mb-4 text-danger-700 font-medium cursor-pointer transition-colors hover:bg-danger/10">
            <input 
              type="checkbox" 
              className="w-4 h-4 mt-0.5 rounded border-danger/30 text-danger focus:ring-danger"
              checked={refused}
              onChange={e => {
                setRefused(e.target.checked);
                if (e.target.checked) sigPadRef.current?.clear();
              }}
            />
            <span className="text-sm leading-snug">Cliente recusou ou não estava para assinar</span>
          </label>

          {refused ? (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-start gap-2.5 text-warning-700 bg-warning/10 p-3.5 rounded-xl text-sm border border-warning/20">
                <AlertTriangle className="flex-shrink-0 mt-0.5 text-warning" size={16} />
                <p className="leading-snug text-xs font-medium">Serão exigidas 2 fotos detalhadas do serviço concluído para resguardar a empresa.</p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5 ml-1">Motivo da Recusa / Ausência</label>
                <textarea 
                  className="w-full border border-neutral-200 rounded-xl p-3 text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm bg-white resize-y min-h-[80px]"
                  placeholder="Ex: Apenas o pedreiro estava na obra..."
                  value={refusalReason}
                  onChange={e => setRefusalReason(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-5 animate-fade-in">
              <div className="border-2 border-dashed border-neutral-200 rounded-xl overflow-hidden bg-neutral-50/50">
                 <SignaturePad ref={sigPadRef} />
              </div>
              
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5 ml-1">Nome de quem assinou</label>
                <input 
                  type="text" 
                  className="w-full border border-neutral-200 rounded-xl px-4 py-3 bg-white text-neutral-900 font-semibold focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm"
                  value={signedByName}
                  onChange={e => setSignedByName(e.target.value)}
                />
              </div>
            </div>
          )}
        </section>

        {/* Sessão 3: Observações */}
        <section className="bg-white p-5 rounded-xl shadow-sm border border-neutral-200">
          <h2 className="text-sm font-bold text-neutral-900 tracking-tight mb-3">3. Observações (Opcional)</h2>
          <textarea 
            className="w-full border border-neutral-200 rounded-xl p-3 text-sm text-neutral-900 focus:ring-primary-500 focus:border-primary-500 transition-colors shadow-sm bg-white resize-y min-h-[100px]"
            placeholder="Ex: Deixar silicone secando por 24h. Ajuste de roldana na próxima semana."
            value={obs}
            onChange={e => setObs(e.target.value)}
          />
        </section>

      </div>

      {/* Footer Fixo */}
      <div className="fixed bottom-0 w-full max-w-md bg-white/80 backdrop-blur-md border-t border-neutral-200 p-4 shadow-lg">
        <button 
          disabled={isSubmitting}
          onClick={handleSubmit}
          className="w-full bg-primary-600 active:bg-primary-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-all"
        >
          {isSubmitting ? (
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-t-2 border-white"></div>
          ) : (
            <>
              <Check size={22} />
              Confirmar Conclusão
            </>
          )}
        </button>
      </div>

      <ErrorModal
        isOpen={Boolean(errorMessage)}
        title="Atenção - Finalização"
        message={errorMessage || ''}
        onClose={() => setErrorMessage(null)}
      />

      <SuccessModal
        isOpen={Boolean(successMessage)}
        title="Instalação Finalizada! 🎉"
        message={successMessage || ''}
        onClose={() => {
          setSuccessMessage(null);
          navigate('/kanban');
        }}
        actionLabel="💬 Cobrar via WhatsApp"
        onAction={async () => {
          try {
            const res = await api.post(`/finance/send-bill/${id}`);
            window.open(res.data.url, '_blank');
          } catch (e) { /* fallback to kanban */ }
          navigate('/kanban');
        }}
      />
    </div>
  );
};
