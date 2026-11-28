-- ============================================================================
-- DRAFT ONLY — ROLLBACK FOR `draft_phase2_schema_extensions.sql`
-- ODİS — Aşama 2.1 İdempotent Şema Geri Alma Taslağı (MySQL 8.4+)
-- ============================================================================
-- UYARI:
--   1. Bu betik yalnızca acil geri alma gerektiğinde önce tam yedek alındıktan
--      sonra çalıştırılmalıdır.
--   2. Yeni eklenen kolonlarda veri varsa geri alma öncesi dışa aktarılmalıdır.
--   3. `order_records` üzerinde bekleyen `'cancellation_requested'` kayıtları
--      veri kaybını önlemek için `'active'` durumuna çekilir.
-- ============================================================================

SET NAMES utf8mb4;

DELIMITER $$

DROP PROCEDURE IF EXISTS odis_drop_fk_if_exists $$
CREATE PROCEDURE odis_drop_fk_if_exists(
    IN p_table VARCHAR(64),
    IN p_fk VARCHAR(64)
)
BEGIN
    IF EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND CONSTRAINT_NAME = p_fk
          AND CONSTRAINT_TYPE = 'FOREIGN KEY'
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` DROP FOREIGN KEY `', p_fk, '`');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS odis_drop_idx_if_exists $$
CREATE PROCEDURE odis_drop_idx_if_exists(
    IN p_table VARCHAR(64),
    IN p_index VARCHAR(64)
)
BEGIN
    IF EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND INDEX_NAME = p_index
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` DROP INDEX `', p_index, '`');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS odis_drop_col_if_exists $$
CREATE PROCEDURE odis_drop_col_if_exists(
    IN p_table VARCHAR(64),
    IN p_col VARCHAR(64)
)
BEGIN
    IF EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND COLUMN_NAME = p_col
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` DROP COLUMN `', p_col, '`');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

-- 1. school_thresholds tablosunu kaldır
DROP TABLE IF EXISTS school_thresholds $$

-- 2. staff genişletmelerini kaldır
CALL odis_drop_idx_if_exists('staff', 'idx_staff_school_role') $$
CALL odis_drop_idx_if_exists('staff', 'idx_staff_school_active') $$
CALL odis_drop_col_if_exists('staff', 'duty_day') $$
CALL odis_drop_col_if_exists('staff', 'email') $$
CALL odis_drop_col_if_exists('staff', 'phone') $$
CALL odis_drop_col_if_exists('staff', 'role') $$

-- 3. admin_actions genişletmelerini kaldır
CALL odis_drop_fk_if_exists('admin_actions', 'fk_action_canceller') $$
CALL odis_drop_idx_if_exists('admin_actions', 'idx_action_school_status') $$
CALL odis_drop_col_if_exists('admin_actions', 'updated_at') $$
CALL odis_drop_col_if_exists('admin_actions', 'cancel_reason') $$
CALL odis_drop_col_if_exists('admin_actions', 'cancelled_at') $$
CALL odis_drop_col_if_exists('admin_actions', 'cancelled_by_id') $$
CALL odis_drop_col_if_exists('admin_actions', 'status') $$

-- 4. support_cases genişletmelerini kaldır
CALL odis_drop_fk_if_exists('support_cases', 'fk_case_archiver') $$
CALL odis_drop_fk_if_exists('support_cases', 'fk_case_assignee') $$
CALL odis_drop_fk_if_exists('support_cases', 'fk_case_observation') $$
CALL odis_drop_idx_if_exists('support_cases', 'idx_case_archived') $$
CALL odis_drop_idx_if_exists('support_cases', 'idx_case_followup') $$
CALL odis_drop_col_if_exists('support_cases', 'archive_reason') $$
CALL odis_drop_col_if_exists('support_cases', 'archived_by_id') $$
CALL odis_drop_col_if_exists('support_cases', 'archived_at') $$
CALL odis_drop_col_if_exists('support_cases', 'follow_up_date') $$
CALL odis_drop_col_if_exists('support_cases', 'admin_result_note') $$
CALL odis_drop_col_if_exists('support_cases', 'counselor_recommendation') $$
CALL odis_drop_col_if_exists('support_cases', 'assigned_to_name') $$
CALL odis_drop_col_if_exists('support_cases', 'assigned_to_id') $$
CALL odis_drop_col_if_exists('support_cases', 'observation_id') $$

-- 5. observations genişletmelerini kaldır
CALL odis_drop_fk_if_exists('observations', 'fk_obs_canceller') $$
CALL odis_drop_idx_if_exists('observations', 'idx_obs_school_category') $$
CALL odis_drop_idx_if_exists('observations', 'idx_obs_school_row_status') $$
CALL odis_drop_col_if_exists('observations', 'cancelled_at') $$
CALL odis_drop_col_if_exists('observations', 'cancelled_by_id') $$
CALL odis_drop_col_if_exists('observations', 'cancel_reason') $$
CALL odis_drop_col_if_exists('observations', 'status') $$
CALL odis_drop_col_if_exists('observations', 'location') $$
CALL odis_drop_col_if_exists('observations', 'category') $$

-- 6. order_records iptal akışı alanlarını kaldır
CALL odis_drop_fk_if_exists('order_records', 'fk_record_cancel_reviewer') $$
CALL odis_drop_fk_if_exists('order_records', 'fk_record_cancel_requester') $$
CALL odis_drop_idx_if_exists('order_records', 'idx_record_cancel_workflow') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_reviewed_at') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_reviewed_by_name') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_reviewed_by_id') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_decision_notes') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_decision') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_requested_at') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_requested_by_name') $$
CALL odis_drop_col_if_exists('order_records', 'cancellation_requested_by_id') $$
CALL odis_drop_col_if_exists('order_records', 'cancelled_by_name') $$
CALL odis_drop_col_if_exists('order_records', 'duplicate_reason') $$

-- Bekleyen 'cancellation_requested' kayıtlarını güvenli biçimde 'active' durumuna çevir
DROP PROCEDURE IF EXISTS odis_downgrade_order_record_status $$
CREATE PROCEDURE odis_downgrade_order_record_status()
BEGIN
    DECLARE v_col_type TEXT DEFAULT '';
    SELECT COLUMN_TYPE INTO v_col_type
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'order_records'
      AND COLUMN_NAME = 'status'
    LIMIT 1;

    IF v_col_type LIKE '%cancellation_requested%' THEN
        UPDATE order_records SET status = 'active' WHERE status = 'cancellation_requested';
        ALTER TABLE order_records
            MODIFY COLUMN status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active';
    END IF;
END $$

CALL odis_downgrade_order_record_status() $$
DROP PROCEDURE IF EXISTS odis_downgrade_order_record_status $$

DROP PROCEDURE IF EXISTS odis_drop_fk_if_exists $$
DROP PROCEDURE IF EXISTS odis_drop_idx_if_exists $$
DROP PROCEDURE IF EXISTS odis_drop_col_if_exists $$

DELIMITER ;
