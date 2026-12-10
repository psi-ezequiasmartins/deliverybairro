/**
 * Rotas do CourierApp integradas ao esquema compartilhado do DeliveryBairro.
 */

const express = require('express');
const authMiddleware = require('./auth.js');
const db = require('./config/database.js');
const { getIO } = require('./io.js');

const router = express.Router();

router.use(authMiddleware);

function getCourierId(req) {
  return req.auth?.type === 'courier'
    ? req.auth.courierId || req.auth.id
    : null;
}

function courierOrder(row) {
  return {
    ...row,
    ORDER_ID: row.PEDIDO_ID,
    ORDER_STATUS: row.STATUS,
    TOTAL_AMOUNT: row.VR_TOTAL,
    STATUS: row.COURIER_STATUS || 'available'
  };
}

function emitOrderUpdate(orderId, status, courierStatus) {
  db.query('SELECT USER_ID, COURIER_ID FROM pedidos WHERE PEDIDO_ID = ?', [orderId])
    .then(([orders]) => {
      if (!orders.length) return;

      const event = {
        orderId: Number(orderId),
        status,
        courierStatus,
        courierId: orders[0].COURIER_ID
      };
      const io = getIO();
      if (!io) return;

      if (orders[0].USER_ID) io.to(`user_${orders[0].USER_ID}`).emit('orderStatusUpdated', event);
      io.to(`order_${orderId}`).emit('orderStatusUpdated', event);
    })
    .catch((error) => {
      console.error('Falha ao emitir atualização do pedido:', error.message);
    });
}

const orderSelect = `
  SELECT
    p.*,
    d.DELIVERY_NOME AS RESTAURANT_NAME,
    CONCAT_WS(', ', d.ENDERECO, NULLIF(d.NUMERO, ''), NULLIF(d.COMPLEMENTO, ''),
      NULLIF(d.BAIRRO, ''), NULLIF(d.CIDADE, ''), NULLIF(d.UF, '')) AS PICKUP_ADDRESS,
    d.TELEFONE AS RESTAURANT_PHONE,
    d.LATITUDE AS PICKUP_LATITUDE,
    d.LONGITUDE AS PICKUP_LONGITUDE,
    c.TRANSPORTE AS VEHICLE_TYPE,
    CONCAT_WS(' ', u.NOME, u.SOBRENOME) AS CUSTOMER_NAME,
    u.SOBRENOME AS CUSTOMER_SURNAME,
    u.TELEFONE AS CUSTOMER_PHONE,
    p.ENDERECO_ENTREGA AS DELIVERY_ADDRESS,
    p.LATITUDE AS DELIVERY_LATITUDE,
    p.LONGITUDE AS DELIVERY_LONGITUDE
  FROM pedidos p
  LEFT JOIN deliveries d ON d.DELIVERY_ID = p.DELIVERY_ID
  LEFT JOIN couriers c ON c.COURIER_ID = p.COURIER_ID
  LEFT JOIN usuarios u ON u.USER_ID = p.USER_ID
`;

