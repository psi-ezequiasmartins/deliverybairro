-- CourierApp schema extension. Run against the existing deliverybairro database.
-- Users, deliveries, pedidos, and userlog are existing shared tables.

USE deliverybairro;

CREATE TABLE IF NOT EXISTS couriers (
  COURIER_ID INT(11) NOT NULL AUTO_INCREMENT,
  USER_ID INT(11) NOT NULL,
  TRANSPORTE ENUM('DRIVING', 'BICYCLING', 'WALKING') NOT NULL,
  PLACA VARCHAR(10) NOT NULL DEFAULT '',
  CHV VARCHAR(1) NOT NULL DEFAULT '0',
  STATUS ENUM('online', 'offline', 'busy') NOT NULL DEFAULT 'offline',
  CREATED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (COURIER_ID),
  UNIQUE KEY uq_couriers_user_id (USER_ID),
  CONSTRAINT fk_couriers_user
    FOREIGN KEY (USER_ID) REFERENCES usuarios (USER_ID)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

SET @courier_schema = DATABASE();

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'COURIER_ID') = 0,
  'ALTER TABLE pedidos ADD COLUMN COURIER_ID INT(11) DEFAULT NULL AFTER USER_ID',
  'SELECT ''pedidos.COURIER_ID already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'COURIER_STATUS') = 0,
  'ALTER TABLE pedidos ADD COLUMN COURIER_STATUS ENUM(''available'', ''accepted'', ''picking_up'', ''in_delivery'', ''delivered'') NOT NULL DEFAULT ''available''',
  'SELECT ''pedidos.COURIER_STATUS already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'PICKUP_STARTED_AT') = 0,
  'ALTER TABLE pedidos ADD COLUMN PICKUP_STARTED_AT DATETIME DEFAULT NULL',
  'SELECT ''pedidos.PICKUP_STARTED_AT already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'PICKUP_CONFIRMED_AT') = 0,
  'ALTER TABLE pedidos ADD COLUMN PICKUP_CONFIRMED_AT DATETIME DEFAULT NULL',
  'SELECT ''pedidos.PICKUP_CONFIRMED_AT already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'DELIVERY_STARTED_AT') = 0,
  'ALTER TABLE pedidos ADD COLUMN DELIVERY_STARTED_AT DATETIME DEFAULT NULL',
  'SELECT ''pedidos.DELIVERY_STARTED_AT already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos' AND COLUMN_NAME = 'DELIVERED_AT') = 0,
  'ALTER TABLE pedidos ADD COLUMN DELIVERED_AT DATETIME DEFAULT NULL',
  'SELECT ''pedidos.DELIVERED_AT already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

-- Old Courier records were intentionally removed. Clear any now-orphaned assignments.
UPDATE pedidos AS p
LEFT JOIN couriers AS c ON c.COURIER_ID = p.COURIER_ID
SET p.COURIER_ID = NULL,
    p.COURIER_STATUS = CASE
      WHEN p.STATUS = 'PRONTO_PARA_RETIRADA' THEN 'available'
      ELSE p.COURIER_STATUS
    END
WHERE p.COURIER_ID IS NOT NULL AND c.COURIER_ID IS NULL;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos'
     AND INDEX_NAME = 'idx_pedidos_courier_available') = 0,
  'CREATE INDEX idx_pedidos_courier_available ON pedidos (STATUS, COURIER_ID)',
  'SELECT ''idx_pedidos_courier_available already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.STATISTICS
   WHERE TABLE_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos'
     AND INDEX_NAME = 'idx_pedidos_courier_active') = 0,
  'CREATE INDEX idx_pedidos_courier_active ON pedidos (COURIER_ID, COURIER_STATUS)',
  'SELECT ''idx_pedidos_courier_active already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

SET @courier_sql = IF(
  (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
   WHERE CONSTRAINT_SCHEMA = @courier_schema AND TABLE_NAME = 'pedidos'
     AND CONSTRAINT_NAME = 'fk_pedidos_courier') = 0,
  'ALTER TABLE pedidos ADD CONSTRAINT fk_pedidos_courier FOREIGN KEY (COURIER_ID) REFERENCES couriers (COURIER_ID) ON UPDATE CASCADE ON DELETE SET NULL',
  'SELECT ''fk_pedidos_courier already exists'''
);
PREPARE courier_stmt FROM @courier_sql;
EXECUTE courier_stmt;
DEALLOCATE PREPARE courier_stmt;

CREATE TABLE IF NOT EXISTS delivery_tracking (
  TRACKING_ID BIGINT(20) NOT NULL AUTO_INCREMENT,
  PEDIDO_ID INT(11) NOT NULL,
  COURIER_ID INT(11) NOT NULL,
  LATITUDE DECIMAL(11, 8) NOT NULL,
  LONGITUDE DECIMAL(11, 8) NOT NULL,
  RECORDED_AT DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (TRACKING_ID),
  KEY idx_delivery_tracking_order (PEDIDO_ID, RECORDED_AT),
  KEY idx_delivery_tracking_courier (COURIER_ID, RECORDED_AT),
  CONSTRAINT fk_delivery_tracking_order
    FOREIGN KEY (PEDIDO_ID) REFERENCES pedidos (PEDIDO_ID)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_delivery_tracking_courier
    FOREIGN KEY (COURIER_ID) REFERENCES couriers (COURIER_ID)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;
