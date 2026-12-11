  const publicRoutes = [
    '/api/courier/authenticate',
    '/api/courier/register',
    '/api/courier/request-password-reset',
    '/api/courier/reset-password'
  ];

// ==========================================
// AUTENTICAÇÃO DO COURIER (Entregador)
// ==========================================
router.post('/api/courier/authenticate', async (req, res) => {
  try {
    const { EMAIL, PASSWORD, timezoneOffset } = req.body;
    if (typeof EMAIL !== 'string' || !EMAIL.trim() ||
        typeof PASSWORD !== 'string' || !PASSWORD ||
        !Number.isFinite(timezoneOffset)) {
      return res.status(400).json({ error: 'INVALID_CREDENTIALS' });
    }

    const [couriers] = await db.query(
      `SELECT c.COURIER_ID, c.NOME, c.SOBRENOME, c.EMAIL, c.TELEFONE,
        c.TRANSPORTE, c.PLACA, c.URL_IMAGEM, c.CHV, c.STATUS,
        (SELECT COUNT(*) FROM pedidos p
          WHERE p.COURIER_ID = c.COURIER_ID AND p.COURIER_STATUS = 'delivered'
        ) AS TOTAL_DELIVERIES
       FROM couriers c
       INNER JOIN usuarios u ON u.EMAIL = c.EMAIL
       WHERE c.EMAIL = ? AND c.CHV = '1'
         AND u.CHV = '1' AND u.\`PASSWORD\` = ?
       LIMIT 1`,
      [EMAIL.trim().toLowerCase(), hashPassword(PASSWORD)]
    );
    if (couriers.length === 0) {
      return res.status(401).json({ error: 'INVALID_CREDENTIALS' });
    }

    const courier = couriers[0];
    const COURIER_ID = courier.COURIER_ID;
    const CHV = courier.CHV;
    const rawIp = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    const IP_ADDRESS = String(rawIp).split(',')[0].trim().replace('::ffff:', '');
    const serverTime = new Date();
    const localTime = new Date(serverTime.getTime() - timezoneOffset * 60000);
    const DT_ACCESS = localTime.toISOString().slice(0, 19).replace('T', ' ');
    const EXPIRATION_TIME = new Date(localTime.getTime() + 10800 * 1000).toISOString().slice(0, 19).replace('T', ' ');

    const user = {
      id: COURIER_ID,
      courierId: COURIER_ID,
      type: 'courier',
      dt_access: DT_ACCESS,
      chv: CHV
    };

    const token = jwt.sign(user, DELIVERY_JWT_SECRET, {
      expiresIn: '3h',
      algorithm: 'HS256'
    });

    // Log de acesso do entregador
    await db.query(
      `INSERT INTO userlog (USER_ID, IP_ADDRESS, DT_ACCESS, TOKEN, EXPIRATION_TIME, CHV) VALUES (?, ?, ?, ?, ?, ?)`,
      [COURIER_ID, IP_ADDRESS, DT_ACCESS, token, EXPIRATION_TIME, CHV]
    );

    return res.status(200).json({
      token,
      expiresIn: 10800,
      courier: {
        COURIER_ID: courier.COURIER_ID,
        NOME: courier.NOME,
        SOBRENOME: courier.SOBRENOME,
        EMAIL: courier.EMAIL,
        TELEFONE: courier.TELEFONE,
        TRANSPORTE: courier.TRANSPORTE,
        PLACA: courier.PLACA,
        URL_IMAGEM: courier.URL_IMAGEM,
        STATUS: courier.STATUS,
        TOTAL_DELIVERIES: courier.TOTAL_DELIVERIES,
        RATING: 0
      }
    });
  } catch (error) {
    const schemaError = [
      'ER_BAD_FIELD_ERROR',
      'ER_NO_SUCH_TABLE',
      'ER_BAD_TABLE_ERROR'
    ].includes(error.code);
    console.error('Erro na autenticação do entregador:', {
      code: error.code,
      message: error.message
    });
    return res.status(500).json({
      error: schemaError ? 'COURIER_SCHEMA_NOT_READY' : 'COURIER_AUTHENTICATION_ERROR'
    });
  }
});

