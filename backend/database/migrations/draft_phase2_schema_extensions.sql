-- ============================================================================
-- DRAFT ONLY — DO NOT EXECUTE ON PRODUCTION (odis) OR odis_test WITHOUT BACKUP
-- ODİS — Aşama 2.1 İdempotent Veritabanı Şema Genişletmeleri (MySQL 8.4+)
-- ============================================================================
-- Uyumluluk ve Tekrarlanabilirlik Güvenceleri:
--   1. Var olan tüm tablo ve satırları korur; eklenen tüm kolonlar NULL veya
--      mevcut veriyi bozmayan güvenli varsayılan (DEFAULT) değerler kullanır.
--   2. MySQL 8.4 sürümünde `ADD COLUMN IF NOT EXISTS` desteği bulunmadığından
--      INFORMATION_SCHEMA kontrollü geçici yordamlar ile tekrarlı (idempotent)
--      çalıştırmaya karşı tamamen güvenli hale getirilmiştir.
--   3. Önce mutlaka `mysqldump` yedeği alınıp izole `odis_test` veritabanında
--      doğrulanmalıdır. Geri alma için `rollback_phase2_schema_extensions.sql`
--      dosyasını kullanın.
-- ============================================================================

SET NAMES utf8mb4;

DELIMITER $$

DROP PROCEDURE IF EXISTS odis_add_col_if_missing $$
CREATE PROCEDURE odis_add_col_if_missing(
    IN p_table VARCHAR(64),
    IN p_col VARCHAR(64),
    IN p_definition TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND COLUMN_NAME = p_col
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_col, '` ', p_definition);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS odis_add_idx_if_missing $$
CREATE PROCEDURE odis_add_idx_if_missing(
    IN p_table VARCHAR(64),
    IN p_index VARCHAR(64),
    IN p_definition TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND INDEX_NAME = p_index
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD KEY `', p_index, '` ', p_definition);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS odis_add_fk_if_missing $$
CREATE PROCEDURE odis_add_fk_if_missing(
    IN p_table VARCHAR(64),
    IN p_fk VARCHAR(64),
    IN p_definition TEXT
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND CONSTRAINT_NAME = p_fk
          AND CONSTRAINT_TYPE = 'FOREIGN KEY'
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD CONSTRAINT `', p_fk, '` ', p_definition);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

-- ── 1. ORDER_RECORDS: Tekrar Gerekçesi ve İptal Talep / Onay Akışı ───────────
-- Var olan 'active' ve 'cancelled' satırları aynen korunur.
DROP PROCEDURE IF EXISTS odis_upgrade_order_record_status $$
CREATE PROCEDURE odis_upgrade_order_record_status()
BEGIN
    DECLARE v_col_type TEXT DEFAULT '';
    SELECT COLUMN_TYPE INTO v_col_type
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'order_records'
      AND COLUMN_NAME = 'status'
    LIMIT 1;

    IF v_col_type NOT LIKE '%cancellation_requested%' THEN
        ALTER TABLE order_records
            MODIFY COLUMN status ENUM('active', 'cancellation_requested', 'cancelled') NOT NULL DEFAULT 'active';
    END IF;
END $$

CALL odis_upgrade_order_record_status() $$
DROP PROCEDURE IF EXISTS odis_upgrade_order_record_status $$

CALL odis_add_col_if_missing('order_records', 'duplicate_reason', 'TEXT NULL AFTER is_duplicate_confirmed') $$
CALL odis_add_col_if_missing('order_records', 'cancelled_by_name', 'VARCHAR(190) NULL AFTER cancelled_by_id') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_requested_by_id', 'BIGINT UNSIGNED NULL AFTER cancelled_at') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_requested_by_name', 'VARCHAR(190) NULL AFTER cancellation_requested_by_id') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_requested_at', 'DATETIME NULL AFTER cancellation_requested_by_name') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_decision', "ENUM('pending', 'approved', 'rejected') NULL DEFAULT NULL AFTER cancellation_requested_at") $$
CALL odis_add_col_if_missing('order_records', 'cancellation_decision_notes', 'TEXT NULL AFTER cancellation_decision') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_reviewed_by_id', 'BIGINT UNSIGNED NULL AFTER cancellation_decision_notes') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_reviewed_by_name', 'VARCHAR(190) NULL AFTER cancellation_reviewed_by_id') $$
CALL odis_add_col_if_missing('order_records', 'cancellation_reviewed_at', 'DATETIME NULL AFTER cancellation_reviewed_by_name') $$

