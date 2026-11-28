-- ============================================================================
-- DRAFT ONLY — DO NOT RUN IN PHASE 2
-- ODİS — Aşama 2 Sonrası Taslak Veritabanı Şema Genişletmeleri (MySQL 8.4+)
-- ============================================================================
-- UYARI:
--   1. Bu dosya Aşama 2 kapsamında ÇALIŞTIRILMAMALIDIR.
--   2. Canlı (odis) ve test (odis_test) veritabanlarına uygulanmadan önce
--      ilgili yeni PHP API uç noktaları geliştirilmeli ve yedek alınmalıdır.
--   3. Önce yalnızca izole test veritabanında (odis_test) doğrulanmalıdır.
-- ============================================================================

SET NAMES utf8mb4;

-- ── 1. ORDER_RECORDS: Tekrar Gerekçesi ve İptal Talep/Onay Akışı ──────────
ALTER TABLE order_records
    MODIFY COLUMN status ENUM('active', 'cancellation_requested', 'cancelled') NOT NULL DEFAULT 'active',
    ADD COLUMN duplicate_reason TEXT NULL AFTER is_duplicate_confirmed,
    ADD COLUMN cancelled_by_name VARCHAR(190) NULL AFTER cancelled_by_id,
    ADD COLUMN cancellation_requested_by_id BIGINT UNSIGNED NULL AFTER cancelled_at,
    ADD COLUMN cancellation_requested_by_name VARCHAR(190) NULL AFTER cancellation_requested_by_id,
    ADD COLUMN cancellation_requested_at DATETIME NULL AFTER cancellation_requested_by_name,
    ADD COLUMN cancellation_decision ENUM('pending', 'approved', 'rejected') NULL DEFAULT NULL AFTER cancellation_requested_at,
    ADD COLUMN cancellation_decision_notes TEXT NULL AFTER cancellation_decision,
    ADD CONSTRAINT fk_record_cancel_requester
        FOREIGN KEY (cancellation_requested_by_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL;

-- ── 2. OBSERVATIONS: Kategori, Konum ve Soft-Delete Desteği ───────────────
ALTER TABLE observations
    ADD COLUMN category VARCHAR(64) NULL AFTER student_class,
    ADD COLUMN location VARCHAR(120) NULL AFTER source,
    ADD COLUMN status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active' AFTER verification_status,
    ADD COLUMN cancel_reason TEXT NULL AFTER status,
    ADD COLUMN cancelled_by_id BIGINT UNSIGNED NULL AFTER cancel_reason,
    ADD COLUMN cancelled_at DATETIME NULL AFTER cancelled_by_id,
    ADD KEY idx_obs_school_row_status (school_id, status),
    ADD CONSTRAINT fk_obs_canceller
        FOREIGN KEY (cancelled_by_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL;

-- ── 3. SUPPORT_CASES: İdari Sonuç Notu, Takip Tarihi ve Rehber Önerisi ────
-- NOT: privateSessionNotes / counseling_session_notes ayrı gizli tabloda kalır;
--      admin_result_note yalnızca idari süreç sonucunu yansıtır (KVKK sınırı korunur).
ALTER TABLE support_cases
    ADD COLUMN observation_id VARCHAR(64) NULL AFTER student_class,
    ADD COLUMN assigned_to_id BIGINT UNSIGNED NULL AFTER referred_by_id,
    ADD COLUMN assigned_to_name VARCHAR(190) NULL AFTER assigned_to_id,
    ADD COLUMN counselor_recommendation TEXT NULL AFTER description,
    ADD COLUMN admin_result_note TEXT NULL AFTER counselor_recommendation,
    ADD COLUMN follow_up_date DATE NULL AFTER admin_result_note,
    ADD COLUMN archived_at DATETIME NULL AFTER closed_at,
    ADD CONSTRAINT fk_case_observation
        FOREIGN KEY (observation_id) REFERENCES observations (id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    ADD CONSTRAINT fk_case_assignee
        FOREIGN KEY (assigned_to_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL;

-- ── 4. ADMIN_ACTIONS: İşlem İptal / Revizyon İzlenebilirliği ─────────────
ALTER TABLE admin_actions
    ADD COLUMN status ENUM('active', 'cancelled') NOT NULL DEFAULT 'active' AFTER action_date,
    ADD COLUMN cancelled_by_id BIGINT UNSIGNED NULL AFTER created_by_name,
    ADD COLUMN cancelled_at DATETIME NULL AFTER cancelled_by_id,
    ADD COLUMN cancel_reason TEXT NULL AFTER cancelled_at,
    ADD KEY idx_action_school_status (school_id, status),
    ADD CONSTRAINT fk_action_canceller
        FOREIGN KEY (cancelled_by_id) REFERENCES users (id)
        ON UPDATE CASCADE ON DELETE SET NULL;

-- ── 5. STAFF: İletişim ve Nöbet Günü Alanları ──────────────────────────────
ALTER TABLE staff
    ADD COLUMN phone VARCHAR(32) NULL AFTER role_label,
    ADD COLUMN email VARCHAR(190) NULL AFTER phone,
    ADD COLUMN duty_day VARCHAR(40) NULL AFTER email;

-- ── 6. SCHOOL_THRESHOLDS: Okula Özel Tekrar Analiz Eşik Ayarları ──────────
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
    post_admin_window_days  INT UNSIGNED    NOT NULL DEFAULT 14,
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