// ==========================================
// CADASTRO DO COURIER (Entregador)
// ==========================================
router.post('/api/courier/register', async (req, res) => {
  try {
    const {
      NOME,
      SOBRENOME,
      EMAIL,
      TELEFONE,
      TRANSPORTE,
      PLACA,
      PASSWORD
    } = req.body;

    if (![NOME, SOBRENOME, EMAIL, TELEFONE, TRANSPORTE].every(value => typeof value === 'string' && value.trim()) ||
        typeof PASSWORD !== 'string' || PASSWORD.length < 6) {
      return res.status(400).json({ error: 'INVALID_REGISTRATION_DATA' });
    }

    // Valida tipo de transporte
    const validTransportes = ['DRIVING', 'BICYCLING', 'WALKING'];
    if (!validTransportes.includes(TRANSPORTE)) {
      return res.status(400).json({
        error: 'Tipo de transporte inválido',
        details: 'TRANSPORTE deve ser: DRIVING, BICYCLING ou WALKING'
      });
    }

    const email = EMAIL.trim().toLowerCase();
    const [existing] = await db.query(
      'SELECT COURIER_ID FROM couriers WHERE EMAIL = ? LIMIT 1',
      [email]
    );

    if (existing && existing.length > 0) {
      return res.status(409).json({ error: 'EMAIL_ALREADY_REGISTERED' });
    }

    const [users] = await db.query(
      'SELECT `PASSWORD`, CHV FROM usuarios WHERE EMAIL = ? LIMIT 1',
      [email]
    );
    if (!users.length || users[0].CHV !== '1' ||
        users[0].PASSWORD !== hashPassword(PASSWORD)) {
      return res.status(401).json({ error: 'INVALID_USER_ACCOUNT' });
    }

    const [result] = await db.query(`
      INSERT INTO couriers (
        NOME, SOBRENOME, TELEFONE, EMAIL,
        TRANSPORTE, PLACA, URL_IMAGEM, CHV
      ) VALUES (?, ?, ?, ?, ?, ?, '', '1')
    `, [
      NOME.trim(), SOBRENOME.trim(), TELEFONE.trim(), email,
      TRANSPORTE, PLACA || ''
    ]);

    return res.status(201).json({
      success: true,
      message: 'Cadastro realizado com sucesso',
      courierId: result.insertId
    });
  } catch (error) {
    console.error('Erro no cadastro do entregador:', error.message);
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
    console.error('Erro ao solicitar redefinição de senha do entregador:', error.message);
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
    console.error('Erro ao redefinir senha do entregador:', error.message);
    return res.status(500).json({ error: 'PASSWORD_RESET_ERROR' });
  }
});

/** CRUD TABELA COURIERS */

router.post('/api/add/courier', async (req, res) => {
  try {
    const { NOME, SOBRENOME, EMAIL, TELEFONE } = req.body;
    if (!NOME || !SOBRENOME || !EMAIL) {
      return res.status(400).json({
        error: 'Campos obrigatórios ausentes',
        details: 'NOME, SOBRENOME e EMAIL são obrigatórios'
      });
    }
    const [result] = await db.query(
      'insert into couriers (NOME, SOBRENOME, EMAIL, TELEFONE) values (?, ?, ?, ?)',
      [NOME, SOBRENOME, EMAIL, TELEFONE || '']
    );
    return res.status(201).json({
      COURIER_ID: result.insertId,
      NOME, SOBRENOME, EMAIL, TELEFONE
    });
  } catch (error) {
    console.error('Erro ao adicionar courier:', error);
    return res.status(400).send(error);
  }
});

router.get('/api/courier/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (req.auth?.type !== 'courier' || String(req.auth.id) !== String(id)) {
      return res.sendStatus(403);
    }
    const [result] = await db.query(
      'select COURIER_ID, NOME, SOBRENOME, TELEFONE, EMAIL, TRANSPORTE, PLACA, URL_IMAGEM, CHV from couriers where COURIER_ID = ?',
      [id]
    );
    if (result.length === 0) {
      return res.status(404).json({ error: 'Courier não encontrado' });
    }
    return res.status(200).json(result[0]);
  } catch (error) {
    console.error('Erro ao buscar courier:', error);
    return res.status(400).send(error);
  }
});

router.put('/api/update/courier/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const { NOME, SOBRENOME, EMAIL, TELEFONE } = req.body;
    await db.query(
      'update couriers set NOME = ?, SOBRENOME = ?, EMAIL = ?, TELEFONE = ? where COURIER_ID = ?',
      [NOME, SOBRENOME, EMAIL, TELEFONE, id]
    );
    return res.status(200).json({
      COURIER_ID: id,
      NOME, SOBRENOME, EMAIL, TELEFONE
    });
  } catch (error) {
    console.error('Erro ao atualizar courier:', error);
    return res.status(400).send(error);
  }
});

