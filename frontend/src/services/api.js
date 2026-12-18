import axios from 'axios'

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'https://wallet-api-backend-91e4.onrender.com', timeout: 10000 })

export const walletApi = {
  createAccount: () => api.post('/accounts'),
  accounts: () => api.get('/accounts'),
  deposit: (accountId, amountPaise) => api.post(`/accounts/${encodeURIComponent(accountId)}/deposit`, { amount_paise: amountPaise }),
  transfer: (sourceId, destinationId, amountPaise) => api.post('/transfers', {
    source_account_id: sourceId, destination_account_id: destinationId, amount_paise: amountPaise,
  }),
  balance: (accountId) => api.get(`/accounts/${encodeURIComponent(accountId)}/balance`),
  transactions: () => api.get('/transactions'),
}

export function getApiError(error) {
  const detail = error?.response?.data?.detail
  if (Array.isArray(detail)) return detail.map((item) => `${item.loc?.at(-1) || 'Input'}: ${item.msg}`).join(', ')
  return detail || error?.message || 'Something went wrong. Please try again.'
}

export default api
