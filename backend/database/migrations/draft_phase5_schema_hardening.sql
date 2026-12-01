-- ============================================================================
-- DRAFT ONLY — DO NOT EXECUTE ON PRODUCTION (odis) OR odis_test WITHOUT BACKUP
-- ODİS — Aşama 5 İdempotent Veritabanı Performans ve Bütünlük Güçlendirme Taslağı
-- Hedef Veritabanı Sürümü: MySQL 8.4+ (utf8mb4_unicode_ci)
-- ============================================================================
-- Güvenceler:
--   1. Var olan hiçbir tablo, satır veya kolonu silmez.
--   2. INFORMATION_SCHEMA kontrolleri sayesinde defalarca güvenle çalıştırılabilir.
--   3. Mevcut sorgu desenlerine uygun bileşik (composite) indeksleri ekler:
--      - Aynı gün aynı kategori mükerrerlik kontrolü (order_records)
--      - Öğretmen "benim kayıtlarım" filtresi (order_records)
--      - Aktif öğrenci sınıf filtresi (students)
--      - Akademik yıl aktiflik/arşiv sorguları (academic_years)
--      - Rehberlik destek vakası yıl/durum sorguları (support_cases)
--      - Denetim günlüğü varlık bazlı sorgular (audit_logs)
--   4. Geri alma için `rollback_phase5_schema_hardening.sql` dosyasını kullanın.
-- ============================================================================

SET NAMES utf8mb4;

DELIMITER $$

DROP PROCEDURE IF EXISTS odis_p5_add_idx_if_missing $$
CREATE PROCEDURE odis_p5_add_idx_if_missing(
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

-- 1. Aynı gün + aynı kategori mükerrerlik ve öğretmen bazlı sorgu indeksleri
CALL odis_p5_add_idx_if_missing(
    'order_records',
    'idx_record_dup_lookup',
    '(school_id, student_id, category, status, recorded_at)'
) $$

CALL odis_p5_add_idx_if_missing(
    'order_records',
    'idx_record_creator_date',
    '(school_id, created_by_id, recorded_at)'
) $$

-- 2. Aktif öğrenci ve sınıf filtresi indeksi
CALL odis_p5_add_idx_if_missing(
    'students',
    'idx_student_school_active_class',
    '(school_id, active, class_name)'
) $$

-- 3. Eğitim-öğretim yılı arşiv ve aktiflik indeksi
CALL odis_p5_add_idx_if_missing(
    'academic_years',
    'idx_ay_school_active_current',
    '(school_id, active, is_current, code)'
) $$

-- 4. Destek vakaları okul + yıl + durum sorgu indeksi
CALL odis_p5_add_idx_if_missing(
    'support_cases',
    'idx_case_school_year_status',
    '(school_id, academic_year_id, status, opened_at)'
) $$

-- 5. Denetim günlüğü varlık izleme indeksi
CALL odis_p5_add_idx_if_missing(
    'audit_logs',
    'idx_audit_entity',
    '(school_id, entity_type, entity_id, created_at)'
) $$

-- 6. Gözlem doğrulama ENUM değerini UI sözlüğüyle ('observed') uyumlu hale getir
DROP PROCEDURE IF EXISTS odis_p5_upgrade_obs_verification $$
CREATE PROCEDURE odis_p5_upgrade_obs_verification()
BEGIN
    DECLARE v_col_type TEXT DEFAULT '';
    SELECT COLUMN_TYPE INTO v_col_type
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'observations'
      AND COLUMN_NAME = 'verification_status'
    LIMIT 1;

    IF v_col_type <> '' AND v_col_type NOT LIKE '%observed%' THEN
        ALTER TABLE observations
            MODIFY COLUMN verification_status
            ENUM('reported','observed','investigating','verified','dismissed')
            NOT NULL DEFAULT 'reported';
    END IF;
END $$

CALL odis_p5_upgrade_obs_verification() $$
DROP PROCEDURE IF EXISTS odis_p5_upgrade_obs_verification $$
DROP PROCEDURE IF EXISTS odis_p5_add_idx_if_missing $$

DELIMITER ;
