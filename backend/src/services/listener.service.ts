import { store } from '../models/store';
import { Listener } from '../types';

export const getListeners = (): Listener[] => {
  return Array.from(store.listeners.values());
};
