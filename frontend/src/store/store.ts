import { configureStore } from '@reduxjs/toolkit';
import account from '@/features/account/accountSlice';
import auth from '@/features/auth/authSlice';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    auth,
    account,
    ui: uiReducer,
  },
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
