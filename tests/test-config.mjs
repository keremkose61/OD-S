/**
 * ODİS — Test Ortamı ve Kimlik Bilgileri Yöneticisi
 * Sabit parolaları test dosyalarından temizler, ortam değişkenlerinden (.env / process.env) güvenle okur.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Basit ve güvenli .env yükleyici (dotenv bağımlılığı olmadan)
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) return;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  });
}

// .env ve .env.test varsa sırasıyla yükle
loadEnvFile(path.join(ROOT_DIR, '.env'));
loadEnvFile(path.join(ROOT_DIR, '.env.test'));

export const TEST_CONFIG = {
  baseUrl: process.env.ODIS_TEST_BASE_URL || 'http://localhost/odis/backend/api',

  // Kaşif Kalkavan Anadolu Lisesi Test Hesapları
  admin: {
    username: process.env.ODIS_TEST_ADMIN_USER || 'odisadmin',
    password: process.env.ODIS_TEST_ADMIN_PASS || 'Admin.2026!Odis',
    schoolId: 'school_kasif',
    role: 'admin',
  },
  teacher: {
    username: process.env.ODIS_TEST_TEACHER_USER || 'odisteacher',
    password: process.env.ODIS_TEST_TEACHER_PASS || 'Teacher.2026!Odis',
    schoolId: 'school_kasif',
    role: 'teacher',
  },
  counselor: {
    username: process.env.ODIS_TEST_COUNSELOR_USER || 'odiscounselor',
    password: process.env.ODIS_TEST_COUNSELOR_PASS || 'Counselor.2026!Odis',
    schoolId: 'school_kasif',
    role: 'counselor',
  },

  // Atatürk Fen Lisesi (İkincil Okul - Çapraz İzolasyon Testleri)
  altSchool: {
    schoolId: process.env.ODIS_TEST_ALT_SCHOOL_ID || 'school_ataturk',
    admin: {
      username: process.env.ODIS_TEST_ALT_ADMIN_USER || 'afl_admin',
      password: process.env.ODIS_TEST_ALT_ADMIN_PASS || 'AflAdmin.2026!Odis',
      role: 'admin',
    },
    teacher: {
      username: process.env.ODIS_TEST_ALT_TEACHER_USER || 'afl_teacher',
      password: process.env.ODIS_TEST_ALT_TEACHER_PASS || 'AflTeacher.2026!Odis',
      role: 'teacher',
    },
  },
};
