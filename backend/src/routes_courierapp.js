const express = require('express');
const jwt = require('jsonwebtoken');
const db = require('./config/database');
const authMiddleware = require('./auth');
const passwordReset = require('./services/passwordReset');
const { hashPassword } = require('./utils/hash');

const router = express.Router();
const JWT_SECRET = '#23f3dDF209B6dDc156e79F5405402ACffA1b7686';
const validTransports = new Set(['DRIVING', 'BICYCLING', 'WALKING']);
const schemaErrorCodes = new Set(['ER_BAD_FIELD_ERROR', 'ER_NO_SUCH_TABLE', 'ER_BAD_TABLE_ERROR']);

function isSchemaError(error) {
  return schemaErrorCodes.has(error.code);
}

function getLocalDateTime(timezoneOffset) {
  const date = new Date(Date.now() - timezoneOffset * 60000);
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function getClientIp(req) {
  const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
  return String(rawIp).split(',')[0].trim().replace('::ffff:', '');
}

function emitOrderUpdate(order, extra = {}) {
  try {
    const io = require('./io').getIO();
    if (!io) return;
    const event = {
      orderId: Number(order.PEDIDO_ID),
      userId: Number(order.USER_ID),
      courierId: Number(order.COURIER_ID),
      status: order.STATUS,
      courierStatus: order.COURIER_STATUS,
      ...extra
    };
    io.to(`user_${event.userId}`).emit('orderStatusUpdated', event);
    io.to(`order_${event.orderId}`).emit('orderStatusUpdated', event);
  } catch (error) {
    console.error('Falha ao emitir atualização do pedido:', error.message);
  }
}

async function findCourier(courierId, userId) {
  const [rows] = await db.query(
    `SELECT c.COURIER_ID, c.USER_ID, c.TRANSPORTE, c.PLACA, c.CHV, c.STATUS,
            u.NOME, u.SOBRENOME, u.EMAIL, u.TELEFONE, u.URL_IMAGEM
     FROM couriers c
     INNER JOIN usuarios u ON u.USER_ID = c.USER_ID
     WHERE c.COURIER_ID = ? AND c.USER_ID = ? AND u.CHV = '1'
     LIMIT 1`,
    [courierId, userId]
  );
  return rows[0] || null;
}

async function requireActiveCourier(req, res) {
  if (req.auth?.type !== 'courier' || !req.auth.courierId || !req.auth.userId) {
    res.status(403).json({ error: 'COURIER_AUTHENTICATION_REQUIRED' });
    return null;
  }
  const courier = await findCourier(req.auth.courierId, req.auth.userId);
  if (!courier || String(courier.CHV) !== '1') {
    res.status(403).json({ error: 'COURIER_PROFILE_DISABLED' });
    return null;
  }
  return courier;
}

function orderSelect() {
  return `
    SELECT p.PEDIDO_ID AS orderId,
           p.USER_ID AS userId,
           p.DELIVERY_ID AS deliveryId,
           p.COURIER_ID AS courierId,
           p.STATUS AS status,
           p.COURIER_STATUS AS courierStatus,
           p.DATA AS createdAt,
           p.ENDERECO_ENTREGA AS deliveryAddress,
           p.LATITUDE AS deliveryLatitude,
           p.LONGITUDE AS deliveryLongitude,
           d.DELIVERY_NOME AS deliveryName,
           d.TELEFONE AS deliveryPhone,
           d.LATITUDE AS pickupLatitude,
           d.LONGITUDE AS pickupLongitude,
           c.TRANSPORTE AS TRANSPORTE,
           CONCAT_WS(', ', d.ENDERECO, NULLIF(d.NUMERO, ''), NULLIF(d.BAIRRO, ''),
             NULLIF(d.CIDADE, ''), NULLIF(d.UF, '')) AS pickupAddress,
           CONCAT_WS(' ', u.NOME, u.SOBRENOME) AS customerName,
           u.TELEFONE AS customerPhone
    FROM pedidos p
    INNER JOIN deliveries d ON d.DELIVERY_ID = p.DELIVERY_ID
    LEFT JOIN usuarios u ON u.USER_ID = p.USER_ID
    LEFT JOIN couriers c ON c.COURIER_ID = p.COURIER_ID
  `;
}

async function getCourierOrder(orderId, courierId) {
  const [rows] = await db.query(
    `${orderSelect()}
     WHERE p.PEDIDO_ID = ? AND p.COURIER_ID = ?
     LIMIT 1`,
    [orderId, courierId]
  );
  return rows[0] || null;
}

async function getUserForCourier(email, password) {
  const [users] = await db.query(
    `SELECT USER_ID, NOME, SOBRENOME, EMAIL, TELEFONE, URL_IMAGEM, CHV
     FROM usuarios
     WHERE EMAIL = ? AND \`PASSWORD\` = ?
     LIMIT 1`,
    [email, hashPassword(password)]
  );
  return users[0] || null;
}

router.post('/api/courier/authenticate', async (req, res) => {
  try {
    const { EMAIL, PASSWORD, timezoneOffset } = req.body;
    if (typeof EMAIL !== 'string' || !EMAIL.trim() ||
        typeof PASSWORD !== 'string' || !PASSWORD ||
        !Number.isFinite(timezoneOffset)) {
      return res.status(400).json({ error: 'INVALID_CREDENTIALS' });
    }

    const user = await getUserForCourier(EMAIL.trim().toLowerCase(), PASSWORD);
    if (!user || String(user.CHV) !== '1') {
      return res.status(401).json({ error: user ? 'USER_ACCOUNT_DISABLED' : 'INVALID_CREDENTIALS' });
    }

    const [profiles] = await db.query(
      `SELECT COURIER_ID, USER_ID, TRANSPORTE, PLACA, CHV, STATUS
       FROM couriers
       WHERE USER_ID = ?
       LIMIT 1`,
      [user.USER_ID]
    );
    if (!profiles.length) return res.status(403).json({ error: 'COURIER_PROFILE_REQUIRED' });
    const profile = profiles[0];
    if (String(profile.CHV) !== '1') {
      return res.status(403).json({ error: 'COURIER_PROFILE_PENDING' });
    }

    const dtAccess = getLocalDateTime(timezoneOffset);
    const expiresAt = new Date(Date.now() - timezoneOffset * 60000 + 10800 * 1000)
      .toISOString().slice(0, 19).replace('T', ' ');
    const token = jwt.sign({
      id: user.USER_ID,
      userId: user.USER_ID,
      courierId: profile.COURIER_ID,
      type: 'courier',
      dt_access: dtAccess,
      chv: '1'
    }, JWT_SECRET, { expiresIn: '3h', algorithm: 'HS256' });

    await db.query(
      `INSERT INTO userlog (USER_ID, IP_ADDRESS, DT_ACCESS, TOKEN, EXPIRATION_TIME, CHV)
       VALUES (?, ?, ?, ?, ?, '1')`,
      [user.USER_ID, getClientIp(req), dtAccess, token, expiresAt]
    );

    return res.status(200).json({
      token,
      expiresIn: 10800,
      userId: user.USER_ID,
      courier: {
        COURIER_ID: profile.COURIER_ID,
        USER_ID: user.USER_ID,
        NOME: user.NOME,
        SOBRENOME: user.SOBRENOME,
        EMAIL: user.EMAIL,
        TELEFONE: user.TELEFONE,
        URL_IMAGEM: user.URL_IMAGEM,
        TRANSPORTE: profile.TRANSPORTE,
        PLACA: profile.PLACA,
        CHV: profile.CHV,
        STATUS: profile.STATUS
      }
    });
  } catch (error) {
    console.error('Erro na autenticação do Courier:', { code: error.code, message: error.message });
    return res.status(isSchemaError(error) ? 503 : 500).json({
      error: isSchemaError(error) ? 'COURIER_SCHEMA_NOT_READY' : 'COURIER_AUTHENTICATION_ERROR'
    });
  }
});

router.post('/api/courier/register', async (req, res) => {
  try {
    const { EMAIL, PASSWORD, TRANSPORTE, PLACA = '' } = req.body;
    if (typeof EMAIL !== 'string' || !EMAIL.trim() ||
        typeof PASSWORD !== 'string' || PASSWORD.length < 6 ||
        !validTransports.has(TRANSPORTE) ||
        typeof PLACA !== 'string' || PLACA.length > 10) {
      return res.status(400).json({ error: 'INVALID_REGISTRATION_DATA' });
    }

    const user = await getUserForCourier(EMAIL.trim().toLowerCase(), PASSWORD);
    if (!user || String(user.CHV) !== '1') {
      return res.status(401).json({ error: 'USER_ACCOUNT_NOT_FOUND' });
    }

    const [existing] = await db.query(
      'SELECT COURIER_ID FROM couriers WHERE USER_ID = ? LIMIT 1',
      [user.USER_ID]
    );
    if (existing.length) return res.status(409).json({ error: 'EMAIL_ALREADY_REGISTERED' });

    const [result] = await db.query(
      `INSERT INTO couriers (USER_ID, TRANSPORTE, PLACA, CHV, STATUS)
       VALUES (?, ?, ?, '0', 'offline')`,
      [user.USER_ID, TRANSPORTE, PLACA.trim()]
    );
    return res.status(201).json({
      userId: user.USER_ID,
      courierId: result.insertId,
      status: 'PENDING'
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'EMAIL_ALREADY_REGISTERED' });
    }
    console.error('Erro ao criar perfil Courier:', { code: error.code, message: error.message });
    return res.status(500).json({ error: 'COURIER_REGISTRATION_ERROR' });
  }
});