CALL odis_add_idx_if_missing('order_records', 'idx_record_cancel_workflow', '(school_id, status, cancellation_decision)') $$
CALL odis_add_fk_if_missing('order_records', 'fk_record_cancel_requester', 'FOREIGN KEY (cancellation_requested_by_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL') $$
CALL odis_add_fk_if_missing('order_records', 'fk_record_cancel_reviewer', 'FOREIGN KEY (cancellation_reviewed_by_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL') $$

-- ── 2. OBSERVATIONS: Kategori, Konum ve Soft-Delete Desteği ──────────────────
-- Mevcut gözlemler varsayılan 'active' durumunda kalır; category/location NULL başlar.
CALL odis_add_col_if_missing('observations', 'category', 'VARCHAR(64) NULL AFTER student_class') $$
CALL odis_add_col_if_missing('observations', 'location', 'VARCHAR(120) NULL AFTER source') $$
CALL odis_add_col_if_missing('observations', 'status', "ENUM('active', 'cancelled') NOT NULL DEFAULT 'active' AFTER verification_status") $$
CALL odis_add_col_if_missing('observations', 'cancel_reason', 'TEXT NULL AFTER status') $$
CALL odis_add_col_if_missing('observations', 'cancelled_by_id', 'BIGINT UNSIGNED NULL AFTER cancel_reason') $$
CALL odis_add_col_if_missing('observations', 'cancelled_at', 'DATETIME NULL AFTER cancelled_by_id') $$

CALL odis_add_idx_if_missing('observations', 'idx_obs_school_row_status', '(school_id, status)') $$
CALL odis_add_idx_if_missing('observations', 'idx_obs_school_category', '(school_id, category)') $$
CALL odis_add_fk_if_missing('observations', 'fk_obs_canceller', 'FOREIGN KEY (cancelled_by_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL') $$

-- ── 3. SUPPORT_CASES: İdari Sonuç Notu, Takip Tarihi ve Arşiv Alanları ────────
-- KVKK Notu: Özel seans notları yalnızca `counseling_session_notes` tablosunda kalır;
--            `admin_result_note` yalnızca idareci + rehberlik ortak özet alanıdır.
CALL odis_add_col_if_missing('support_cases', 'observation_id', 'VARCHAR(64) NULL AFTER student_class') $$
CALL odis_add_col_if_missing('support_cases', 'assigned_to_id', 'BIGINT UNSIGNED NULL AFTER referred_by_id') $$
CALL odis_add_col_if_missing('support_cases', 'assigned_to_name', 'VARCHAR(190) NULL AFTER assigned_to_id') $$
CALL odis_add_col_if_missing('support_cases', 'counselor_recommendation', 'TEXT NULL AFTER description') $$
CALL odis_add_col_if_missing('support_cases', 'admin_result_note', 'TEXT NULL AFTER counselor_recommendation') $$
CALL odis_add_col_if_missing('support_cases', 'follow_up_date', 'DATE NULL AFTER admin_result_note') $$
CALL odis_add_col_if_missing('support_cases', 'archived_at', 'DATETIME NULL AFTER closed_at') $$
CALL odis_add_col_if_missing('support_cases', 'archived_by_id', 'BIGINT UNSIGNED NULL AFTER archived_at') $$
CALL odis_add_col_if_missing('support_cases', 'archive_reason', 'TEXT NULL AFTER archived_by_id') $$

CALL odis_add_idx_if_missing('support_cases', 'idx_case_followup', '(school_id, follow_up_date)') $$
CALL odis_add_idx_if_missing('support_cases', 'idx_case_archived', '(school_id, archived_at)') $$
CALL odis_add_fk_if_missing('support_cases', 'fk_case_observation', 'FOREIGN KEY (observation_id) REFERENCES observations (id) ON UPDATE CASCADE ON DELETE SET NULL') $$
CALL odis_add_fk_if_missing('support_cases', 'fk_case_assignee', 'FOREIGN KEY (assigned_to_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL') $$
CALL odis_add_fk_if_missing('support_cases', 'fk_case_archiver', 'FOREIGN KEY (archived_by_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL') $$

