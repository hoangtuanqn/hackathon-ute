import { createAsyncThunk, createSlice, isAnyOf } from '@reduxjs/toolkit';
import { billingRequest, changePlanRequest, topupRequest } from '@/api-requests/billing.requests';
import type { BillingOverview } from '@/types/billing';

export const fetchAccount = createAsyncThunk('account/fetch', billingRequest);
export const topup = createAsyncThunk('account/topup', topupRequest);
export const changePlan = createAsyncThunk('account/plan', changePlanRequest);

// One source of truth for plan, wallet and usage: the sidebar and the billing page both read it.
const slice = createSlice({
  name: 'account',
  initialState: { data: null as BillingOverview | null },
  reducers: {},
  extraReducers: (b) => {
    b.addMatcher(isAnyOf(fetchAccount.fulfilled, topup.fulfilled, changePlan.fulfilled), (s, a) => { s.data = a.payload; });
  },
});

export default slice.reducer;
