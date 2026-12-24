import { api } from './api';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export const pushService = {
  async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.warn('Web Push não é suportado neste navegador/ambiente.');
      return null;
    }

    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      return reg;
    } catch (err) {
      console.error('Erro ao registrar Service Worker:', err);
      return null;
    }
  },

  async isSubscribed(): Promise<boolean> {
    if (!('serviceWorker' in navigator)) return false;
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      if (!reg) return false;
      const sub = await reg.pushManager.getSubscription();
      return !!sub;
    } catch {
      return false;
    }
  },

  async subscribeUser(): Promise<boolean> {
    try {
      const reg = await this.registerServiceWorker();
      if (!reg) return false;

      // Request browser notification permission
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        alert('Permissão de notificação negada no navegador. Habilite nas configurações do seu navegador para receber alertas.');
        return false;
      }

      // Fetch VAPID public key from backend
      const res = await api.get('/notifications/vapid-key');
      const publicKey = res.data.publicKey;
      if (!publicKey) throw new Error('Chave VAPID pública não obtida');

      const convertedKey = urlBase64ToUint8Array(publicKey);

      // Subscribe to PushManager
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedKey as unknown as BufferSource,
      });

      // Send subscription object to backend database
      await api.post('/notifications/subscribe', subscription.toJSON());

      return true;
    } catch (err: any) {
      console.error('Erro ao inscrever para Notificações Push:', err);
      alert('Erro ao ativar notificações: ' + (err.response?.data?.error || err.message));
      return false;
    }
  },

  async unsubscribeUser(): Promise<boolean> {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      if (!reg) return false;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api.post('/notifications/unsubscribe', { endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      return true;
    } catch (err) {
      console.error('Erro ao desativar notificações:', err);
      return false;
    }
  }
};