router.post('/api/courier/request-password-reset', async (req, res) => {
  const { email } = req.body;
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'INVALID_EMAIL' });
  }
  try {
    await passwordReset.requestPasswordReset('courier', email.trim().toLowerCase());
    return res.status(200).json({ message: 'PASSWORD_RESET_CODE_SENT' });
  } catch (error) {
    console.error('Erro ao solicitar redefinição de senha Courier:', error.message);
    return res.status(500).json({ error: 'PASSWORD_RESET_ERROR' });
  }
});

router.post('/api/courier/reset-password', async (req, res) => {
  const { email, code, PASSWORD } = req.body;
  if (typeof email !== 'string' || !email.trim() ||
      typeof code !== 'string' || !/^\d{6}$/.test(code) ||
      typeof PASSWORD !== 'string' || PASSWORD.length < 6) {
    return res.status(400).json({ error: 'INVALID_PASSWORD_RESET_DATA' });
  }
  try {
    const reset = await passwordReset.resetPassword(
      'courier', email.trim().toLowerCase(), code, hashPassword(PASSWORD)
    );
    if (!reset) return res.status(400).json({ error: 'INVALID_OR_EXPIRED_RESET_CODE' });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Erro ao redefinir senha Courier:', error.message);
    return res.status(500).json({ error: 'PASSWORD_RESET_ERROR' });
  }
});