router.delete('/api/delete/courier/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [exists] = await db.query('select COURIER_ID from couriers where COURIER_ID = ?', [id]);
    if (exists.length === 0) {
      return res.status(404).json({ error: 'Courier não encontrado' });
    }
    await db.query('delete from couriers where COURIER_ID = ?', [id]);
    return res.status(200).json({ message: 'Courier removido com sucesso!' });
  } catch (error) {
    console.error('Erro ao remover courier:', error);
    return res.status(400).send(error);
  }
});

// =====================================================
// COURIERS - GERENCIAMENTO
// =====================================================

router.get('/couriers', adminAuthMiddleware, async (req, res) => {
  try {
    const [couriers] = await db.query(`
      SELECT 
        COURIER_ID,
        NOME,
        EMAIL,
        TELEFONE,
        TRANSPORTE as VEICULO,
        CHV as ATIVO,
        0 as totalEntregas,
        0 as rating
      FROM couriers
      ORDER BY COURIER_ID DESC
    `);

    return res.status(200).json({ couriers });
  } catch (error) {
    console.error('Erro ao buscar entregadores:', error);
    return res.status(500).json({ error: 'Erro ao buscar entregadores' });
  }
});

router.get('/couriers/:id', adminAuthMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [courier] = await db.query(`
      SELECT 
        COURIER_ID,
        NOME,
        SOBRENOME,
        EMAIL,
        TELEFONE,
        TRANSPORTE as VEICULO,
        CHV as ATIVO,
        0 as totalEntregas,
        0 as rating,
        0 as totalAvaliacoes
      FROM couriers
      WHERE COURIER_ID = ?
    `, [id]);

    if (courier.length === 0) {
      return res.status(404).json({ error: 'Entregador não encontrado' });
    }

    // Buscar últimas entregas (funcionalidade futura)
    const ultimasEntregas = [];

    return res.status(200).json({
      courier: {
        ...courier[0],
        ultimasEntregas
      }
    });
  } catch (error) {
    console.error('Erro ao buscar entregador:', error);
    return res.status(500).json({ error: 'Erro ao buscar entregador' });
  }
});

router.put('/couriers/:id/toggle-status', adminAuthMiddleware, requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  try {
    const { id } = req.params;

    const [current] = await db.query('SELECT CHV FROM couriers WHERE COURIER_ID = ?', [id]);

    if (current.length === 0) {
      return res.status(404).json({ error: 'Entregador não encontrado' });
    }

    const newStatus = current[0].CHV === '1' ? '0' : '1';

    await db.query('UPDATE couriers SET CHV = ? WHERE COURIER_ID = ?', [newStatus, id]); return res.status(200).json({
      success: true,
      message: `Entregador ${newStatus === 1 ? 'ativado' : 'desativado'} com sucesso`
    });
  } catch (error) {
    console.error('Erro ao alterar status:', error);
    return res.status(500).json({ error: 'Erro ao alterar status' });
  }
});


// ==========================================
// ROTA ANTIGA - DESABILITADA (versão simplificada)
// Mantida para referência histórica
// ==========================================
// router.post('/api/user/authenticate', (request, response) => {
//   const { USER_ID, CHV } = request.body;
//   const IP_ADDRESS = request.headers['x-forwarded-for'] || request.connection.remoteAddress;
//   const DT_ACCESS = new Date().toISOString().slice(0, 19).replace('T', ' '); // data e hora do servidor

//   const user = {
//     id: USER_ID,
//     data: DT_ACCESS,
//     chv: CHV,
//   };

//   const secret = '#23f3dDF209B6dDc156e79F5405402ACffA1b7686';
//   const token = jwt.sign(user, secret, { expiresIn: '3h' });

//   let ssql = 'insert into userlog (USER_ID, IP_ADDRESS, DT_ACCESS, TOKEN, CHV) values (?, ?, ?, ?, ?) ';
//   db.query(ssql, [USER_ID, IP_ADDRESS, DT_ACCESS, token, CHV], (error, result) => {
//     if (error) {
//       return response.status(400).send(error);
//     } else {
//       return response.json({ token });
//     }
//   });
// });
