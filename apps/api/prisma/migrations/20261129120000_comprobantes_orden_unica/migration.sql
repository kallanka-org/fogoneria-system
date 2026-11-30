-- Un comprobante por comanda: la última defensa contra dos cajas emitiendo
-- a la vez. El servicio ya bloquea la re-facturación; este índice la garantiza
-- incluso si dos requests pasan el findFirst antes del commit.
DROP INDEX IF EXISTS fogoneria.idx_comp_orden;
CREATE UNIQUE INDEX IF NOT EXISTS uq_comprobantes_orden
  ON fogoneria.comprobantes (orden_id);
