import { configureStore } from '@reduxjs/toolkit';
import auth from '@/features/auth/authSlice';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    auth,
    ui: uiReducer,
  },
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
