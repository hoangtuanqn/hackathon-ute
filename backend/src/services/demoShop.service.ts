// A deliberately vulnerable shop API with fake data, so the guard has something to protect in the demo.
import jwt from 'jsonwebtoken';

const DEMO_SECRET = 'demo-shop-secret-not-a-real-key'; // fake data only

const orders: Record<string, Record<string, unknown>> = {
  '1001': { orderId: '1001', userId: 'an', customerName: 'Nguyễn Văn An', phone: '0912345678', address: '12 Lê Lợi, Quận 1', total: 250000, note: 'Giao cho Nguyễn Văn An, gọi 0912345678' },
  '1002': { orderId: '1002', userId: 'binh', customerName: 'Trần Thị Bình', phone: '0987654321', address: '45 Võ Văn Ngân, Thủ Đức', total: 1800000, note: 'Gọi trước khi giao' },
};

export const demoShop = {
  get: (id: string) => (Object.hasOwn(orders, id) ? orders[id] : undefined),
  // no ownership check and no field filtering, on purpose
  update: (id: string, patch: object) => (Object.hasOwn(orders, id) ? (orders[id] = { ...orders[id], ...patch }) : undefined),
  kit: () => ({
    jwtSecret: DEMO_SECRET,
    tokens: { an: jwt.sign({ sub: 'an' }, DEMO_SECRET, { expiresIn: '1d' }), binh: jwt.sign({ sub: 'binh' }, DEMO_SECRET, { expiresIn: '1d' }) },
    samples: [
      { method: 'GET', path: '/orders/1001', response: orders['1001'] },
      { method: 'PATCH', path: '/orders/1001', requestBody: { address: '1 Đường Mới' }, response: orders['1001'] },
    ],
  }),
};
