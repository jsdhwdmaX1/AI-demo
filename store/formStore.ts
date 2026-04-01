import { create } from 'zustand';

interface FormStore {
  name: string;
  phone: string;
  email: string;
  updateField: (field: 'name' | 'phone' | 'email', value: string) => void;
  resetForm: () => void;
}

export const useFormStore = create<FormStore>((set) => ({
  name: '',
  phone: '',
  email: '',
  updateField: (field, value) => set((state) => ({ ...state, [field]: value })),
  resetForm: () => set({ name: '', phone: '', email: '' }),
}));
