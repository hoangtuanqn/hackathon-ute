import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { googleLoginRequest, logoutRequest, meRequest } from '@/api-requests/auth.requests';
import type { User } from '@/types/auth';

interface AuthState {
  user: User | null;
  status: 'loading' | 'ready'; // loading until the first /auth/me answers
}

export const fetchMe = createAsyncThunk('auth/me', () => meRequest().catch(() => null));
export const loginWithGoogle = createAsyncThunk('auth/google', googleLoginRequest);
export const logout = createAsyncThunk('auth/logout', logoutRequest);

const slice = createSlice({
  name: 'auth',
  initialState: { user: null, status: 'loading' } as AuthState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchMe.fulfilled, (s, a) => { s.user = a.payload; s.status = 'ready'; })
      .addCase(loginWithGoogle.fulfilled, (s, a) => { s.user = a.payload; })
      .addCase(logout.fulfilled, (s) => { s.user = null; });
  },
});

export default slice.reducer;