-- ── 4. ADMIN_ACTIONS: İşlem Güncelleme ve İptal Alanları ───────────────────────
CALL odis_add_col_if_missing('admin_actions', 'status', "ENUM('active', 'cancelled') NOT NULL DEFAULT 'active' AFTER action_date") $$
CALL odis_add_col_if_missing('admin_actions', 'cancelled_by_id', 'BIGINT UNSIGNED NULL AFTER created_by_name') $$
CALL odis_add_col_if_missing('admin_actions', 'cancelled_at', 'DATETIME NULL AFTER cancelled_by_id') $$
CALL odis_add_col_if_missing('admin_actions', 'cancel_reason', 'TEXT NULL AFTER cancelled_at') $$
CALL odis_add_col_if_missing('admin_actions', 'updated_at', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at') $$

CALL odis_add_idx_if_missing('admin_actions', 'idx_action_school_status', '(school_id, status)') $$
CALL odis_add_fk_if_missing('admin_actions', 'fk_action_canceller', 'FOREIGN KEY (cancelled_by_id) REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL') $$

-- ── 5. STAFF: Rol, Telefon, E-posta ve Nöbet Günü Alanları ─────────────────────
CALL odis_add_col_if_missing('staff', 'role', "ENUM('teacher', 'counselor', 'admin') NOT NULL DEFAULT 'teacher' AFTER branch") $$
CALL odis_add_col_if_missing('staff', 'phone', 'VARCHAR(32) NULL AFTER role_label') $$
CALL odis_add_col_if_missing('staff', 'email', 'VARCHAR(190) NULL AFTER phone') $$
CALL odis_add_col_if_missing('staff', 'duty_day', 'VARCHAR(40) NULL AFTER email') $$

-- Mevcut `staff` kayıtlarının `role` değerini bağlı `users` tablosu veya unvandan güvenle doldur
UPDATE staff st
LEFT JOIN users u ON u.id = st.user_id AND u.school_id = st.school_id
SET st.role = CASE
    WHEN u.role IN ('teacher', 'counselor', 'admin') THEN u.role
    WHEN LOWER(COALESCE(st.role_label, '')) LIKE '%rehber%' OR LOWER(COALESCE(st.role_label, '')) LIKE '%psikolog%' THEN 'counselor'
    WHEN LOWER(COALESCE(st.role_label, '')) LIKE '%müdür%' OR LOWER(COALESCE(st.role_label, '')) LIKE '%idare%' THEN 'admin'
    ELSE 'teacher'
END;

CALL odis_add_idx_if_missing('staff', 'idx_staff_school_active', '(school_id, active)') $$
CALL odis_add_idx_if_missing('staff', 'idx_staff_school_role', '(school_id, role)') $$

-- ── 6. SCHOOL_THRESHOLDS: Okula Özel Tekrar Analiz Eşik Ayarları ───────────────
CREATE TABLE IF NOT EXISTS school_thresholds (
    id                      VARCHAR(64)     NOT NULL,
    school_id               VARCHAR(64)     NOT NULL,
    green_max_days_30       INT UNSIGNED    NOT NULL DEFAULT 2,
    orange_min_days_30      INT UNSIGNED    NOT NULL DEFAULT 3,
    orange_max_days_30      INT UNSIGNED    NOT NULL DEFAULT 5,
    orange_same_cat_days    INT UNSIGNED    NOT NULL DEFAULT 14,
    orange_same_cat_count   INT UNSIGNED    NOT NULL DEFAULT 3,
    red_min_days_30         INT UNSIGNED    NOT NULL DEFAULT 6,
    red_same_cat_days       INT UNSIGNED    NOT NULL DEFAULT 30,
    red_same_cat_count      INT UNSIGNED    NOT NULL DEFAULT 5,
    post_admin_window_days  INT UNSIGNED    NOT NULL DEFAULT 30,
    updated_by_id           BIGINT UNSIGNED NULL,
    created_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_school_thresholds_school (school_id),
    CONSTRAINT fk_threshold_school
        FOREIGN KEY (school_id) REFERENCES schools (id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_threshold_updater
        FOREIGN KEY (updated_by_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci $$

-- Geçici yardımcı yordamları temizle
DROP PROCEDURE IF EXISTS odis_add_col_if_missing $$
DROP PROCEDURE IF EXISTS odis_add_idx_if_missing $$
DROP PROCEDURE IF EXISTS odis_add_fk_if_missing $$

DELIMITER ;
