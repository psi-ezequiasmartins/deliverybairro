-- Apply after 20261126_remove_firebase.sql.
-- Courier credentials are stored only in usuarios.PASSWORD.
ALTER TABLE couriers
  DROP COLUMN PASSWORD;