router.use(authMiddleware);

router.get('/api/courier/profile', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    return res.status(200).json({ userId: courier.USER_ID, courier: {
      COURIER_ID: courier.COURIER_ID,
      USER_ID: courier.USER_ID,
      NOME: courier.NOME,
      SOBRENOME: courier.SOBRENOME,
      EMAIL: courier.EMAIL,
      TELEFONE: courier.TELEFONE,
      URL_IMAGEM: courier.URL_IMAGEM,
      TRANSPORTE: courier.TRANSPORTE,
      PLACA: courier.PLACA,
      CHV: courier.CHV,
      STATUS: courier.STATUS
    } });
  } catch (error) {
    console.error('Erro ao carregar perfil Courier:', error.message);
    return res.status(500).json({ error: 'COURIER_PROFILE_LOAD_ERROR' });
  }
});

router.put('/api/courier/availability', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    const { STATUS } = req.body;
    if (!['online', 'offline'].includes(STATUS)) {
      return res.status(400).json({ error: 'INVALID_AVAILABILITY_STATUS' });
    }
    if (STATUS === 'offline' || STATUS === 'online') {
      const [active] = await db.query(
        `SELECT PEDIDO_ID FROM pedidos
         WHERE COURIER_ID = ? AND COURIER_STATUS IN ('accepted', 'picking_up', 'in_delivery')
         LIMIT 1`,
        [courier.COURIER_ID]
      );
      if (active.length) {
        await db.query(`UPDATE couriers SET STATUS = 'busy' WHERE COURIER_ID = ?`, [courier.COURIER_ID]);
        return res.status(409).json({ error: 'COURIER_DELIVERY_IN_PROGRESS' });
      }
    }
    await db.query('UPDATE couriers SET STATUS = ? WHERE COURIER_ID = ?', [STATUS, courier.COURIER_ID]);
    return res.status(200).json({ status: STATUS, courierId: courier.COURIER_ID });
  } catch (error) {
    console.error('Erro ao alterar disponibilidade Courier:', error.message);
    return res.status(500).json({ error: 'COURIER_AVAILABILITY_UPDATE_ERROR' });
  }
});

router.get('/api/courier/orders/available', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    const [orders] = await db.query(
      `${orderSelect()}
       WHERE p.STATUS = 'PRONTO_PARA_RETIRADA' AND p.COURIER_ID IS NULL
       ORDER BY p.DATA ASC`
    );
    return res.status(200).json({ orders });
  } catch (error) {
    console.error('Erro ao listar pedidos disponíveis:', error.message);
    return res.status(500).json({ error: 'COURIER_AVAILABLE_ORDERS_ERROR' });
  }
});

