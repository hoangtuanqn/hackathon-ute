export const errorMessage = (e: unknown) => (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message ?? 'Đã có lỗi xảy ra. Vui lòng thử lại.';
