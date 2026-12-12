import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { billingRequest, changePlanRequest, topupRequest } from '@/api-requests/billing.requests';
import { logout } from '@/features/auth/authSlice';
import type { BillingOverview } from '@/types/billing';

export const fetchAccount = createAsyncThunk('account/fetch', billingRequest);
export const topup = createAsyncThunk('account/topup', topupRequest);
export const changePlan = createAsyncThunk('account/plan', changePlanRequest);

interface AccountState {
  data: BillingOverview | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
}

const initialState: AccountState = { data: null, status: 'idle', error: null };

// One source of truth for plan, wallet and usage: the sidebar and the billing page both read it.
const slice = createSlice({
  name: 'account',
  initialState,
  reducers: {},
  extraReducers: (b) => {
    b.addCase(fetchAccount.pending, (s) => {
      if (!s.data) s.status = 'loading';
      s.error = null;
    })
      .addCase(fetchAccount.rejected, (s) => {
        s.status = 'error';
        s.error = 'Không tải được thông tin thanh toán của tài khoản.';
      })
      .addCase(logout.fulfilled, () => initialState)
      .addMatcher(isAnyOf(fetchAccount.fulfilled, topup.fulfilled, changePlan.fulfilled), (s, a) => {
        s.data = a.payload;
        s.status = 'ready';
        s.error = null;
      });
  },
});

export default slice.reducer;