router.get('/api/courier/orders/accepted', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    const [orders] = await db.query(
      `${orderSelect()}
       WHERE p.COURIER_ID = ?
         AND p.COURIER_STATUS IN ('accepted', 'picking_up', 'in_delivery')
       ORDER BY p.DATA ASC`,
      [courier.COURIER_ID]
    );
    return res.status(200).json({ orders });
  } catch (error) {
    console.error('Erro ao listar entregas aceitas:', error.message);
    return res.status(500).json({ error: 'COURIER_ACCEPTED_ORDERS_ERROR' });
  }
});

router.post('/api/courier/orders/:orderId/accept', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    if (courier.STATUS !== 'online') return res.status(409).json({ error: 'COURIER_MUST_BE_ONLINE' });
    const [claimed] = await db.query(
      `UPDATE couriers SET STATUS = 'busy'
       WHERE COURIER_ID = ? AND CHV = '1' AND STATUS = 'online'`,
      [courier.COURIER_ID]
    );
    if (!claimed.affectedRows) return res.status(409).json({ error: 'COURIER_MUST_BE_ONLINE' });
    let result;
    try {
      [result] = await db.query(
        `UPDATE pedidos
         SET COURIER_ID = ?, COURIER_STATUS = 'accepted'
         WHERE PEDIDO_ID = ? AND STATUS = 'PRONTO_PARA_RETIRADA' AND COURIER_ID IS NULL`,
        [courier.COURIER_ID, req.params.orderId]
      );
    } catch (error) {
      try {
        await db.query(`UPDATE couriers SET STATUS = 'online' WHERE COURIER_ID = ? AND STATUS = 'busy'`, [courier.COURIER_ID]);
      } catch (restoreError) {
        console.error('Falha ao restaurar disponibilidade após erro ao aceitar pedido:', restoreError.message);
      }
      throw error;
    }
    if (!result.affectedRows) {
      await db.query(`UPDATE couriers SET STATUS = 'online' WHERE COURIER_ID = ? AND STATUS = 'busy'`, [courier.COURIER_ID]);
      return res.status(409).json({ error: 'ORDER_NOT_AVAILABLE' });
    }
    const order = await getCourierOrder(req.params.orderId, courier.COURIER_ID);
    emitOrderUpdate({
      PEDIDO_ID: order.orderId,
      USER_ID: order.userId,
      COURIER_ID: order.courierId,
      STATUS: order.status,
      COURIER_STATUS: order.courierStatus
    });
    return res.status(200).json({ order });
  } catch (error) {
    console.error('Erro ao aceitar pedido:', error.message);
    return res.status(500).json({ error: 'COURIER_ACCEPT_ORDER_ERROR' });
  }
});

router.post('/api/courier/orders/:orderId/pickup', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    const [result] = await db.query(
      `UPDATE pedidos
       SET COURIER_STATUS = 'in_delivery',
           STATUS = 'SAIU_PARA_ENTREGA',
           PICKUP_STARTED_AT = COALESCE(PICKUP_STARTED_AT, NOW()),
           PICKUP_CONFIRMED_AT = NOW(),
           DELIVERY_STARTED_AT = NOW()
       WHERE PEDIDO_ID = ? AND COURIER_ID = ?
         AND COURIER_STATUS IN ('accepted', 'picking_up')`,
      [req.params.orderId, courier.COURIER_ID]
    );
    if (!result.affectedRows) return res.status(409).json({ error: 'INVALID_ORDER_STATUS' });
    const order = await getCourierOrder(req.params.orderId, courier.COURIER_ID);
    emitOrderUpdate({
      PEDIDO_ID: order.orderId, USER_ID: order.userId, COURIER_ID: order.courierId,
      STATUS: order.status, COURIER_STATUS: order.courierStatus
    });
    return res.status(200).json({ order });
  } catch (error) {
    console.error('Erro ao confirmar retirada:', error.message);
    return res.status(500).json({ error: 'COURIER_PICKUP_ERROR' });
  }
});

router.post('/api/courier/orders/:orderId/deliver', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    const [result] = await db.query(
      `UPDATE pedidos
       SET COURIER_STATUS = 'delivered', STATUS = 'ENTREGUE', DELIVERED_AT = NOW()
       WHERE PEDIDO_ID = ? AND COURIER_ID = ? AND COURIER_STATUS = 'in_delivery'`,
      [req.params.orderId, courier.COURIER_ID]
    );
    if (!result.affectedRows) return res.status(409).json({ error: 'INVALID_ORDER_STATUS' });
    await db.query(`UPDATE couriers SET STATUS = 'online' WHERE COURIER_ID = ?`, [courier.COURIER_ID]);
    const order = await getCourierOrder(req.params.orderId, courier.COURIER_ID);
    emitOrderUpdate({
      PEDIDO_ID: order.orderId, USER_ID: order.userId, COURIER_ID: order.courierId,
      STATUS: order.status, COURIER_STATUS: order.courierStatus
    });
    return res.status(200).json({ order });
  } catch (error) {
    console.error('Erro ao confirmar entrega:', error.message);
    return res.status(500).json({ error: 'COURIER_DELIVERY_ERROR' });
  }
});

