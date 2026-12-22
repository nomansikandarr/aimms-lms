-- AIMMS LMS database schema.
-- Works on MySQL 8+ and MariaDB 10.6+ (Hostinger may run either).
-- Safe to run more than once: every table is CREATE TABLE IF NOT EXISTS.
-- Apply with `npm run db:migrate`, or import this file in phpMyAdmin.
-- All times are stored in UTC.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id            VARCHAR(36)  NOT NULL,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  phone         VARCHAR(30)  NOT NULL DEFAULT '',
  cnic          VARCHAR(20)  NULL,
  city          VARCHAR(80)  NULL,
  role          ENUM('admin','student') NOT NULL DEFAULT 'student',
  password_hash VARCHAR(100) NOT NULL,          -- '!' = no password (Google-only account)
  google_sub    VARCHAR(64)  NULL,              -- Google account id, once signed in with Google
  email_verified TINYINT(1)  NOT NULL DEFAULT 1, -- 0 for self sign-ups until proven (e.g. by Google)
  session_version INT        NOT NULL DEFAULT 0, -- bumped on password change/reset: signs out other sessions
  created_at    DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_google (google_sub)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courses (
  id             VARCHAR(36)  NOT NULL,
  slug           VARCHAR(160) NOT NULL,
  title          VARCHAR(200) NOT NULL,
  description    TEXT         NOT NULL,
  category       VARCHAR(60)  NOT NULL,
  thumbnail_url  VARCHAR(500) NOT NULL DEFAULT '',
  status         ENUM('draft','published') NOT NULL DEFAULT 'draft',
  duration_label VARCHAR(40)  NOT NULL DEFAULT '',
  created_at     DATETIME(3)  NOT NULL,
  updated_at     DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_courses_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS modules (
  id        VARCHAR(36)  NOT NULL,
  course_id VARCHAR(36)  NOT NULL,
  title     VARCHAR(200) NOT NULL,
  position  INT          NOT NULL,
  PRIMARY KEY (id),
  KEY ix_modules_course (course_id, position),
  CONSTRAINT fk_modules_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quizzes (
  id           VARCHAR(36)  NOT NULL,
  course_id    VARCHAR(36)  NOT NULL,
  title        VARCHAR(200) NOT NULL,
  pass_percent INT          NOT NULL DEFAULT 60,
  PRIMARY KEY (id),
  KEY ix_quizzes_course (course_id),
  CONSTRAINT fk_quizzes_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS questions (
  id            VARCHAR(36) NOT NULL,
  quiz_id       VARCHAR(36) NOT NULL,
  position      INT         NOT NULL,
  text          TEXT        NOT NULL,
  options       TEXT        NOT NULL, -- JSON array of strings (TEXT, not JSON, for MariaDB/MySQL parity)
  correct_index INT         NOT NULL,
  explanation   TEXT        NULL,
  PRIMARY KEY (id),
  KEY ix_questions_quiz (quiz_id, position),
  CONSTRAINT fk_questions_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lessons (
  id               VARCHAR(36)  NOT NULL,
  module_id        VARCHAR(36)  NOT NULL,
  title            VARCHAR(200) NOT NULL,
  type             ENUM('video','pdf','quiz') NOT NULL,
  description      TEXT         NOT NULL,
  youtube_id       VARCHAR(20)  NULL,
  pdf_url          VARCHAR(500) NULL,
  quiz_id          VARCHAR(36)  NULL,
  duration_minutes INT          NOT NULL DEFAULT 0,
  position         INT          NOT NULL,
  PRIMARY KEY (id),
  KEY ix_lessons_module (module_id, position),
  KEY ix_lessons_quiz (quiz_id),
  CONSTRAINT fk_lessons_module FOREIGN KEY (module_id) REFERENCES modules (id) ON DELETE CASCADE,
  CONSTRAINT fk_lessons_quiz   FOREIGN KEY (quiz_id)   REFERENCES quizzes (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS enrollments (
  id             VARCHAR(36) NOT NULL,
  user_id        VARCHAR(36) NOT NULL,
  course_id      VARCHAR(36) NOT NULL,
  enrolled_at    DATETIME(3) NOT NULL,
  completed_at   DATETIME(3) NULL,     -- set when progress first reaches 100%
  last_lesson_id VARCHAR(36) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_enrollments_user_course (user_id, course_id),
  KEY ix_enrollments_course (course_id),
  CONSTRAINT fk_enrollments_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE CASCADE,
  CONSTRAINT fk_enrollments_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id      VARCHAR(36) NOT NULL,
  lesson_id    VARCHAR(36) NOT NULL,
  completed_at DATETIME(3) NOT NULL,
  PRIMARY KEY (user_id, lesson_id),
  KEY ix_progress_lesson (lesson_id),
  CONSTRAINT fk_progress_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE CASCADE,
  CONSTRAINT fk_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id           VARCHAR(36) NOT NULL,
  quiz_id      VARCHAR(36) NOT NULL,
  user_id      VARCHAR(36) NOT NULL,
  answers      TEXT        NOT NULL, -- JSON array of chosen option indexes
  score        INT         NOT NULL,
  total        INT         NOT NULL,
  percent      INT         NOT NULL,
  passed       TINYINT(1)  NOT NULL,
  submitted_at DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  KEY ix_attempts_user_quiz (user_id, quiz_id),
  CONSTRAINT fk_attempts_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE,
  CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users (id)   ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A certificate is a permanent record. It keeps the student's name and course title
-- as issued, so it still verifies after the student or course is deleted (ids become NULL).
CREATE TABLE IF NOT EXISTS certificates (
  id           VARCHAR(36)  NOT NULL,
  number       VARCHAR(20)  NOT NULL, -- AIMMS-YYYY-NNNN
  user_id      VARCHAR(36)  NULL,
  course_id    VARCHAR(36)  NULL,
  student_name VARCHAR(120) NOT NULL,
  student_cnic VARCHAR(20)  NULL,
  course_title VARCHAR(200) NOT NULL,
  issued_at    DATETIME(3)  NOT NULL,
  status       ENUM('valid','revoked') NOT NULL DEFAULT 'valid',
  PRIMARY KEY (id),
  UNIQUE KEY uq_certificates_number (number),
  UNIQUE KEY uq_certificates_user_course (user_id, course_id),
  KEY ix_certificates_course (course_id),
  CONSTRAINT fk_certificates_user   FOREIGN KEY (user_id)   REFERENCES users (id)   ON DELETE SET NULL,
  CONSTRAINT fk_certificates_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Per-year certificate counter: numbers restart at 0001 each year and are never reused.
CREATE TABLE IF NOT EXISTS certificate_counters (
  year        INT NOT NULL,
  last_number INT NOT NULL,
  PRIMARY KEY (year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rate-limit events: failed sign-ins ('email:<address>', 'ip:<address>') and sign-ups ('signup:<ip>').
-- Rows older than a day are deleted as new failures come in.
CREATE TABLE IF NOT EXISTS login_failures (
  id        BIGINT       NOT NULL AUTO_INCREMENT,
  k         VARCHAR(200) NOT NULL,
  failed_at DATETIME(3)  NOT NULL,
  PRIMARY KEY (id),
  KEY ix_login_failures_k (k, failed_at),
  KEY ix_login_failures_at (failed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
