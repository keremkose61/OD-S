-- ============================================================================
-- DRAFT ONLY — ROLLBACK FOR `draft_phase5_schema_hardening.sql`
-- ODİS — Aşama 5 İdempotent Şema Geri Alma Taslağı (MySQL 8.4+)
-- ============================================================================
-- UYARI:
--   1. Çalıştırmadan önce mutlaka tam `mysqldump` yedeği alın.
--   2. `observations.verification_status = 'observed'` olan satırlar veri
--      kaybı olmadan temel şemadaki `'verified'` değerine çevrilir.
-- ============================================================================

SET NAMES utf8mb4;

DELIMITER $$

DROP PROCEDURE IF EXISTS odis_p5_drop_idx_if_exists $$
CREATE PROCEDURE odis_p5_drop_idx_if_exists(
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

CALL odis_p5_drop_idx_if_exists('audit_logs', 'idx_audit_entity') $$
CALL odis_p5_drop_idx_if_exists('support_cases', 'idx_case_school_year_status') $$
CALL odis_p5_drop_idx_if_exists('academic_years', 'idx_ay_school_active_current') $$
CALL odis_p5_drop_idx_if_exists('students', 'idx_student_school_active_class') $$
CALL odis_p5_drop_idx_if_exists('order_records', 'idx_record_creator_date') $$
CALL odis_p5_drop_idx_if_exists('order_records', 'idx_record_dup_lookup') $$

DROP PROCEDURE IF EXISTS odis_p5_downgrade_obs_verification $$
CREATE PROCEDURE odis_p5_downgrade_obs_verification()
BEGIN
    DECLARE v_col_type TEXT DEFAULT '';
    SELECT COLUMN_TYPE INTO v_col_type
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'observations'
      AND COLUMN_NAME = 'verification_status'
    LIMIT 1;

    IF v_col_type LIKE '%observed%' THEN
        UPDATE observations
           SET verification_status = 'verified'
         WHERE verification_status = 'observed';

        ALTER TABLE observations
            MODIFY COLUMN verification_status
            ENUM('reported','investigating','verified','dismissed')
            NOT NULL DEFAULT 'reported';
    END IF;
END $$

CALL odis_p5_downgrade_obs_verification() $$
DROP PROCEDURE IF EXISTS odis_p5_downgrade_obs_verification $$
DROP PROCEDURE IF EXISTS odis_p5_drop_idx_if_exists $$

DELIMITER ;