router.post('/api/courier/orders/:orderId/location', async (req, res) => {
  try {
    const courier = await requireActiveCourier(req, res);
    if (!courier) return;
    const latitude = Number(req.body.latitude);
    const longitude = Number(req.body.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'INVALID_COORDINATES' });
    }
    const [orders] = await db.query(
      `SELECT PEDIDO_ID, USER_ID, DELIVERY_ID, COURIER_ID, STATUS, COURIER_STATUS
       FROM pedidos
       WHERE PEDIDO_ID = ? AND COURIER_ID = ?
         AND COURIER_STATUS IN ('accepted', 'picking_up', 'in_delivery')
       LIMIT 1`,
      [req.params.orderId, courier.COURIER_ID]
    );
    if (!orders.length) return res.status(404).json({ error: 'COURIER_ORDER_NOT_FOUND' });
    const order = orders[0];
    await db.query(
      `INSERT INTO delivery_tracking (PEDIDO_ID, COURIER_ID, LATITUDE, LONGITUDE, RECORDED_AT)
       VALUES (?, ?, ?, ?, NOW())`,
      [order.PEDIDO_ID, courier.COURIER_ID, latitude, longitude]
    );
    emitOrderUpdate(order, { latitude, longitude });
    return res.status(200).json({ orderId: Number(order.PEDIDO_ID), courierId: courier.COURIER_ID, latitude, longitude });
  } catch (error) {
    console.error('Erro ao registrar localização Courier:', error.message);
    return res.status(500).json({ error: 'COURIER_LOCATION_UPDATE_ERROR' });
  }
});

router.get('/api/orders/:orderId/tracking', async (req, res) => {
  try {
    const [orders] = await db.query(
      `SELECT p.PEDIDO_ID, p.USER_ID, p.DELIVERY_ID, p.COURIER_ID, p.STATUS,
              p.COURIER_STATUS, p.LATITUDE AS deliveryLatitude,
              p.LONGITUDE AS deliveryLongitude,
              d.LATITUDE AS pickupLatitude, d.LONGITUDE AS pickupLongitude
       FROM pedidos p
       INNER JOIN deliveries d ON d.DELIVERY_ID = p.DELIVERY_ID
       WHERE p.PEDIDO_ID = ?
       LIMIT 1`,
      [req.params.orderId]
    );
    if (!orders.length) return res.status(404).json({ error: 'ORDER_NOT_FOUND' });
    const order = orders[0];
    const ownsOrder = req.auth?.type === 'user' && Number(req.auth.id) === Number(order.USER_ID);
    const assignedCourier = req.auth?.type === 'courier' &&
      Number(req.auth.courierId) === Number(order.COURIER_ID);
    if (!ownsOrder && !assignedCourier) return res.sendStatus(403);

    const [locations] = order.COURIER_ID
      ? await db.query(
        `SELECT LATITUDE, LONGITUDE, RECORDED_AT
         FROM delivery_tracking
         WHERE PEDIDO_ID = ? AND COURIER_ID = ?
         ORDER BY RECORDED_AT DESC, TRACKING_ID DESC
         LIMIT 1`,
        [order.PEDIDO_ID, order.COURIER_ID]
      )
      : [[]];
    const latest = locations[0] || {};
    return res.status(200).json({
      orderId: Number(order.PEDIDO_ID),
      userId: Number(order.USER_ID),
      deliveryId: Number(order.DELIVERY_ID),
      courierId: order.COURIER_ID ? Number(order.COURIER_ID) : null,
      status: order.STATUS,
      courierStatus: order.COURIER_STATUS,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
      deliveryLatitude: order.deliveryLatitude,
      deliveryLongitude: order.deliveryLongitude,
      latitude: latest.LATITUDE ?? null,
      longitude: latest.LONGITUDE ?? null,
      updatedAt: latest.RECORDED_AT ?? null
    });
  } catch (error) {
    console.error('Erro ao carregar rastreamento do pedido:', error.message);
    return res.status(500).json({ error: 'ORDER_TRACKING_ERROR' });
  }
});

module.exports = router;
