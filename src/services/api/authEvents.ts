import { clearAuthCredentials } from '../../utils/authStorage';

type Callback = () => void;
const listeners = new Set<Callback>();

export const authEvents = {
  subscribe(listener: Callback) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async emitUnauthorized() {
    if (__DEV__) {
      console.log('authEvents - emitUnauthorized called. Clearing credentials...');
    }
    try {
      await clearAuthCredentials();
    } catch (e) {
      console.error('Error clearing storage on unauthorized event:', e);
    }

    listeners.forEach(listener => {
      try {
        listener();
      } catch (e) {
        console.error('Error executing unauthorized listener:', e);
      }
    });
  }
};
