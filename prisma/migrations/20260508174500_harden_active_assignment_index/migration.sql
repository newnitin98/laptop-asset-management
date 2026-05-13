DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM asset_assignments
    WHERE is_active = TRUE
      AND is_deleted = FALSE
    GROUP BY asset_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate active assignments found. Resolve duplicates before applying migration.'
      USING HINT = 'Run: SELECT asset_id, COUNT(*) FROM asset_assignments WHERE is_active = true AND is_deleted = false GROUP BY asset_id HAVING COUNT(*) > 1;';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'uq_asset_active_assignment'
  ) THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'uq_asset_assignments_active'
  ) THEN
    EXECUTE 'ALTER INDEX uq_asset_assignments_active RENAME TO uq_asset_active_assignment';
  ELSE
    EXECUTE 'CREATE UNIQUE INDEX uq_asset_active_assignment ON asset_assignments(asset_id) WHERE is_active = true AND is_deleted = false';
  END IF;
END $$;