router.get('/api/courier/:courierId', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId || String(courierId) !== String(req.params.courierId)) {
    return res.sendStatus(403);
  }

  try {
    const [couriers] = await db.query(`
      SELECT c.COURIER_ID, c.NOME, c.SOBRENOME, c.EMAIL, c.TELEFONE,
        c.TRANSPORTE, c.PLACA, c.URL_IMAGEM, c.STATUS,
        (SELECT COUNT(*) FROM pedidos p
          WHERE p.COURIER_ID = c.COURIER_ID AND p.COURIER_STATUS = 'delivered'
        ) AS TOTAL_DELIVERIES
      FROM couriers c
      WHERE c.COURIER_ID = ?
    `, [courierId]);

    if (!couriers.length) return res.status(404).json({ error: 'Entregador não encontrado' });
    return res.json({ ...couriers[0], RATING: 0 });
  } catch (error) {
    console.error('Erro ao buscar entregador:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/api/courier/:courierId/status', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId || String(courierId) !== String(req.params.courierId)) {
    return res.sendStatus(403);
  }

  const { status } = req.body;
  if (!['online', 'offline', 'busy'].includes(status)) {
    return res.status(400).json({ error: 'Status inválido' });
  }

  try {
    await db.query(
      'UPDATE couriers SET STATUS = ? WHERE COURIER_ID = ?',
      [status, courierId]
    );
    return res.json({ success: true, status });
  } catch (error) {
    console.error('Erro ao atualizar status do entregador:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.get('/api/courier/orders/available', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [orders] = await db.query(`
      ${orderSelect}
      WHERE p.STATUS = 'PRONTO_PARA_RETIRADA'
        AND p.COURIER_ID IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM courier_order_rejections r
          WHERE r.PEDIDO_ID = p.PEDIDO_ID AND r.COURIER_ID = ?
        )
      ORDER BY p.DATA DESC
      LIMIT 50
    `, [courierId]);
    return res.json(orders.map(courierOrder));
  } catch (error) {
    console.error('Erro ao buscar pedidos disponíveis:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.get('/api/courier/orders/accepted', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [orders] = await db.query(`
      ${orderSelect}
      WHERE p.COURIER_ID = ?
        AND p.COURIER_STATUS IN ('accepted', 'picking_up', 'in_delivery')
      ORDER BY p.DATA DESC
    `, [courierId]);
    return res.json(orders.map(courierOrder));
  } catch (error) {
    console.error('Erro ao buscar pedidos aceitos:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.post('/api/courier/orders/:orderId/accept', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [result] = await db.query(`
      UPDATE pedidos
      SET COURIER_ID = ?, COURIER_STATUS = 'accepted'
      WHERE PEDIDO_ID = ? AND STATUS = 'PRONTO_PARA_RETIRADA'
        AND COURIER_ID IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM courier_order_rejections r
          WHERE r.PEDIDO_ID = pedidos.PEDIDO_ID AND r.COURIER_ID = ?
        )
    `, [courierId, req.params.orderId, courierId]);
    if (!result.affectedRows) return res.status(409).json({ error: 'Pedido não disponível' });

    emitOrderUpdate(req.params.orderId, 'PRONTO_PARA_RETIRADA', 'accepted');
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao aceitar pedido:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.post('/api/courier/orders/:orderId/reject', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [orders] = await db.query(`
      SELECT PEDIDO_ID FROM pedidos
      WHERE PEDIDO_ID = ? AND STATUS = 'PRONTO_PARA_RETIRADA'
        AND COURIER_ID IS NULL
    `, [req.params.orderId]);
    if (!orders.length) return res.status(409).json({ error: 'Pedido não disponível' });

    await db.query(`
      INSERT INTO courier_order_rejections (COURIER_ID, PEDIDO_ID, REASON)
      VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE REASON = VALUES(REASON)
    `, [courierId, req.params.orderId, String(req.body.reason || '').slice(0, 255)]);
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao rejeitar pedido:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.get('/api/courier/orders/:orderId', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [orders] = await db.query(`
      ${orderSelect}
      WHERE p.PEDIDO_ID = ?
        AND (p.COURIER_ID = ? OR
          (p.COURIER_ID IS NULL AND p.STATUS = 'PRONTO_PARA_RETIRADA'))
    `, [req.params.orderId, courierId]);
    if (!orders.length) return res.status(404).json({ error: 'Pedido não encontrado' });

    const [items] = await db.query(`
      SELECT i.ITEM_ID, i.QTD AS QUANTITY, i.VR_UNITARIO AS PRICE,
        i.TOTAL, i.OBS, p.PRODUTO_NOME AS NAME
      FROM itens i
      LEFT JOIN produtos p ON p.PRODUTO_ID = i.PRODUTO_ID
      WHERE i.PEDIDO_ID = ?
    `, [req.params.orderId]);
    return res.json({ ...courierOrder(orders[0]), ITEMS: items });
  } catch (error) {
    console.error('Erro ao buscar detalhes do pedido:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/api/courier/orders/:orderId/pickup/start', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [result] = await db.query(`
      UPDATE pedidos SET COURIER_STATUS = 'picking_up', PICKUP_STARTED_AT = NOW()
      WHERE PEDIDO_ID = ? AND COURIER_ID = ?
        AND COURIER_STATUS = 'accepted' AND STATUS = 'PRONTO_PARA_RETIRADA'
    `, [req.params.orderId, courierId]);
    if (!result.affectedRows) return res.status(409).json({ error: 'Pedido não está aguardando coleta' });

    emitOrderUpdate(req.params.orderId, 'PRONTO_PARA_RETIRADA', 'picking_up');
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao iniciar coleta:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/api/courier/orders/:orderId/pickup/confirm', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [result] = await db.query(`
      UPDATE pedidos
      SET COURIER_STATUS = 'in_delivery', STATUS = 'SAIU_PARA_ENTREGA',
        PICKUP_CONFIRMED_AT = NOW()
      WHERE PEDIDO_ID = ? AND COURIER_ID = ?
        AND COURIER_STATUS = 'picking_up' AND STATUS = 'PRONTO_PARA_RETIRADA'
    `, [req.params.orderId, courierId]);
    if (!result.affectedRows) return res.status(409).json({ error: 'Pedido não está em coleta' });

    emitOrderUpdate(req.params.orderId, 'SAIU_PARA_ENTREGA', 'in_delivery');
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao confirmar coleta:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/api/courier/orders/:orderId/delivery/start', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [result] = await db.query(`
      UPDATE pedidos SET DELIVERY_STARTED_AT = COALESCE(DELIVERY_STARTED_AT, NOW())
      WHERE PEDIDO_ID = ? AND COURIER_ID = ?
        AND COURIER_STATUS = 'in_delivery' AND STATUS = 'SAIU_PARA_ENTREGA'
    `, [req.params.orderId, courierId]);
    if (!result.affectedRows) {
      const [orders] = await db.query(`
        SELECT PEDIDO_ID FROM pedidos WHERE PEDIDO_ID = ? AND COURIER_ID = ?
          AND COURIER_STATUS = 'in_delivery' AND STATUS = 'SAIU_PARA_ENTREGA'
      `, [req.params.orderId, courierId]);
      if (!orders.length) return res.status(409).json({ error: 'Pedido ainda não foi coletado' });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao iniciar entrega:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/api/courier/orders/:orderId/delivery/complete', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  try {
    const [result] = await db.query(`
      UPDATE pedidos
      SET COURIER_STATUS = 'delivered', STATUS = 'ENTREGUE', DELIVERED_AT = NOW()
      WHERE PEDIDO_ID = ? AND COURIER_ID = ?
        AND COURIER_STATUS = 'in_delivery' AND STATUS = 'SAIU_PARA_ENTREGA'
    `, [req.params.orderId, courierId]);
    if (!result.affectedRows) return res.status(409).json({ error: 'Pedido não está em entrega' });

    emitOrderUpdate(req.params.orderId, 'ENTREGUE', 'delivered');
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao finalizar entrega:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.put('/api/courier/orders/:orderId/location', async (req, res) => {
  const courierId = getCourierId(req);
  if (!courierId) return res.sendStatus(403);

  const { latitude: rawLatitude, longitude: rawLongitude } = req.body;
  if (rawLatitude === null || rawLatitude === undefined || rawLatitude === '' ||
      rawLongitude === null || rawLongitude === undefined || rawLongitude === '') {
    return res.status(400).json({ error: 'Coordenadas inválidas' });
  }
  const latitude = Number(rawLatitude);
  const longitude = Number(rawLongitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return res.status(400).json({ error: 'Coordenadas inválidas' });
  }

  try {
    const [result] = await db.query(`
      INSERT INTO delivery_tracking (PEDIDO_ID, COURIER_ID, LATITUDE, LONGITUDE, UPDATED_AT)
      SELECT PEDIDO_ID, COURIER_ID, ?, ?, NOW()
      FROM pedidos
      WHERE PEDIDO_ID = ? AND COURIER_ID = ?
        AND COURIER_STATUS IN ('picking_up', 'in_delivery')
      ON DUPLICATE KEY UPDATE
        COURIER_ID = VALUES(COURIER_ID),
        LATITUDE = VALUES(LATITUDE),
        LONGITUDE = VALUES(LONGITUDE),
        UPDATED_AT = VALUES(UPDATED_AT)
    `, [latitude, longitude, req.params.orderId, courierId]);

    if (!result.affectedRows) return res.status(409).json({ error: 'Pedido não está em andamento' });
    return res.json({ success: true });
  } catch (error) {
    console.error('Erro ao atualizar localização:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

router.get('/api/orders/:orderId/tracking', async (req, res) => {
  const userId = req.auth?.type === 'user' ? req.auth.id : null;
  const courierId = getCourierId(req);
  if (!userId && !courierId) return res.sendStatus(403);

  try {
    const [orders] = await db.query(`
      SELECT p.PEDIDO_ID, p.USER_ID, p.COURIER_ID, p.STATUS,
        p.COURIER_STATUS, p.ENDERECO_ENTREGA AS DELIVERY_ADDRESS,
        p.LATITUDE AS DELIVERY_LATITUDE, p.LONGITUDE AS DELIVERY_LONGITUDE,
        d.DELIVERY_NOME AS RESTAURANT_NAME,
        CONCAT_WS(', ', d.ENDERECO, NULLIF(d.NUMERO, ''), NULLIF(d.COMPLEMENTO, ''),
          NULLIF(d.BAIRRO, ''), NULLIF(d.CIDADE, ''), NULLIF(d.UF, '')) AS PICKUP_ADDRESS,
        d.LATITUDE AS PICKUP_LATITUDE, d.LONGITUDE AS PICKUP_LONGITUDE,
        t.LATITUDE, t.LONGITUDE, t.UPDATED_AT
      FROM pedidos p
      LEFT JOIN deliveries d ON d.DELIVERY_ID = p.DELIVERY_ID
      LEFT JOIN delivery_tracking t ON t.PEDIDO_ID = p.PEDIDO_ID
      WHERE p.PEDIDO_ID = ?
    `, [req.params.orderId]);
    if (!orders.length) return res.status(404).json({ error: 'Pedido não encontrado' });

    const order = orders[0];
    if ((userId && String(order.USER_ID) !== String(userId)) ||
        (courierId && String(order.COURIER_ID) !== String(courierId))) {
      return res.sendStatus(403);
    }
    return res.json({
      orderId: order.PEDIDO_ID,
      courierId: order.COURIER_ID,
      status: order.STATUS,
      courierStatus: order.COURIER_STATUS,
      deliveryAddress: order.DELIVERY_ADDRESS,
      deliveryLatitude: order.DELIVERY_LATITUDE,
      deliveryLongitude: order.DELIVERY_LONGITUDE,
      pickupAddress: order.PICKUP_ADDRESS,
      pickupLatitude: order.PICKUP_LATITUDE,
      pickupLongitude: order.PICKUP_LONGITUDE,
      latitude: order.LATITUDE,
      longitude: order.LONGITUDE,
      updatedAt: order.UPDATED_AT
    });
  } catch (error) {
    console.error('Erro ao buscar rastreamento do pedido:', error);
    return res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
